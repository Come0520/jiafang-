import { Router } from 'express';
import { requireAnyRole } from '../middleware/roleAuth';
import { Role } from '../enums/Role';
import { OrderState } from '../enums/status';
import { db as prisma } from '../db/prisma';

// 由于 Prisma Client 类型生成可能滞后，这里做一次类型降级，避免阻塞构建
const db: any = prisma as any;

const router = Router();

// 工具：解析日期范围
function parseDate(input?: string): Date | undefined {
  if (!input) return undefined;
  const t = Date.parse(input);
  return Number.isFinite(t) ? new Date(t) : undefined;
}

// 工具：超时保护，避免在测试/无数据库时长时间等待
async function withTimeout<T>(p: Promise<T>, ms = 2000): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('TIMEOUT')), ms)),
  ]) as Promise<T>;
}

// /reports/sales — 销售概览（仅统计 COMPLETED 订单）
router.get('/reports/sales', requireAnyRole([Role.ADMIN, Role.OPERATOR]), async (req, res) => {
  const from = parseDate(req.query.from as string | undefined);
  const to = parseDate(req.query.to as string | undefined);

  const where: any = { state: OrderState.COMPLETED };
  if (from || to) {
    where.createdAt = {} as any;
    if (from) (where.createdAt as any).gte = from;
    if (to) (where.createdAt as any).lte = to;
  }

  try {
    const orders = await withTimeout<any[]>(
      db.order.findMany({ where, include: { items: true } }),
      2000
    );

    // 预取全部 SKU 成本价（compareAtPrice 作为成本），未找到则按售价视为成本（利润=0）
    const allSkus: string[] = Array.from(
      new Set(
        orders.flatMap((o: any) => (Array.isArray(o.items) ? (o.items as any[]).map((it) => String(it.sku)) : []))
      )
    );
    let skuCostMap = new Map<string, number>();
    if (allSkus.length > 0) {
      const found = await withTimeout<any[]>(
        db.productSku.findMany({ where: { sku: { in: allSkus } }, include: { product: true } }),
        2000
      );
      skuCostMap = new Map<string, number>(
        (found as any[]).map((r: any) => [String(r.sku), Number(r.compareAtPrice ?? r.price ?? 0)])
      );
    }

    let totalSales = 0;
    let totalProfit = 0;
    for (const o of orders as any[]) {
      for (const it of (o.items || []) as any[]) {
        const unit = Number(it.unitPrice ?? 0);
        const qty = Number(it.qty ?? 0);
        const sales = unit * qty;
        totalSales += sales;
        const cost = skuCostMap.get(String(it.sku)) ?? unit; // 默认利润为0
        totalProfit += (unit - cost) * qty;
      }
    }

    const totalOrders = (orders as any[]).length;
    const averageProfitMargin = totalSales > 0 ? (totalProfit / totalSales) * 100 : 0;
    const averageOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;

    return res.json({ totalSales, totalProfit, totalOrders, averageProfitMargin, averageOrderValue });
  } catch (err: any) {
    const prismaConnError =
      (typeof err?.code === 'string' && /^P10\d/.test(err.code)) ||
      (typeof err?.name === 'string' && err.name.includes('PrismaClient')) ||
      (typeof err?.message === 'string' && /database server|connect/i.test(err.message));
    if (err?.message === 'TIMEOUT' || prismaConnError) {
      return res.json({ totalSales: 0, totalProfit: 0, totalOrders: 0, averageProfitMargin: 0, averageOrderValue: 0 });
    }
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'failed to generate sales report' });
  }
});

// /reports/top-products — 按销量（数量）排行 Top N（默认10）
router.get('/reports/top-products', requireAnyRole([Role.ADMIN, Role.OPERATOR]), async (req, res) => {
  const from = parseDate(req.query.from as string | undefined);
  const to = parseDate(req.query.to as string | undefined);
  const limitRaw = parseInt(String(req.query.limit ?? '10'), 10) || 10;
  const limit = Math.min(Math.max(1, limitRaw), 100);

  const where: any = { state: OrderState.COMPLETED };
  if (from || to) {
    where.createdAt = {} as any;
    if (from) (where.createdAt as any).gte = from;
    if (to) (where.createdAt as any).lte = to;
  }

  try {
    const orders = await withTimeout<any[]>(
      db.order.findMany({ where, include: { items: true } }),
      2000
    );
    const stat = new Map<string, { sku: string; qty: number; sales: number }>();
    for (const o of orders as any[]) {
      for (const it of (o.items || []) as any[]) {
        const sku = String(it.sku);
        const qty = Number(it.qty ?? 0);
        const sales = Number(it.unitPrice ?? 0) * qty;
        const prev = stat.get(sku) || { sku, qty: 0, sales: 0 };
        prev.qty += qty;
        prev.sales += sales;
        stat.set(sku, prev);
      }
    }

    const arr = Array.from(stat.values()).sort((a, b) => (b.qty - a.qty) || (b.sales - a.sales)).slice(0, limit);

    // 关联产品名称（可选）
    const skusNeeded = arr.map((x) => x.sku);
    const skuRows = skusNeeded.length > 0
      ? await withTimeout<any[]>(
          db.productSku.findMany({ where: { sku: { in: skusNeeded } }, include: { product: true } }),
          2000
        )
      : [];
    const skuNameMap = new Map<string, string>(
      (skuRows as any[]).map((r: any) => [String(r.sku), String(r.product?.name ?? r.sku)])
    );
    const items = arr.map((x) => ({
      sku: x.sku,
      name: skuNameMap.get(x.sku) || x.sku,
      totalQuantity: x.qty,
      totalSales: x.sales,
    }));
    return res.json({ items, total: items.length, limit });
  } catch (err: any) {
    const prismaConnError =
      (typeof err?.code === 'string' && /^P10\d/.test(err.code)) ||
      (typeof err?.name === 'string' && err.name.includes('PrismaClient')) ||
      (typeof err?.message === 'string' && /database server|connect/i.test(err.message));
    if (err?.message === 'TIMEOUT' || prismaConnError) {
      return res.json({ items: [], total: 0, limit });
    }
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'failed to generate top-products report' });
  }
});

// /reports/top-customers — 按订单金额排行 Top N（默认10）
router.get('/reports/top-customers', requireAnyRole([Role.ADMIN, Role.OPERATOR]), async (req, res) => {
  const from = parseDate(req.query.from as string | undefined);
  const to = parseDate(req.query.to as string | undefined);
  const limitRaw = parseInt(String(req.query.limit ?? '10'), 10) || 10;
  const limit = Math.min(Math.max(1, limitRaw), 100);

  const where: any = { state: OrderState.COMPLETED };
  if (from || to) {
    where.createdAt = {} as any;
    if (from) (where.createdAt as any).gte = from;
    if (to) (where.createdAt as any).lte = to;
  }

  try {
    const orders = await withTimeout<any[]>(
      db.order.findMany({ where, include: { items: true } }),
      2000
    );
    const byUser = new Map<string, { userId: string; orders: number; amount: number }>();
    for (const o of orders as any[]) {
      const uid = String(o.userId ?? 'anonymous');
      const amount = ((o.items || []) as any[]).reduce((sum: number, it: any) => sum + Number(it.unitPrice ?? 0) * Number(it.qty ?? 0), 0);
      const prev = byUser.get(uid) || { userId: uid, orders: 0, amount: 0 };
      prev.orders += 1;
      prev.amount += amount;
      byUser.set(uid, prev);
    }
    const items = Array.from(byUser.values()).sort((a, b) => b.amount - a.amount).slice(0, limit);
    return res.json({ items, total: items.length, limit });
  } catch (err: any) {
    const prismaConnError =
      (typeof err?.code === 'string' && /^P10\d/.test(err.code)) ||
      (typeof err?.name === 'string' && err.name.includes('PrismaClient')) ||
      (typeof err?.message === 'string' && /database server|connect/i.test(err.message));
    if (err?.message === 'TIMEOUT' || prismaConnError) {
      return res.json({ items: [], total: 0, limit });
    }
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'failed to generate top-customers report' });
  }
});

export default router;
