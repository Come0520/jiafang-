import express from 'express';
import cors from 'cors';
let Sentry: any = null;
try { Sentry = require('@sentry/node'); } catch {}
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import config from 'config';
import morgan from 'morgan';
import path from 'path';
import jwt, { type Secret } from 'jsonwebtoken';
import { Role } from './enums/Role';

import { attachTraceId } from './middleware/trace';
const apiProductsFallbackRouter = require(path.join(__dirname, 'routes/apiProductsFallback')).default;
const healthRouter = require(path.join(__dirname, 'routes/health')).default;
const apiRouter = require(path.join(__dirname, 'routes/api')).default;
const ordersRouter = require(path.join(__dirname, 'routes/orders')).default;
const vouchersRouter = require(path.join(__dirname, 'routes/vouchers')).default;
const auditRouter = require(path.join(__dirname, 'routes/audit')).default;
const shipRouter = require(path.join(__dirname, 'routes/ship')).default;
const waybillRouter = require(path.join(__dirname, 'routes/waybill')).default;
const authRouter = require(path.join(__dirname, 'routes/auth')).default;
const operatorRouter = require(path.join(__dirname, 'routes/operator')).default;
const usersRouter = require(path.join(__dirname, 'routes/users')).default;
const productsRouter = require(path.join(__dirname, 'routes/products')).default;
const productsAdminRouter = require(path.join(__dirname, 'routes/productsAdmin')).default;
const uploadRouter = require(path.join(__dirname, 'routes/upload')).default;
const adminPageRouter = require(path.join(__dirname, 'routes/admin')).default;
const debugRouter = require(path.join(__dirname, 'routes/debug')).default;
const reportsRouter = require(path.join(__dirname, 'routes/reports')).default;

export const app = express();
// 禁用全局 ETag，避免浏览器对 API（尤其列表）产生 304 缓存命中
try { app.set('etag', false); } catch {}

// 请求探针：输出进入的请求路径，便于定位是否到达 app 层
app.use((req, _res, next) => {
  try {
    process.stdout.write(`[REQ] ${req.method} ${req.originalUrl}\n`);
  } catch (_e) {
    // ignore stdout write errors
  }
  next();
});

// 超前兜底：可选拦截 /api/products* GET 请求，直接返回空列表（仅开发排障使用）
// 通过环境变量 ENABLE_PRODUCTS_FALLBACK=true 启用，否则关闭
if (process.env.ENABLE_PRODUCTS_FALLBACK === 'true') {
  app.use((req, res, next) => {
    const url = req.originalUrl || req.url || '';
    const isProducts = url === '/api/products' || url.startsWith('/api/products');
    if (req.method === 'GET' && isProducts) {
      try { process.stdout.write(`[FALLBACK][pre] ${req.method} ${url} -> empty list\n`); } catch (_e) {
        // ignore stdout write errors
      }
      res.setHeader('x-fallback', 'products:list');
      return res.status(200).json([]);
    }
    next();
  });
}

app.use(express.json());
// CORS 白名单：从配置或环境变量读取
const allowedOrigins: string[] = (() => {
  try {
    if ((require('config') as typeof import('config')).has('cors.allowedOrigins')) {
      return (require('config') as typeof import('config')).get<string[]>('cors.allowedOrigins');
    }
  } catch {}
  const env = process.env.CORS_ORIGINS || '';
  return env.split(',').map((s) => s.trim()).filter(Boolean);
})();
const corsOptions: cors.CorsOptions = {
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);
    if (!allowedOrigins.length) return cb(null, true);
    return cb(null, allowedOrigins.includes(origin));
  },
};
app.use(cors(corsOptions));
// 全局禁用 CSP，由 /admin 路由级配置单独控制，避免内联脚本被阻止
app.use(helmet({ contentSecurityPolicy: false }));
app.use(morgan('dev'));
app.use(attachTraceId);

const rlCfg = config.get<{ windowMs: number; maxRequests: number }>('rateLimit');
const apiLimiter = rateLimit({
  windowMs: rlCfg.windowMs,
  limit: rlCfg.maxRequests,
  standardHeaders: true,
  legacyHeaders: false,
});
if (process.env.DISABLE_RATE_LIMIT !== 'true') {
  app.use('/api', apiLimiter);
}

app.use('/health', healthRouter);
// 直接注册 /health/routes 以确认路径匹配问题
app.get('/health/routes', (req, res) => {
  res.json({ ok: true });
});
// 直接提供 /admin 与 /admin/ 页面，并设置允许 inline script 的 CSP
const adminFile = path.resolve(process.cwd(), 'public/admin.html');
const adminCsp = "default-src 'self'; base-uri 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'self'; style-src 'self' https: 'unsafe-inline'; script-src 'self' 'unsafe-inline'";
function extractTokenFromReq(req: express.Request): string | undefined {
  // 支持 Authorization 头或查询参数 ?token=/ ?accessToken=
  const auth = (req.headers['authorization'] as string | undefined) || undefined;
  let token: string | undefined = undefined;
  if (auth && auth.startsWith('Bearer ')) {
    token = auth.slice('Bearer '.length);
  } else {
    const qToken = (req.query?.token as string | undefined) || (req.query?.accessToken as string | undefined);
    if (qToken) token = qToken;
  }
  return token;
}
function verifyAdminFromReq(req: express.Request): boolean {
  const token = extractTokenFromReq(req);
  if (!token) return false;
  try {
    const secret = (process.env.JWT_SECRET ?? config.get<string>('jwt.secret')) as Secret;
    const payload = jwt.verify(token, secret) as any;
    const roles: string[] = Array.isArray(payload.roles) ? payload.roles : [];
    return roles.includes(Role.ADMIN);
  } catch {
    return false;
  }
}
app.get('/admin', (req, res) => {
  if (!verifyAdminFromReq(req)) {
    return res.redirect(302, '/admin/login');
  }
  try {
    const token = extractTokenFromReq(req);
    if (token) {
      res.cookie('accessToken', token, { httpOnly: false, sameSite: 'lax' });
    }
  } catch {}
  try { res.setHeader('Cache-Control', 'no-store'); } catch {}
  res.setHeader('Content-Security-Policy', adminCsp);
  res.sendFile(adminFile);
});
app.get('/admin/', (req, res) => {
  if (!verifyAdminFromReq(req)) {
    return res.redirect(302, '/admin/login');
  }
  try {
    const token = extractTokenFromReq(req);
    if (token) {
      res.cookie('accessToken', token, { httpOnly: false, sameSite: 'lax' });
    }
  } catch {}
  try { res.setHeader('Cache-Control', 'no-store'); } catch {}
  res.setHeader('Content-Security-Policy', adminCsp);
  res.sendFile(adminFile);
});
// 支持子路径：/admin/* （除 /admin/login 外），统一返回单页并注入令牌
app.get(/^\/admin\/(?!login).*$/, (req, res) => {
  if (!verifyAdminFromReq(req)) {
    return res.redirect(302, '/admin/login');
  }
  try {
    const token = extractTokenFromReq(req);
    if (token) {
      res.cookie('accessToken', token, { httpOnly: false, sameSite: 'lax' });
    }
  } catch {}
  try { res.setHeader('Cache-Control', 'no-store'); } catch {}
  res.setHeader('Content-Security-Policy', adminCsp);
  res.sendFile(adminFile);
});
// 同时挂载 /admin 的路由版本以覆盖子路径（如 /admin/assets）
app.use('/admin', adminPageRouter);
// 兼容路径：在 /api/admin 下也提供页面，便于临时验证
app.use('/api/admin', adminPageRouter);
// 静态服务上传目录，便于图片直接访问
app.use('/uploads', express.static(path.resolve(process.cwd(), 'public/uploads')));
// 探针路由：帮助确认新增路由在 app.ts 中是否生效
app.get('/ping', (_req, res) => res.type('text/plain').send('pong'));
app.get('/', (_req, res) => res.redirect(302, '/admin'));

// 可选降级：在注册 /api 路由之前优先匹配 /api/products*
if (process.env.ENABLE_PRODUCTS_FALLBACK === 'true') {
  app.all('/api/products', (_req, res) => {
    try { process.stdout.write(`[FALLBACK][all-1] /api/products -> empty list\n`); } catch (_e) {
      // ignore stdout write errors
    }
    res.setHeader('x-fallback', 'products:list');
    return res.status(200).json([]);
  });
  app.all(/^\/api\/products(?:\/.*)?$/, (_req, res) => {
    try { process.stdout.write(`[FALLBACK][all-2] /api/products/* -> empty list\n`); } catch (_e) {
      // ignore stdout write errors
    }
    res.setHeader('x-fallback', 'products:list');
    return res.status(200).json([]);
  });
}

// 将 /api/products 降级路由放在所有 /api 路由之前，确保优先匹配（按需启用）
if (process.env.ENABLE_PRODUCTS_FALLBACK === 'true') {
  app.use('/api', apiProductsFallbackRouter);
}
app.use('/api', apiRouter);
app.use('/api', authRouter);
app.use('/api', ordersRouter);
app.use('/api', vouchersRouter);
app.use('/api', auditRouter);
app.use('/api', shipRouter);
app.use('/api', waybillRouter);
app.use('/api', operatorRouter);
app.use('/api', usersRouter);
// 在启用真实数据或Mock仓库时注册 products 路由（默认启用）
if (process.env.DISABLE_DB_SEED !== 'true' || process.env.USE_MOCK_PRODUCTS === 'true') {
  app.use('/api', productsRouter);
} else {
  try { process.stdout.write('[ROUTES] productsRouter skipped due to DISABLE_DB_SEED=true\n'); } catch (_e) {
    // ignore stdout write errors
  }
}
app.use('/api', productsAdminRouter);
app.use('/api', uploadRouter);
app.use('/api', reportsRouter);
// 输出路由堆栈长度以便调试（stdout）
try {
  const len = (app as any)?._router?.stack?.length ?? 0;
  process.stdout.write(`[ROUTES] stack length: ${len}\n`);
} catch (_e) {
  // ignore stdout write errors
}
// 调试：查看路由堆栈
app.use('/_debug', debugRouter);
// 额外兜底调试端点：直接在根路径下输出当前路由列表
app.get('/routes', (req, res) => {
  const stack = (req.app as any)?._router?.stack ?? [];
  const routes: Array<{ method?: string; path?: string; layer?: string }> = [];
  for (const layer of stack) {
    const name = layer.name || 'layer';
    if (layer.route) {
      const path = layer.route.path;
      const methods = Object.keys(layer.route.methods);
      for (const m of methods) {
        routes.push({ layer: name, method: m.toUpperCase(), path });
      }
    } else if (layer.name === 'router' && layer.regexp) {
      routes.push({ layer: name, path: String(layer.regexp) });
    } else {
      routes.push({ layer: name });
    }
  }
  res.json({ count: routes.length, routes });
});
// 额外探针：确认 /admin 路由是否生效
app.get('/admin-test', (_req, res) => res.type('text/plain').send('admin-test-ok'));
if (process.env.TEST_ERR_ROUTE === 'true') {
  app.get('/_throw', (_req, _res) => { throw new Error('TEST_ERR'); });
}
if (process.env.TEST_ERR_PRODUCTS === 'true') {
  app.get('/api/products', (_req, _res) => { throw new Error('TEST_ERR_PRODUCTS'); });
}

// 全局错误处理中间件：将未捕获的异常统一转换为 JSON 响应
// - 对 /api/products 提供开发期降级，避免前端出现红色“加载失败”
app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  try { if (Sentry && typeof Sentry.captureException === 'function') Sentry.captureException(err); } catch {}
  try {
    const msg = (err && (err.message || err.toString())) || 'unknown';
    const name = (err && err.name) || 'Error';
    const stack = (err && err.stack) || '';
    process.stdout.write(`[ERR] ${req.method} ${req.originalUrl} -> ${name}: ${msg}\n`);
    if (stack) process.stdout.write(stack + '\n');
  } catch (_e) {
    // ignore stdout write errors
  }
  const traceId = (res.locals as any)?.traceId;
  const path = req.path || '';
  // 针对产品列表的降级：仅在启用降级时返回空数组
  if (process.env.ENABLE_PRODUCTS_FALLBACK === 'true') {
    if (path === '/api/products' && req.method === 'GET') {
      res.setHeader('x-fallback', 'products:list');
      return res.status(200).json([]);
    }
  }
  const status = 500;
  const code = 'SERVER_ERROR';
  // 默认返回结构化错误，附带 traceId 便于定位
  return res.status(status).json({ code, message: 'internal error', traceId });
});
