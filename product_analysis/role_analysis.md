# 系统角色体系与权限设计分析

## 1. 角色体系概览

根据代码分析，系统采用了基于角色的访问控制系统(RBAC)，定义了6个核心角色，覆盖了从系统管理到客户购买的完整业务流程。角色设计遵循最小权限原则，通过角色组合实现灵活的权限分配。

### 1.1 角色定义

| 角色名称 | 标识符 | 角色描述 | 权限级别 |
|---------|--------|---------|----------|
| 管理员 | `ADMIN` | 系统最高权限，负责整体系统管理 | 最高 |
| 操作员 | `OPERATOR` | 负责日常业务操作，如处理凭证等 | 高 |
| 客户 | `CUSTOMER` | 普通购买用户 | 中 |
| 专业客户 | `PROFESSOR_CUSTOMER` | 享有特殊价格的VIP客户 | 中-高 |
| 审核员 | `REVIEWER` | 负责审批相关操作 | 中 |

### 1.2 功能权限定义

| 权限名称 | 标识符 | 权限描述 | 权限级别 |
|---------|--------|---------|----------|
| 价格访问权限 | `PRICE_ACCESS` | 附加权限，控制价格可见性和下单权限 | 低 |

### 1.3 角色与权限分组

系统将角色和权限进行了逻辑分组，便于批量授权和权限检查：

```typescript
// 客户相关角色
export const CUSTOMER_ROLES = [Role.CUSTOMER, Role.PROFESSOR_CUSTOMER];

// 管理员相关角色
export const ADMIN_ROLES = [Role.ADMIN];

// 操作员相关角色
export const OPERATOR_ROLES = [Role.OPERATOR];

// 支持的用户管理角色 - 表示系统中可通过管理接口进行创建和管理的用户角色
export const USER_MANAGEMENT_ROLES = [Role.ADMIN, Role.OPERATOR, Role.CUSTOMER, Role.PROFESSOR_CUSTOMER];
```

## 2. 权限机制分析

### 2.1 认证流程

系统使用 JWT (JSON Web Token) 进行身份认证，认证流程如下：

1. 用户通过登录接口（账号密码或微信登录）获取 JWT Token
2. 访问受保护接口时在请求头中携带 Token
3. 服务器验证 Token 有效性并解析用户角色信息
4. 根据角色信息执行相应的权限检查

```typescript
// Token 验证示例
const auth = req.headers['authorization'] as string | undefined;
if (!auth || !auth.startsWith('Bearer ')) {
  return res.status(401).json({ code: 'UNAUTHORIZED', message: 'token required' });
}
try {
  const token = auth.slice('Bearer '.length);
  const secret = (process.env.JWT_SECRET ?? config.get<string>('jwt.secret')) as Secret;
  const payload = jwt.verify(token, secret) as any;
  roles = Array.isArray(payload.roles) ? payload.roles : [];
} catch {
  return res.status(401).json({ code: 'UNAUTHORIZED', message: 'invalid token' });
}
```

### 2.2 权限应用场景

#### 2.2.1 产品价格显示控制

系统根据用户角色决定显示的价格类型，实现差异化定价策略：

- **PROFESSOR_CUSTOMER 角色**：显示划线价（compareAtPrice）
- **CUSTOMER 角色**：显示原价（price）
- **ADMIN/OPERATOR 角色**：显示原价并标记为已授权

```typescript
// 产品列表中的价格处理
const isProfessor = roles.includes(Role.PROFESSOR_CUSTOMER);
const isCustomer = roles.includes(Role.CUSTOMER) && !isProfessor;
const isAdminOrOperator = roles.includes(Role.ADMIN) || roles.includes(Role.OPERATOR);

const minPrice = (() => {
  if (p.skus.length === 0) return 0;
  
  // professor_customer 看到划线价
  if (isProfessor) {
    const comparePrices = p.skus
      .map((s) => (s.compareAtPrice != null ? Number(s.compareAtPrice) : Number.NaN))
      .filter((x) => Number.isFinite(x));
    return comparePrices.length ? Math.min(...comparePrices) : 0;
  }
  
  // customer 和管理员/操作员 看到原价
  return Math.min(...p.skus.map((s) => Number(s.price || 0)));
})();
```

#### 2.2.2 订单创建权限控制

系统对订单创建操作进行严格的权限控制：

- **ADMIN/OPERATOR 角色**：不受限制，可以直接下单
- **CUSTOMER 角色**：需要同时拥有 PRICE_ACCESS 权限才能下单
- **PROFESSOR_CUSTOMER 角色**：未明确限制，推测也需要 PRICE_ACCESS 权限

```typescript
// 订单创建权限检查
const isStaff = roles.includes(Role.ADMIN) || roles.includes(Role.OPERATOR);
const isCustomerApproved = roles.includes(Role.CUSTOMER) && roles.includes(Role.PRICE_ACCESS);
if (!isStaff && !isCustomerApproved) {
  return res.status(403).json({ code: ErrorCode.FORBIDDEN, message: 'customer approval required to place orders' });
}
```

#### 2.2.3 微信登录用户角色自动分配

通过微信登录的用户，系统会自动分配 CUSTOMER 角色，但**默认不分配 PRICE_ACCESS 权限**，需要通过后台审批才能获得下单权限。

```typescript
// 初次登录创建客户账号，默认无价格权限（需后台审批）
const randomPass = `wx_${Math.random().toString(36).slice(2, 10)}`;
user = await userRepo.createUser(username, randomPass, [Role.CUSTOMER]);

// 发现已有账号但缺少 customer 角色则补齐
if (!Array.isArray(user.roles) || !user.roles.includes(Role.CUSTOMER)) {
  const nextRoles = Array.from(new Set([...(user.roles || []), Role.CUSTOMER]));
  try {
    user = await userRepo.updateRoles(user.username, nextRoles);
  } catch {
    // 忽略角色更新失败
  }
}
```

### 2.3 权限安全措施

1. **登录限流**：使用 express-rate-limit 对登录接口进行限流保护

2. **密码加密**：使用 bcrypt 对用户密码进行哈希处理，不存储明文密码

3. **账号禁用机制**：支持账号禁用功能，禁用的账号无法登录

4. **Token 过期机制**：JWT Token 设置过期时间，增强安全性

## 3. 角色设计亮点

### 3.1 分离权限与角色

系统将基本角色（如 ADMIN、CUSTOMER）与功能权限（如 PRICE_ACCESS）分离，实现更灵活的权限组合。其中，PRICE_ACCESS 是一个功能权限而非完整角色，用于控制价格可见性和下单权限。例如，CUSTOMER 角色需要同时拥有 PRICE_ACCESS 权限才能下单，这种设计使得权限管理更加精细化。

### 3.2 差异化用户体验

通过 PROFESSOR_CUSTOMER 角色与普通 CUSTOMER 角色的区分，系统能够为不同用户群体提供差异化的价格和服务，有助于客户分层管理和提升用户体验。

### 3.3 开发环境便捷性

系统提供了开发环境管理员后门功能，便于开发和测试，同时通过配置控制确保生产环境安全性。

```typescript
// 开发环境本地管理员后门
const devAdminEnabled = (process.env.DEV_ADMIN_ENABLED === 'true') || (config.has('devAdmin.enabled') ? (config.get<boolean>('devAdmin.enabled')) : false);
if (devAdminEnabled && username === devAdminUser && password === devAdminPass) {
  // 生成管理员 Token
}
```

## 4. 改进建议

### 4.1 完善角色管理接口

目前代码中未看到完整的角色管理接口，建议增加以下功能：

- 角色创建、修改、删除接口
- 用户角色分配和撤销接口
- 角色权限查看和审计日志

### 4.2 细化权限粒度

建议将当前的粗粒度权限控制进一步细化：

- 将产品管理拆分为查看、创建、修改、删除等细粒度权限
- 将订单管理拆分为创建、查看、修改状态、取消等细粒度权限

### 4.3 增加权限继承机制

可以引入权限继承机制，简化角色管理：

- PROFESSOR_CUSTOMER 可以继承 CUSTOMER 的所有权限
- OPERATOR 可以继承部分 ADMIN 权限

### 4.4 完善审计日志

建议增加详细的操作审计日志，记录所有权限相关操作：

- 角色分配和变更记录
- 敏感操作的执行记录（如订单取消、产品修改等）
- 权限验证失败的访问尝试记录

## 5. 总结

系统的角色体系设计较为完善，涵盖了电商业务所需的主要角色类型，并通过角色组合实现了灵活的权限控制。差异化定价和客户分层策略体现了系统的商业价值导向。权限验证机制贯穿于各个关键业务流程中，确保了系统的安全性。

未来可以通过细化权限粒度、完善角色管理接口、增强审计功能等方式，进一步提升系统的权限管理能力和安全性。