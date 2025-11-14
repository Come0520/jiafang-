# 产品价格策略与差异化设计分析

## 1. 价格策略概述

通过对代码的深入分析，系统实现了一套基于用户角色的差异化价格显示策略，旨在满足不同客户群体的需求，同时支持商业运营的灵活性。该策略主要体现在产品价格的显示控制上，而非实际价格计算逻辑。

## 2. 价格结构设计

### 2.1 基础价格属性

系统为产品设计了双层价格结构：

- **原价 (price)**：标准销售价格
- **划线价 (compareAtPrice)**：通常为更高的参考价格或特殊客户价格

这两种价格属性存储在产品的 SKU (库存单位) 级别，每个产品可以包含多个具有不同价格的 SKU。

### 2.2 最小价格计算

在产品列表展示中，系统会计算并显示每个产品的最小价格，提高用户体验：

```typescript
const minPrice = (() => {
  if (p.skus.length === 0) return 0;
  
  // 根据用户角色计算不同的最小价格
  if (isProfessor) {
    const comparePrices = p.skus
      .map((s) => (s.compareAtPrice != null ? Number(s.compareAtPrice) : Number.NaN))
      .filter((x) => Number.isFinite(x));
    return comparePrices.length ? Math.min(...comparePrices) : 0;
  }
  
  return Math.min(...p.skus.map((s) => Number(s.price || 0)));
})();
```

## 3. 差异化价格显示策略

### 3.1 基于角色的价格显示规则

系统根据用户角色决定显示哪种价格，具体规则如下：

| 用户角色 | 显示价格类型 | 价格来源 | 价格目的 |
|---------|------------|---------|----------|
| PROFESSOR_CUSTOMER (专业客户) | 划线价 | compareAtPrice | 提供VIP价格或优惠价格 |
| CUSTOMER (普通客户) | 原价 | price | 标准销售价格 |
| ADMIN/OPERATOR (管理员/操作员) | 原价 | price | 内部参考价格 |

### 3.2 实现机制分析

#### 3.2.1 产品列表页面的价格处理

在产品列表接口中，系统会根据用户角色动态计算每个产品的最小价格：

```typescript
// 角色判断
const isProfessor = roles.includes(Role.PROFESSOR_CUSTOMER);
const isCustomer = roles.includes(Role.CUSTOMER) && !isProfessor;
const isAdminOrOperator = roles.includes(Role.ADMIN) || roles.includes(Role.OPERATOR);

// 产品列表响应格式化
const list = all.map((p) => {
  const minPrice = (() => {
    // 计算最小价格逻辑
  })();
  return {
    id: p.id,
    name: p.name,
    minPrice,
    totalSkus: p.skus.length,
    image: p.mainImage ?? ((p.images || [])[0] || null),
    category: p.category ?? null,
    priceApproved: isAdminOrOperator,
  };
});
```

#### 3.2.2 产品详情页面的价格处理

在产品详情接口中，系统会根据用户角色修改返回的产品数据：

```typescript
// 专业客户看到划线价
if (isProfessor) {
  const masked = {
    ...p,
    skus: (p.skus || []).map((s) => ({
      ...s,
      price: s.compareAtPrice != null ? Number(s.compareAtPrice) : Number(s.price || 0),
    })),
    priceApproved: false,
  } as Product & { priceApproved: boolean };
  return res.json(masked as any);
}

// 普通客户和管理员/操作员看到原价
return res.json({ ...p, priceApproved: isAdminOrOperator });
```

### 3.3 价格权限标记

系统通过 `priceApproved` 字段标记用户是否有权限查看和使用价格：

- 管理员和操作员：`priceApproved = true`
- 专业客户：`priceApproved = false` (但可以看到特殊价格)
- 普通客户：`priceApproved = false`

这个标记可能用于前端UI显示和下单权限检查。

## 4. 价格权限控制

### 4.1 下单权限与价格访问

系统将价格查看和下单权限进行了分离：

1. **价格查看**：通过角色自动控制（如专业客户可查看划线价）
2. **下单权限**：需要额外的 `PRICE_ACCESS` 权限

```typescript
// 订单创建权限检查
const isStaff = roles.includes(Role.ADMIN) || roles.includes(Role.OPERATOR);
const isCustomerApproved = roles.includes(Role.CUSTOMER) && roles.includes(Role.PRICE_ACCESS);
if (!isStaff && !isCustomerApproved) {
  return res.status(403).json({ code: ErrorCode.FORBIDDEN, message: 'customer approval required to place orders' });
}
```

### 4.2 微信用户价格权限控制

通过微信登录的用户默认只获得 `CUSTOMER` 角色，**不会自动获得 `PRICE_ACCESS` 权限**，需要通过后台审批才能获得下单权限。这是一种有意的业务设计，可能用于：

1. 客户资质审核
2. 销售线索收集与跟进
3. 差异化销售策略实施

```typescript
// 初次登录创建客户账号，默认无价格权限（需后台审批）
const randomPass = `wx_${Math.random().toString(36).slice(2, 10)}`;
user = await userRepo.createUser(username, randomPass, [Role.CUSTOMER]);
```

## 5. 价格策略的商业价值

### 5.1 客户分层管理

通过价格差异化策略，系统支持客户分层管理：

- **普通客户**：标准价格，需要额外审批才能下单
- **专业客户**：特殊价格，可能是优惠价格或协议价格
- **内部人员**：原价，用于业务参考

### 5.2 销售线索转化

系统设计了「可见不可买」的模式，潜在客户可以浏览产品，但需要申请才能获得购买权限，有助于：

1. 收集潜在客户信息
2. 进行客户资质审核
3. 提供个性化的销售服务
4. 提高客户转化率

### 5.3 灵活的促销策略

通过 `compareAtPrice` 字段，可以灵活实现多种促销策略：

- **折扣促销**：划线价高于原价，显示折扣效果
- **会员专享价**：为专业客户提供特殊价格
- **协议价格**：为特定客户群体设置定制价格

## 6. 代码实现亮点

### 6.1 优雅的价格计算逻辑

产品列表中的最小价格计算逻辑设计优雅，使用了立即执行函数和数组操作，代码简洁高效：

```typescript
const minPrice = (() => {
  // 价格计算逻辑
})();
```

### 6.2 严格的价格空值处理

代码中对价格的空值处理非常严格，避免了计算错误：

```typescript
// 处理可能的 null/undefined 值
const comparePrices = p.skus
  .map((s) => (s.compareAtPrice != null ? Number(s.compareAtPrice) : Number.NaN))
  .filter((x) => Number.isFinite(x));
```

### 6.3 响应数据的精细化控制

根据角色动态调整返回的数据结构，确保用户只能看到其权限范围内的信息。

## 7. 改进建议

### 7.1 完善价格策略管理

建议增加价格策略的管理功能：

1. **价格规则配置**：支持通过后台配置不同角色的价格规则，无需修改代码
2. **批量价格管理**：支持批量设置和更新产品价格
3. **价格历史记录**：记录价格变更历史，便于审计和分析

### 7.2 增强价格计算逻辑

当前的价格计算比较简单，可以增强为更复杂的策略：

1. **多维度价格策略**：基于时间、数量、区域等多维度的价格计算
2. **阶梯价格**：不同购买数量对应不同价格
3. **优惠券集成**：与优惠券系统集成，实现复杂的促销计算

### 7.3 优化用户体验

1. **价格审批流程优化**：为微信用户提供更清晰的价格审批申请流程
2. **价格变更通知**：当产品价格发生变化时，通知相关客户
3. **价格对比功能**：允许用户查看不同规格的价格对比

### 7.4 数据一致性保障

加强价格数据的一致性保障：

1. **数据验证增强**：确保 price 和 compareAtPrice 的数据合理性
2. **事务支持**：在价格更新操作中使用事务，确保数据一致性
3. **缓存策略**：合理使用缓存，提高价格查询性能

## 8. 总结

系统的价格策略设计体现了精细化运营的商业思想，通过基于角色的差异化价格显示，实现了客户分层管理和销售线索转化。代码实现上采用了清晰的条件判断和数据处理逻辑，确保了价格显示的准确性和安全性。

这种设计特别适合 B2B 或半 B2B 性质的电商平台，可以有效控制价格信息的可见性，同时通过审批机制筛选优质客户，提高销售效率和客户满意度。未来可以通过增强价格策略的灵活性、优化用户体验和加强数据一致性保障等方式，进一步提升系统的价格管理能力。