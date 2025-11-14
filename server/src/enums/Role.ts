// 系统角色枚举定义
// 集中管理所有角色常量，避免硬编码
export enum Role {
  // 管理员 - 拥有最高权限
  ADMIN = 'admin',
  // 操作员 - 处理凭证等操作
  OPERATOR = 'operator',
  // 客户 - 普通客户角色
  CUSTOMER = 'customer',
  // 专业客户 - 具有特殊权限的客户
  PROFESSOR_CUSTOMER = 'professor_customer',
  // 审核员 - 用于审核操作
  REVIEWER = 'reviewer',
  // 价格访问权限 - 允许查看价格
  PRICE_ACCESS = 'price_access'
}

// 角色描述映射
export const ROLE_LABELS: Record<Role, string> = {
  [Role.ADMIN]: '管理员',
  [Role.OPERATOR]: '操作员',
  [Role.CUSTOMER]: '客户',
  [Role.PROFESSOR_CUSTOMER]: '专业客户',
  [Role.REVIEWER]: '审核员',
  [Role.PRICE_ACCESS]: '价格访问权限'
};

// 所有有效角色列表
export const ALL_ROLES = Object.values(Role);

// 客户相关角色
export const CUSTOMER_ROLES = [Role.CUSTOMER, Role.PROFESSOR_CUSTOMER];

// 管理员相关角色
export const ADMIN_ROLES = [Role.ADMIN];

// 操作员相关角色
export const OPERATOR_ROLES = [Role.OPERATOR];

// 支持的用户管理角色（用于用户管理界面）
export const USER_MANAGEMENT_ROLES = [
  Role.ADMIN,
  Role.OPERATOR,
  Role.CUSTOMER,
  Role.PROFESSOR_CUSTOMER,
  Role.REVIEWER,
  Role.PRICE_ACCESS,
];
