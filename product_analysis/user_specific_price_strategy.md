# 用户特定价格策略配置方案

## 1. 需求概述

基于现有的角色价格策略，增加用户级别的价格策略配置功能，允许系统管理员为特定用户设置个性化的价格计算规则，例如：
- 为VIP用户设置划线价上浮20%
- 为特定客户设置原价折扣
- 为不同用户群体设置不同的价格系数

## 2. 系统现状分析

### 2.1 现有价格结构

系统目前采用双层价格结构：
- **原价 (price)**：标准销售价格
- **划线价 (compareAtPrice)**：通常为更高的参考价格或特殊客户价格

### 2.2 现有价格策略

系统根据用户角色决定显示的价格类型：
- **PROFESSOR_CUSTOMER 角色**：显示划线价（compareAtPrice）
- **CUSTOMER 角色**：显示原价（price）
- **ADMIN/OPERATOR 角色**：显示原价并标记为已授权

### 2.3 技术实现现状

价格计算主要在产品列表和产品详情接口中进行，通过角色判断动态调整返回的价格数据。

## 3. 用户特定价格策略设计

### 3.1 数据模型设计

#### 3.1.1 新增 UserPriceStrategy 表

```sql
CREATE TABLE user_price_strategy (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  strategy_type VARCHAR(50) NOT NULL,  -- 'MULTIPLIER', 'FIXED_DISCOUNT', 'PERCENTAGE_DISCOUNT'
  price_type VARCHAR(50) NOT NULL,      -- 'ORIGINAL', 'COMPARE_AT'
  value NUMERIC(10,2) NOT NULL,         -- 策略值，根据 strategy_type 有不同含义
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, price_type, strategy_type)
);

CREATE INDEX idx_user_price_strategy_user_id ON user_price_strategy(user_id);
CREATE INDEX idx_user_price_strategy_active ON user_price_strategy(is_active);
```

#### 3.1.2 Prisma Schema 定义

```typescript
model UserPriceStrategy {
  id           Int      @id @default(autoincrement())
  userId       String   @map("user_id")
  strategyType String   @map("strategy_type") // 'MULTIPLIER', 'FIXED_DISCOUNT', 'PERCENTAGE_DISCOUNT'
  priceType    String   @map("price_type")    // 'ORIGINAL', 'COMPARE_AT'
  value        Decimal  @map("value")
  isActive     Boolean  @default(true) @map("is_active")
  createdAt    DateTime @default(now()) @map("created_at")
  updatedAt    DateTime @default(now()) @updatedAt @map("updated_at")
  
  user         User     @relation(fields: [userId], references: [username], onDelete: Cascade)
  
  @@unique([userId, priceType, strategyType])
  @@index([userId])
  @@index([isActive])
  @@map("user_price_strategy")
}

model User {
  // 现有字段保持不变
  
  // 添加与价格策略的关系
  priceStrategies UserPriceStrategy[]
}
```

### 3.2 API 接口设计

#### 3.2.1 管理员接口 - 创建用户价格策略

```typescript
// POST /admin/users/:username/price-strategies
interface CreateUserPriceStrategyRequest {
  strategyType: 'MULTIPLIER' | 'FIXED_DISCOUNT' | 'PERCENTAGE_DISCOUNT';
  priceType: 'ORIGINAL' | 'COMPARE_AT';
  value: number;
  isActive?: boolean;
}

interface CreateUserPriceStrategyResponse {
  id: number;
  userId: string;
  strategyType: string;
  priceType: string;
  value: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
```

#### 3.2.2 管理员接口 - 获取用户价格策略列表

```typescript
// GET /admin/users/:username/price-strategies
interface UserPriceStrategyListResponse {
  strategies: Array<{
    id: number;
    userId: string;
    strategyType: string;
    priceType: string;
    value: number;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  }>;
}
```

#### 3.2.3 管理员接口 - 更新用户价格策略

```typescript
// PUT /admin/users/:username/price-strategies/:id
interface UpdateUserPriceStrategyRequest {
  value?: number;
  isActive?: boolean;
}

interface UpdateUserPriceStrategyResponse {
  id: number;
  userId: string;
  strategyType: string;
  priceType: string;
  value: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
```

#### 3.2.4 管理员接口 - 删除用户价格策略

```typescript
// DELETE /admin/users/:username/price-strategies/:id
interface DeleteUserPriceStrategyResponse {
  success: boolean;
  message: string;
}
```

### 3.3 价格计算逻辑实现

#### 3.3.1 价格策略应用顺序

1. 首先应用用户特定的价格策略（如果有）
2. 然后应用基于角色的价格策略

#### 3.3.2 产品列表价格计算优化

```typescript
// 增强的最小价格计算逻辑
async function calculateMinPrice(product, roles, username) {
  if (product.skus.length === 0) return 0;
  
  // 获取用户特定价格策略
  const userStrategies = await userPriceStrategyRepo.getUserStrategies(username);
  
  // 根据用户角色和策略计算价格
  if (roles.includes(Role.PROFESSOR_CUSTOMER)) {
    // 专业客户：首先尝试使用比较价格
    let prices = product.skus
      .map(sku => {
        let price = sku.compareAtPrice != null ? Number(sku.compareAtPrice) : Number.NaN;
        
        // 应用用户特定价格策略
        if (!Number.isNaN(price)) {
          price = applyUserPriceStrategies(price, 'COMPARE_AT', userStrategies);
        }
        
        return price;
      })
      .filter(x => Number.isFinite(x));
    
    return prices.length ? Math.min(...prices) : 0;
  } else {
    // 普通客户和管理员/操作员：使用原价
    let prices = product.skus
      .map(sku => {
        let price = Number(sku.price || 0);
        
        // 应用用户特定价格策略
        price = applyUserPriceStrategies(price, 'ORIGINAL', userStrategies);
        
        return price;
      })
      .filter(x => Number.isFinite(x));
    
    return prices.length ? Math.min(...prices) : 0;
  }
}

// 应用用户特定价格策略
function applyUserPriceStrategies(basePrice, priceType, strategies) {
  let finalPrice = basePrice;
  
  // 筛选出活跃且匹配价格类型的策略
  const applicableStrategies = strategies.filter(
    s => s.isActive && s.priceType === priceType
  );
  
  // 按策略类型应用价格调整
  applicableStrategies.forEach(strategy => {
    switch (strategy.strategyType) {
      case 'MULTIPLIER':
        finalPrice *= Number(strategy.value);
        break;
      case 'FIXED_DISCOUNT':
        finalPrice -= Number(strategy.value);
        if (finalPrice < 0) finalPrice = 0;
        break;
      case 'PERCENTAGE_DISCOUNT':
        finalPrice *= (1 - Number(strategy.value) / 100);
        break;
    }
  });
  
  return finalPrice;
}
```

#### 3.3.3 产品详情价格计算优化

```typescript
// 增强的产品详情价格处理
async function enhanceProductWithPrices(product, roles, username) {
  // 获取用户特定价格策略
  const userStrategies = await userPriceStrategyRepo.getUserStrategies(username);
  
  // 专业客户看到划线价并应用用户特定策略
  if (roles.includes(Role.PROFESSOR_CUSTOMER)) {
    const masked = {
      ...product,
      skus: (product.skus || []).map(sku => ({
        ...sku,
        price: sku.compareAtPrice != null 
          ? applyUserPriceStrategies(Number(sku.compareAtPrice), 'COMPARE_AT', userStrategies)
          : applyUserPriceStrategies(Number(sku.price || 0), 'ORIGINAL', userStrategies),
        originalPrice: sku.compareAtPrice != null ? Number(sku.compareAtPrice) : Number(sku.price || 0),
        hasUserSpecificPrice: userStrategies.some(s => s.isActive && s.priceType === 'COMPARE_AT')
      })),
      priceApproved: false,
      hasUserSpecificPriceStrategy: userStrategies.length > 0
    };
    return masked;
  }
  
  // 普通客户和管理员/操作员看到原价并应用用户特定策略
  return {
    ...product,
    skus: (product.skus || []).map(sku => ({
      ...sku,
      price: applyUserPriceStrategies(Number(sku.price || 0), 'ORIGINAL', userStrategies),
      originalPrice: Number(sku.price || 0),
      hasUserSpecificPrice: userStrategies.some(s => s.isActive && s.priceType === 'ORIGINAL')
    })),
    priceApproved: roles.includes(Role.ADMIN) || roles.includes(Role.OPERATOR),
    hasUserSpecificPriceStrategy: userStrategies.length > 0
  };
}
```

## 4. 后台管理界面设计

### 4.1 用户价格策略管理页面

在用户管理界面中，增加价格策略管理功能：

1. **用户详情页**：
   - 添加「价格策略」标签页
   - 显示用户当前的价格策略列表
   - 提供添加、编辑、删除价格策略的功能

2. **价格策略表单**：
   - 策略类型选择：乘数、固定折扣、百分比折扣
   - 价格类型选择：原价、划线价
   - 策略值输入框
   - 启用/禁用开关

3. **预览功能**：
   - 实时显示应用策略后的价格示例
   - 提供常见产品的价格预览列表

## 5. 实现步骤

### 5.1 数据层实现

1. 更新 Prisma schema 添加新表
2. 创建数据库迁移
3. 实现 UserPriceStrategy 仓库类

### 5.2 服务层实现

1. 创建 UserPriceStrategyService
2. 实现价格计算服务的增强

### 5.3 API 层实现

1. 添加管理员价格策略相关路由
2. 实现价格策略的 CRUD 操作
3. 更新产品查询接口，集成用户特定价格策略

### 5.4 前端实现

1. 更新管理员后台用户详情页面，添加价格策略管理功能
2. 优化小程序端价格显示，支持用户特定价格

## 6. 测试方案

### 6.1 单元测试

1. 测试价格策略应用逻辑
2. 测试不同策略组合的价格计算
3. 测试用户特定策略与角色策略的优先级

### 6.2 集成测试

1. 测试 API 接口的正确性
2. 测试数据库操作的事务性
3. 测试用户登录后的价格显示

### 6.3 端到端测试

1. 模拟管理员创建价格策略
2. 模拟不同用户访问产品页面，验证价格显示
3. 测试订单创建时的价格计算

## 7. 性能考虑

### 7.1 缓存策略

1. 缓存用户价格策略，减少数据库查询
2. 考虑使用 Redis 存储热点用户的价格策略

### 7.2 查询优化

1. 为 user_price_strategy 表创建适当的索引
2. 在查询产品时，批量加载相关用户的价格策略

## 8. 安全考虑

### 8.1 权限控制

1. 确保只有管理员可以配置用户价格策略
2. 验证用户只能查看自己的价格信息

### 8.2 数据验证

1. 对价格策略值进行合理性检查
2. 防止恶意输入导致价格计算异常

## 9. 总结

本方案通过增加用户特定价格策略功能，显著提升了系统的价格管理灵活性，使企业能够：

1. 为重要客户提供个性化定价
2. 灵活应对不同客户群体的价格需求
3. 实现更精细的客户分层管理
4. 支持更复杂的销售策略实施

该功能与现有的角色价格策略相互补充，既保留了基于角色的通用价格策略，又增加了针对特定用户的个性化配置能力，为企业的差异化定价提供了强大支持。