// 报表相关的类型定义

// API通用响应格式
export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error?: {
    code: string | number;
    message: string;
  } | null;
}

// 报表查询参数
export interface ReportsQuery {
  startDate?: string;
  endDate?: string;
  limit?: number;
}

// 商品销售排行项
export interface ProductRankingItem {
  id: string;
  name: string;
  quantity: number;
  totalSales: number;
  cost: number;
  profit: number;
  profitRate: number;
}

// 客户排行项
export interface CustomerRankingItem {
  id: string;
  username: string;
  orderCount: number;
  totalSpent: number;
  averageOrderValue: number;
}

// 销售趋势数据点
export interface TrendDataPoint {
  date: string;
  sales: number;
  profit: number;
  orderCount: number;
}

// 统计概览数据
export interface OverviewStats {
  totalSales: number;
  totalProfit: number;
  totalOrders: number;
  averageOrderValue: number;
  averageProfitRate: number;
}

// 完整报表数据
export interface ReportData {
  overview: OverviewStats;
  topProducts: ProductRankingItem[];
  topCustomers: CustomerRankingItem[];
  trendData: TrendDataPoint[];
  dateRange: {
    start: string;
    end: string;
  };
}

// 错误类型
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class DatabaseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseError';
  }
}