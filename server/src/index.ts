import type { Express } from 'express';
import { URL } from 'node:url';
import path from 'path';
import { startScheduler } from './jobs/inventory';
import { startShippingNotificationWorker } from './jobs/shippingNotification';
import { startVoucherTimeoutWorker } from './jobs/voucherTimeout';
import config from 'config';

// 严格校验：仅允许 Postgres 的 DATABASE_URL（Supabase 推荐）
(() => {
  const dsn = process.env.DATABASE_URL || '';
  if (!dsn) {
    process.stdout.write(
      '[BOOT] ERROR: DATABASE_URL is not set. Please configure a PostgreSQL DSN (Supabase recommended), e.g. postgresql://user:pass@host:5432/db?schema=public\n'
    );
    process.exit(1);
  }
  // 拒绝 SQLite 连接串
  if (dsn.startsWith('file:') || dsn.startsWith('sqlite:')) {
    process.stdout.write('[BOOT] ERROR: Non-Postgres DATABASE_URL detected (file/sqlite). PostgreSQL is required.\n');
    process.exit(1);
  }
  try {
    const u = new URL(dsn);
    const protoOk = u.protocol === 'postgresql:' || u.protocol === 'postgres:';
    if (!protoOk) {
      process.stdout.write('[BOOT] ERROR: DATABASE_URL must use postgres protocol (postgresql:// or postgres://).\n');
      process.exit(1);
    }
    const host = u.hostname || '';
    const hostLooksSupabase = /supabase\.(co|com)$/i.test(host) || host.includes('supabase');
    // Supabase 推荐：如检测到 Supabase 主机但未开启 SSL，则给出提示
    if (hostLooksSupabase && !/sslmode=require/i.test(dsn)) {
      process.stdout.write('[BOOT] WARN: Supabase DSN missing sslmode=require; Supabase recommends SSL.\n');
    }
  } catch (e) {
    process.stdout.write(`[BOOT] ERROR: Invalid DATABASE_URL format: ${(e as Error).message}\n`);
    process.exit(1);
  }
})();

// 生产环境安全校验：禁止开发后门、禁止弱 JWT 秘钥
(() => {
  const isProd = (process.env.NODE_ENV || '').toLowerCase() === 'production';
  if (!isProd) return;
  try {
    const devAdminEnabled = process.env.DEV_ADMIN_ENABLED === 'true'
      || ((config as any).has && (config as any).has('devAdmin.enabled') ? Boolean((config as any).get('devAdmin.enabled')) : false);
    if (devAdminEnabled) {
      process.stdout.write('[BOOT] ERROR: devAdmin backdoor enabled in production. Disable devAdmin.enabled and remove default credentials.\n');
      process.exit(1);
    }
  } catch {}
  try {
    const jwtSecret = (process.env.JWT_SECRET ?? ((config as any).get ? String((config as any).get('jwt.secret')) : '')) as string;
    if (!jwtSecret || jwtSecret === 'dev-secret-change-me') {
      process.stdout.write('[BOOT] ERROR: Weak JWT secret detected in production. Set JWT_SECRET to a strong secret.\n');
      process.exit(1);
    }
  } catch {}
})();

const appModulePath = path.join(__dirname, 'app');
const { app } = require(appModulePath) as { app: Express };

const port = process.env.PORT ? Number(process.env.PORT) : 3000;

// 路由在 app.ts 中统一注册
process.stdout.write(`[BOOT] using app module: ${appModulePath}\n`);
process.stdout.write(`[BOOT] routes added via app.ts\n`);

app.listen(port, () => {
  try {
    const dsn = process.env.SENTRY_DSN || '';
    if (dsn) {
      const sentry = require('@sentry/node');
      sentry.init({ dsn, environment: process.env.NODE_ENV || 'development', tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE || 0) });
      process.stdout.write('[BOOT] Sentry initialized\n');
    }
  } catch {}
  // Avoid ESLint no-console: use stdout for startup message
  process.stdout.write(`Server listening on http://localhost:${port}\n`);
  // 在开发/排障时可通过环境变量关闭库存定时任务，避免无数据库时引发 Prisma 初始化错误
  // 仅当 ENABLE_SCHEDULER=true 时才启动（生产可显式开启）
  if (process.env.ENABLE_SCHEDULER === 'true') {
    startScheduler();
  } else {
    try { process.stdout.write('[BOOT] scheduler disabled (ENABLE_SCHEDULER!=true)\n'); } catch (_e) { /* ignore stdout write errors */ }
  }
  if (process.env.ENABLE_QUEUE === 'true') {
    startShippingNotificationWorker().catch(() => {});
    startVoucherTimeoutWorker().catch(() => {});
  }
});
