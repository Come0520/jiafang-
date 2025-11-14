import { PrismaClient } from '@prisma/client';

// 统一 Prisma 客户端为单例，避免测试并发创建过多连接
// 在 Jest/开发环境下复用同一个实例，生产环境同样受益于连接池复用。
const globalForPrisma = globalThis as unknown as {
  __db?: PrismaClient;
};

export const db: PrismaClient =
  globalForPrisma.__db ??
  new PrismaClient({
    // 在开发环境打印 Prisma 错误日志，便于定位问题
    log: process.env.NODE_ENV === 'production' ? [] : ['error'],
  });

if (!globalForPrisma.__db) {
  globalForPrisma.__db = db;
}