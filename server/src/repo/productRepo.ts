import { prismaProductRepo } from './prismaProductRepo';
import { mockProductRepo } from './mockProductRepo';

// 开发期可通过环境变量启用内存Mock仓库
// USE_MOCK_PRODUCTS=true 时使用 mockProductRepo，否则使用 Prisma 仓库
export const productRepo = (process.env.USE_MOCK_PRODUCTS === 'true') ? mockProductRepo : prismaProductRepo;