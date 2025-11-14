# 订单流程与业务规则分析

## 1. 订单状态体系

系统实现了完整的订单状态流转体系，通过7个明确的状态定义了订单从创建到完成的全生命周期管理：

```typescript
export enum OrderState {
  PENDING_VOUCHER = 'PENDING_VOUCHER', // 待凭证（下单已生成）
  IN_REVIEW = 'IN_REVIEW',             // 凭证审核中
  PAID_CONFIRMED = 'PAID_CONFIRMED',   // 已核款（待发货）
  SHIPPED = 'SHIPPED',                 // 已发货
  COMPLETED = 'COMPLETED',             // 已完成
  REJECTED = 'REJECTED',               // 凭证驳回
  CANCELLED = 'CANCELLED',             // 已取消
}
```

## 2. 订单创建与初始化流程

### 2.1 创建订单接口实现

```typescript
router.post('/orders', async (req, res) => {
  const { items, address } = req.body || {};
  if (!Array.isArray(items) || items.length === 0 || typeof address !== 'string') {
    return res.status(400).json({ code: ErrorCode.ORDER_INVALID_PAYLOAD, message: 'invalid order payload' });
  }
  // ... 权限验证和订单创建逻辑
  const order = createOrder({ items, address, lockHours, userId });
  await orderRepo.insert(order);
  // 注册凭证超时自动取消任务
  if (process.env.ENABLE_QUEUE === 'true') {
    enqueueVoucherTimeout(order).catch(() => {});
  }
  return res.status(201).json({ id: order.id, state: order.state, lockedUntil: order.lockedUntil });
});
```

### 2.2 订单对象结构

订单对象包含以下核心字段：

```typescript
export type Order = {
  id: string;                // 订单唯一标识
  userId?: string | null;    // 下单用户ID
  items: OrderItem[];        // 订单项（SKU和数量）
  address: string;           // 收货地址
  state: OrderState;         // 订单状态
  lockedUntil: Date | null;  // 库存锁定截止时间
  voucherFiles?: VoucherFile[]; // 付款凭证文件
  auditReason?: string;      // 审核原因（通过/驳回）
  shipping?: ShippingInfo;   // 发货信息
  createdAt: Date;           // 创建时间
  updatedAt: Date;           // 更新时间
};
```

## 3. 完整订单状态流转流程

根据代码分析，系统实现了以下订单状态流转流程：

```mermaid
flowchart TD
    A[PENDING_VOUCHER<br>待凭证] --> B[IN_REVIEW<br>凭证审核中]
    B --> C[PAID_CONFIRMED<br>已核款]
    C --> D[SHIPPED<br>已发货]
    D --> E[COMPLETED<br>已完成]
    B --> F[REJECTED<br>凭证驳回]
    A --> G[CANCELLED<br>已取消]
    F --> G
```

### 3.1 关键状态转换条件

| 当前状态 | 目标状态 | 触发条件 | 权限要求 |
|---------|---------|---------|----------|
| PENDING_VOUCHER | IN_REVIEW | 上传付款凭证 | 客户或管理员 |
| IN_REVIEW | PAID_CONFIRMED | 管理员审核通过 | 管理员/操作员 |
| IN_REVIEW | REJECTED | 管理员审核驳回 | 管理员/操作员 |
| PAID_CONFIRMED | SHIPPED | 录入发货信息 | 管理员/操作员 |
| SHIPPED | COMPLETED | 完成订单（确认收货） | 管理员/系统 |
| PENDING_VOUCHER | CANCELLED | 客户或管理员取消 | 客户/管理员 |
| REJECTED | CANCELLED | 客户或管理员取消 | 客户/管理员 |

## 4. 核心业务规则

### 4.1 库存锁定机制

**业务逻辑**：订单创建时自动锁定库存，防止超卖。

```typescript
export function createOrder(payload: {
  items: OrderItem[];
  address: string;
  lockHours: number;
  userId?: string | null;
}): Order {
  // ...
  const now = new Date();
  const lockedUntil = new Date(now.getTime() + payload.lockHours * 3600 * 1000);
  return {
    // ...
    state: OrderState.PENDING_VOUCHER,
    lockedUntil,
    // ...
  };
}
```

**关键配置**：
- 锁定时长：通过 `inventoryLockHours` 配置项控制，默认为48小时
- 锁定期限：以 `lockedUntil` 字段存储，精确到时间点
- 释放机制：订单取消或超时自动释放库存锁定

### 4.2 凭证超时自动取消机制

**实现方式**：通过队列任务实现定时检查和状态更新

```typescript
// 订单创建后注册超时任务
if (process.env.ENABLE_QUEUE === 'true') {
  enqueueVoucherTimeout(order).catch(() => {});
}
```

**设计意图**：
- 防止库存长期占用
- 保证库存周转效率
- 自动清理未完成订单

### 4.3 订单取消规则

系统严格限制了订单取消的条件，只有特定状态下的订单才允许取消：

```typescript
router.post('/orders/:id/cancel', async (req, res) => {
  // ...
  if (![OrderState.PENDING_VOUCHER, OrderState.REJECTED].includes(order.state)) {
    return res.status(400).json({ code: ErrorCode.ORDER_STATE_NOT_ALLOWED, message: 'cancel not allowed in current state' });
  }
  order.state = OrderState.CANCELLED;
  order.lockedUntil = null; // 释放锁
  await orderRepo.update(order);
  // ...
});
```

**取消规则**：
- 只允许取消状态为 `PENDING_VOUCHER`（待凭证）或 `REJECTED`（凭证驳回）的订单
- 取消后订单状态更新为 `CANCELLED`
- 同时释放库存锁定（设置 `lockedUntil = null`）

### 4.4 订单权限控制

**下单权限控制**：

```typescript
// 审批对象仅限客户：
// - admin/operator 放行
// - customer 需具备 price_access 方可下单
const isStaff = roles.includes(Role.ADMIN) || roles.includes(Role.OPERATOR);
const isCustomerApproved = roles.includes(Role.CUSTOMER) && roles.includes(Role.PRICE_ACCESS);
if (!isStaff && !isCustomerApproved) {
  return res.status(403).json({ code: ErrorCode.FORBIDDEN, message: 'customer approval required to place orders' });
}
```

**权限规则**：
- 管理员和操作员：拥有完整的订单创建和管理权限
- 普通客户：需要额外的 `PRICE_ACCESS` 权限才能下单
- 未授权客户：可以浏览产品，但无法创建订单

### 4.5 订单查询与过滤

系统支持丰富的订单查询功能，包括状态过滤、排序和分页：

```typescript
router.get('/orders', async (req, res) => {
  const state = (req.query?.state as string | undefined) ?? undefined;
  const sortParam = (req.query?.sort as string | undefined) ?? 'createdAt';
  const orderParam = ((req.query?.order as string | undefined) ?? 'desc').toLowerCase();
  const pageParam = req.query?.page as string | undefined;
  const limitParam = req.query?.limit as string | undefined;
  const format = (req.query?.format as string | undefined) ?? 'array';
  const mine = String((req.query?.mine as string | undefined) ?? 'false').toLowerCase() === 'true';
  
  // ... 查询和过滤逻辑
});
```

**查询特性**：
- 状态过滤：通过 `state` 参数筛选特定状态的订单
- 分页功能：支持 `page` 和 `limit` 参数控制返回结果
- 排序控制：支持按 `createdAt`、`updatedAt`、`state`、`address` 字段排序
- 个人订单：通过 `mine=true` 查询当前用户的订单
- 响应格式：支持数组和对象两种返回格式

### 4.6 数据库容错机制

系统设计了优雅的数据库容错机制，在数据库不可用时避免完全崩溃：

```typescript
// 在数据库不可用时优雅降级为空列表，避免管理端出现 500
let orders: Order[] = [];
try {
  orders = await orderRepo.list();
} catch (e: any) {
  try { res.setHeader('x-fallback', 'orders:list'); } catch {}
  return res.status(200).json([]);
}
```

**容错策略**：
- 列表查询：数据库错误时返回空列表而非500错误
- 详情查询：数据库错误时返回503错误并附带跟踪ID
- 降级标记：通过 `x-fallback` 头标记返回的是降级结果

## 5. 凭证审核流程

### 5.1 凭证上传与管理

根据PRD文档，凭证管理是系统的核心业务流程之一：

```typescript
export type VoucherFile = {
  mimeType: string;
  sizeMB: number;
  url?: string;
};
```

**凭证处理功能**：
- 支持多文件上传
- 记录文件类型和大小
- 存储文件URL
- 支持管理员审核（通过/驳回）

### 5.2 审核流程与规则

根据PRD文档，系统实现了完整的凭证审核流程：

1. **提交凭证**：用户或客服上传付款凭证
2. **凭证审核**：管理员审核凭证的真实性和金额匹配度
3. **审核结果**：
   - 通过：订单状态变为 `PAID_CONFIRMED`，进入待发货状态
   - 驳回：订单状态变为 `REJECTED`，需提供驳回原因
4. **通知机制**：审核结果通过订阅消息通知用户

## 6. 订单数据模型设计

### 6.1 核心实体关系

系统设计了完整的订单相关数据模型体系：

- **Order**: 订单主表
- **OrderItem**: 订单项（SKU、数量等）
- **VoucherFile**: 付款凭证文件
- **ShippingInfo**: 发货信息

### 6.2 扩展性考虑

订单模型设计考虑了未来扩展：

- **发货信息**: 支持多种物流选项和追踪方式
- **凭证文件**: 可记录详细的文件元数据
- **审核信息**: 可记录审核原因和处理记录

## 7. 系统安全与异常处理

### 7.1 权限验证

系统实施了严格的权限控制：

- JWT Token认证机制
- 基于角色的访问控制（RBAC）
- 特定操作的权限检查

### 7.2 输入验证

订单创建接口实现了严格的输入验证：

```typescript
if (!Array.isArray(items) || items.length === 0 || typeof address !== 'string') {
  return res.status(400).json({ code: ErrorCode.ORDER_INVALID_PAYLOAD, message: 'invalid order payload' });
}
```

### 7.3 错误码体系

系统定义了标准化的错误码，便于客户端处理和问题排查：

```typescript
export enum ErrorCode {
  ORDER_STATE_NOT_ALLOWED = 'ORDER_STATE_NOT_ALLOWED',
  ORDER_NOT_FOUND = 'ORDER_NOT_FOUND',
  ORDER_INVALID_PAYLOAD = 'ORDER_INVALID_PAYLOAD',
  // ... 其他错误码
}
```

## 8. 代码优化建议

### 8.1 库存锁定机制增强

**当前实现**：
- 仅在订单对象中记录锁定时间，但没有显式锁定库存的代码

**优化建议**：
```typescript
// 建议添加库存锁定函数
async function lockInventory(order: Order): Promise<boolean> {
  for (const item of order.items) {
    const sku = await skuRepo.get(item.sku);
    if (!sku || sku.stock < item.qty) {
      return false; // 库存不足
    }
    // 减少库存或增加锁定数量
    await skuRepo.lockStock(item.sku, item.qty);
  }
  return true;
}

// 在创建订单时调用
if (await lockInventory(order)) {
  await orderRepo.insert(order);
  // ...
} else {
  return res.status(400).json({ code: 'INVENTORY_LOCK_FAILED', message: 'failed to lock inventory' });
}
```

### 8.2 事务支持

**当前实现**：
- 订单操作未使用事务，存在数据一致性风险

**优化建议**：
```typescript
// 使用事务保证数据一致性
try {
  await db.transaction(async (prisma) => {
    // 创建订单
    await prisma.order.create({ data: orderData });
    // 锁定库存
    for (const item of order.items) {
      await prisma.sku.update({
        where: { id: item.sku },
        data: { lockedStock: { increment: item.qty } }
      });
    }
  });
  // 注册超时任务
  // ...
} catch (error) {
  return res.status(500).json({ code: 'TRANSACTION_FAILED', message: 'order creation failed' });
}
```

### 8.3 订单状态流转的显式实现

**当前实现**：
- 缺乏明确的状态转换逻辑，可能导致状态流转不规范

**优化建议**：
```typescript
// 创建订单状态机或转换函数
class OrderStateMachine {
  static canTransition(from: OrderState, to: OrderState): boolean {
    const transitions: Record<OrderState, OrderState[]> = {
      [OrderState.PENDING_VOUCHER]: [OrderState.IN_REVIEW, OrderState.CANCELLED],
      [OrderState.IN_REVIEW]: [OrderState.PAID_CONFIRMED, OrderState.REJECTED],
      [OrderState.PAID_CONFIRMED]: [OrderState.SHIPPED],
      [OrderState.SHIPPED]: [OrderState.COMPLETED],
      [OrderState.REJECTED]: [OrderState.CANCELLED],
      [OrderState.COMPLETED]: [],
      [OrderState.CANCELLED]: []
    };
    return transitions[from]?.includes(to) || false;
  }
  
  static async transitionOrder(order: Order, newState: OrderState, reason?: string): Promise<Order> {
    if (!this.canTransition(order.state, newState)) {
      throw new Error(`Invalid transition from ${order.state} to ${newState}`);
    }
    
    const updated = { ...order, state: newState, updatedAt: new Date() };
    
    // 处理特殊状态转换逻辑
    if (newState === OrderState.CANCELLED) {
      updated.lockedUntil = null;
      // 释放库存...
    }
    
    if (reason) {
      updated.auditReason = reason;
    }
    
    return await orderRepo.update(updated);
  }
}
```

### 8.4 订单号生成

**当前实现**：
- 使用UUID作为订单ID，可读性较差

**优化建议**：
```typescript
// 生成更具可读性的订单号
function generateOrderNo(): string {
  const timestamp = Date.now().toString().slice(-8); // 8位时间戳
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0'); // 4位随机数
  return `ORD${timestamp}${random}`;
}

// 在订单创建时使用
export function createOrder(payload: {...}): Order {
  const id = randomUUID(); // 内部ID
  const orderNo = generateOrderNo(); // 业务订单号
  return {
    id,
    orderNo, // 新增字段
    // ...其他字段
  };
}
```

## 9. 总结

系统实现了一套完整的订单管理流程，涵盖了订单创建、状态流转、权限控制、库存锁定等核心业务功能。通过严格的状态控制和权限管理，确保了订单数据的一致性和安全性。

订单流程设计体现了B2B电商平台的特点，特别是凭证审核机制和库存锁定策略，满足了企业间交易的特殊需求。同时，系统还具备良好的容错能力和扩展性，可以支持未来业务的发展和变化。

通过建议的优化措施，可以进一步增强系统的健壮性、数据一致性和用户体验，使订单管理功能更加完善和高效。