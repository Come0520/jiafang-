import { prismaOrderRepo } from './prismaOrderRepo';
import { mockOrderRepo } from './mockOrderRepo';

// 在测试环境或显式设置 USE_MOCK_ORDERS=true 时使用内存仓库，避免依赖真实数据库
// 好处：
// - 单测在无数据库的环境下也能稳定运行
// - 本地开发可通过环境变量快速切换
const useMock = process.env.NODE_ENV === 'test' || process.env.USE_MOCK_ORDERS === 'true';
export const orderRepo = useMock ? mockOrderRepo : prismaOrderRepo;