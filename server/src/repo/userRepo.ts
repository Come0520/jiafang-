import { prismaUserRepo } from './prismaUserRepo';
import { mockUserRepo } from './mockUserRepo';

// 使用环境变量切换用户仓库实现
// USE_MOCK_USERS=true 时使用内存仓库；否则使用 Prisma 仓库
export const userRepo = (process.env.USE_MOCK_USERS === 'true') ? mockUserRepo : prismaUserRepo;

// 类型透传（保持对现有导入的兼容性）
export type { User } from './prismaUserRepo';