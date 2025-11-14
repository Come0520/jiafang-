// 全局测试环境初始化：统一设置为 test，并设置 JWT 密钥。
process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

// 强制使用内存仓库以避免 CI 连接数据库；同时禁用 Prisma 种子逻辑。
process.env.USE_MOCK_USERS = process.env.USE_MOCK_USERS || 'true';
process.env.DISABLE_DB_SEED = process.env.DISABLE_DB_SEED || 'true';
// 其余可选的内存仓库开关（审计/订单），在 test 环境下本就默认为 mock，这里显式声明以提高一致性。
process.env.USE_MOCK_AUDIT = process.env.USE_MOCK_AUDIT || 'true';
process.env.USE_MOCK_ORDERS = process.env.USE_MOCK_ORDERS || 'true';

// 保留统一持久化配置，但不强制真实连接；若具体实现为 mock，将忽略数据库。
process.env.NODE_CONFIG = JSON.stringify({
  persistence: { driver: 'prisma' },
  jwt: { secret: process.env.JWT_SECRET, expiresIn: '1h' },
});

// 提供 Supabase DSN 的占位（避免误用本地/SQLite）；真实连接在测试中可通过 jest.mock 拦截。
process.env.DATABASE_URL = process.env.DATABASE_URL ||
  'postgresql://postgres:example@db.project-ref.supabase.co:5432/postgres?schema=public&sslmode=require';

// 测试结束后尝试断开 Prisma 连接（若存在），避免资源泄漏
afterAll(async () => {
  try {
    const { db } = await import('../src/db/prisma');
    await db.$disconnect();
  } catch {
    // ignore disconnect errors
  }
});