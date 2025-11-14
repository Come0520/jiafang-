import { Router } from 'express';
import type { Product } from '../models/product';
import jwt, { type Secret } from 'jsonwebtoken';
import config from 'config';
import { Role } from '../enums/Role';

const router = Router();

  router.get('/products', async (req, res) => {
  try {
    // 允许游客访问：若携带 Token 则按角色调整显示，否则默认按 customer 视图展示
    let roles: string[] = [];
    const auth = req.headers['authorization'] as string | undefined;
    if (auth && auth.startsWith('Bearer ')) {
      try {
        const token = auth.slice('Bearer '.length);
        const secret = (process.env.JWT_SECRET ?? config.get<string>('jwt.secret')) as Secret;
        const payload = jwt.verify(token, secret) as any;
        roles = Array.isArray(payload.roles) ? payload.roles : [];
      } catch {
        // token 无效则视为游客
        roles = [];
      }
    }

    // 角色权限判断：professor_customer看到划线价，customer看到原价
    const isProfessor = roles.includes(Role.PROFESSOR_CUSTOMER);
    const isAdminOrOperator = roles.includes(Role.ADMIN) || roles.includes(Role.OPERATOR);

    // 获取查询参数
    const query = req.query;
    const search = query.q as string | undefined;
    const category = query.category as string | undefined;
    const brand = query.brand as string | undefined;
    const minPriceQ = query.minPrice as string | undefined;
    const maxPriceQ = query.maxPrice as string | undefined;

    // 动态加载仓库以避免在模块加载阶段触发 Prisma 初始化错误
    const { productRepo } = require('../repo/productRepo') as typeof import('../repo/productRepo');
    const all: Product[] = await productRepo.list(search, category);
    const mapped = all.map((p) => {
      const minPrice = (() => {
        if (p.skus.length === 0) return 0;

        // professor_customer 看到划线价
        if (isProfessor) {
          const comparePrices = p.skus
            .map((s) => (s.compareAtPrice != null ? Number(s.compareAtPrice) : Number.NaN))
            .filter((x) => Number.isFinite(x));
          return comparePrices.length ? Math.min(...comparePrices) : 0;
        }

        // customer 和管理员/操作员 看到原价
        return Math.min(...p.skus.map((s) => Number(s.price || 0)));
      })();
      return {
        id: p.id,
        name: p.name,
        minPrice,
        totalSkus: p.skus.length,
        image: p.mainImage ?? ((p.images || [])[0] || null),
        category: p.category ?? null,
        brand: p.brand ?? null,
        priceApproved: isAdminOrOperator,
      };
    });
    // 追加后端过滤：品牌与价格区间（单位：分）
    const minPriceVal = typeof minPriceQ === 'string' && minPriceQ.length ? Number(minPriceQ) : NaN;
    const maxPriceVal = typeof maxPriceQ === 'string' && maxPriceQ.length ? Number(maxPriceQ) : NaN;
    const filtered = mapped.filter((item) => {
      const okBrand = brand ? String(item.brand || '') === brand : true;
      const price = typeof item.minPrice === 'number' ? item.minPrice : 0;
      const okMin = Number.isFinite(minPriceVal) ? price >= minPriceVal : true;
      const okMax = Number.isFinite(maxPriceVal) ? price <= maxPriceVal : true;
      return okBrand && okMin && okMax;
    });
    return res.json(filtered);
  } catch (e: any) {
    // 数据库不可用或查询失败时，降级为空列表，避免小程序出现 500
    try { process.stdout.write(`[ROUTE][products] fallback due to error: ${(e && (e.message || e))}\n`); } catch (_e) { /* ignore stdout write errors */ }
    res.setHeader('x-fallback', 'products:list');
    return res.status(200).json([]);
  }
});

router.get('/products/:id', async (req, res) => {
  try {
    // 允许游客访问：若携带 Token 则按角色调整显示，否则默认按 customer 视图展示
    let roles: string[] = [];
    const auth = req.headers['authorization'] as string | undefined;
    if (auth && auth.startsWith('Bearer ')) {
      try {
        const token = auth.slice('Bearer '.length);
        const secret = (process.env.JWT_SECRET ?? config.get<string>('jwt.secret')) as Secret;
        const payload = jwt.verify(token, secret) as any;
        roles = Array.isArray(payload.roles) ? payload.roles : [];
      } catch {
        roles = [];
      }
    }

    // 角色权限判断：professor_customer看到划线价，customer看到原价
    const isProfessor = roles.includes(Role.PROFESSOR_CUSTOMER);
    const isAdminOrOperator = roles.includes(Role.ADMIN) || roles.includes(Role.OPERATOR);
    const id = String(req.params.id);
    const { productRepo } = require('../repo/productRepo') as typeof import('../repo/productRepo');
    const p: Product | null = await productRepo.get(id);
    if (!p) return res.status(404).json({ code: 'PRODUCT_NOT_FOUND', message: 'product not found' });

    // professor_customer 看到划线价
    if (isProfessor) {
      const masked = {
        ...p,
        skus: (p.skus || []).map((s) => ({
          ...s,
          price: s.compareAtPrice != null ? Number(s.compareAtPrice) : Number(s.price || 0),
        })),
        priceApproved: false,
      } as Product & { priceApproved: boolean };
      return res.json(masked as any);
    }

    // customer 和管理员/操作员 看到原价
    return res.json({ ...p, priceApproved: isAdminOrOperator });
  } catch {
    const traceId = (res.locals as any)?.traceId;
    return res.status(503).json({ code: 'SERVICE_UNAVAILABLE', message: 'temporarily unavailable', traceId });
  }
});

export default router;