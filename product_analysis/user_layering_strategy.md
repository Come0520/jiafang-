# 用户权益体系设计

## 1. 现有系统分析

通过对现有代码的分析，当前系统已经具备以下基础：

- 基于角色的权限系统（CUSTOMER、PROFESSOR_CUSTOMER 等）
- 微信小程序一键登录功能
- 基础的用户角色管理

然而，当前系统缺乏：
- 明确的权益激励机制
- 用户行为数据收集和分析
- 个性化推荐功能
- 用户忠诚度激励方案

## 2. 用户权益体系设计

### 2.1 用户角色与权限设计

保留现有的角色体系，但优化权益分配：

| 角色类型 | 权限范围 | 说明 |
|---------|---------|------|
| 访客用户 | 产品浏览 | 未登录用户，只能浏览基础产品信息 |
| 注册用户 | 基础权限 | CUSTOMER角色，需审批才能下单 |
| 认证用户 | 完整权限 | CUSTOMER + PRICE_ACCESS角色，已审批用户，可正常下单 |
| 专业客户 | 特殊权限 | PROFESSOR_CUSTOMER角色，享受特殊价格和专属服务 |
| 管理员 | 管理权限 | ADMIN/OPERATOR角色，系统管理功能 |

### 2.2 用户积分体系

移除等级划分，采用扁平化积分体系，所有认证用户均可参与积分活动：

#### 积分获取途径
- 注册成功：+50 积分
- 首次登录：+20 积分
- 完善个人资料：+30 积分
- 购买商品：消费金额 × 1.2 积分
- 评价订单：+10 积分/单
- 分享商品：+5 积分/次（每日上限20分）
- 连续登录：+2 积分/天（连续7天额外+10分）

#### 积分消耗途径
- 兑换优惠券：100积分 = 5元优惠券
- 兑换赠品：根据赠品价值设定积分
- 积分抵扣：积分 × 0.05 = 可抵扣金额（单笔订单上限20%）

### 2.3 用户权益表

根据用户角色和消费行为提供差异化权益：

| 权益项目 | 注册用户 | 认证用户 | 专业客户 |
|---------|---------|---------|----------|
| 产品浏览 | ✓ | ✓ | ✓ |
| 查看价格 | ✗ | ✓ | ✓ |
| 下单购买 | ✗ | ✓ | ✓ |
| 特殊价格 | ✗ | ✗ | ✓ |
| 专属客服 | ✗ | ✓ | ✓ |
| 生日礼遇 | ✗ | ✓ | ✓ |
| 新品优先购 | ✗ | ✗ | ✓ |
| 定制服务 | ✗ | ✗ | ✓ |
| 积分活动参与 | ✓ | ✓ | ✓ |

## 3. 技术实现方案

### 3.1 数据模型设计

#### UserProfile 扩展表
```typescript
interface UserProfile {
  userId: string;          // 关联用户ID
  points: number;          // 当前积分
  totalSpent: number;      // 累计消费金额
  orderCount: number;      // 订单数量
  lastLoginAt: Date;       // 最后登录时间
  continuousDays: number;  // 连续登录天数
  createdAt: Date;         // 创建时间
  updatedAt: Date;         // 更新时间
  preferences?: Record<string, any>; // 用户偏好设置
}
```

#### UserPointsLog 记录表
```typescript
interface UserPointsLog {
  id: string;
  userId: string;
  changeType: 'EARN' | 'SPEND';
  pointsChange: number;     // 积分变动值
  balanceAfter: number;     // 变动后余额
  source: string;           // 来源：REGISTRATION, LOGIN, PURCHASE, REVIEW, SHARE等
  referenceId?: string;     // 相关ID（如订单ID）
  createdAt: Date;
}
```

### 3.2 API 设计

#### 用户积分和等级相关API

| API路径 | 方法 | 描述 | 参数 | 返回 |
|---------|------|------|------|------|
| /api/v1/user/profile | GET | 获取用户等级和积分信息 | 无 | `{level, points, nextLevelPoints,权益列表}` |
| /api/v1/user/points/log | GET | 获取积分变动记录 | page, pageSize | `{total, list:[{时间, 类型, 积分, 来源}]}` |
| /api/v1/user/upgrade | POST | 手动申请升级 | 无 | `{success, message, 当前等级, 所需条件}` |
| /api/v1/user/benefits | GET | 获取当前等级权益列表 | 无 | `[{benefitId, name, description, isAvailable}]` |

#### 管理员用户等级管理API

| API路径 | 方法 | 描述 | 参数 | 返回 |
|---------|------|------|------|------|
| /admin/v1/users/:id/profile | GET | 获取用户详细资料 | userId | 用户完整资料 |
| /admin/v1/users/:id/level | PUT | 调整用户等级 | userId, level | 更新结果 |
| /admin/v1/users/:id/points | PUT | 调整用户积分 | userId, points, reason | 更新结果 |
| /admin/v1/user-upgrades | GET | 获取升级申请列表 | status, page, pageSize | 申请列表 |
| /admin/v1/user-upgrades/:id | PUT | 审批升级申请 | id, approved, comment | 审批结果 |

### 3.3 核心业务逻辑

#### 积分计算服务
```typescript
class PointsService {
  // 计算订单获得积分
  async calculateOrderPoints(orderAmount: number, userRoles: string[]): Promise<number> {
    const basePoints = Math.floor(orderAmount * 1.2);
    // 根据用户角色可能调整积分倍率
    const roleMultiplier = this.getRoleMultiplier(userRoles);
    return Math.floor(basePoints * roleMultiplier);
  }
  
  // 根据用户角色获取积分倍率
  private getRoleMultiplier(roles: string[]): number {
    // 专业客户可以获得额外积分
    if (roles.includes('PROFESSOR_CUSTOMER')) {
      return 1.2;
    }
    return 1.0;
  }
  
  // 添加用户积分
  async addPoints(userId: string, points: number, source: string, referenceId?: string): Promise<boolean> {
    try {
      // 更新用户积分
      await this.userProfileRepo.addPoints(userId, points);
      // 记录积分变动日志
      await this.pointsLogRepo.create({
        userId,
        changeType: 'EARN',
        pointsChange: points,
        source,
        referenceId
      });
      return true;
    } catch (error) {
      console.error('添加积分失败:', error);
      return false;
    }
  }
  
  // 消费用户积分
  async spendPoints(userId: string, points: number, source: string, referenceId?: string): Promise<boolean> {
    try {
      const profile = await this.userProfileRepo.findByUserId(userId);
      if (!profile || profile.points < points) {
        return false; // 积分不足
      }
      
      // 扣除用户积分
      await this.userProfileRepo.addPoints(userId, -points);
      // 记录积分变动日志
      await this.pointsLogRepo.create({
        userId,
        changeType: 'SPEND',
        pointsChange: -points,
        source,
        referenceId
      });
      return true;
    } catch (error) {
      console.error('消费积分失败:', error);
      return false;
    }
  }
}
```

## 4. 积分规则配置

建议将积分规则配置化，便于后台管理和调整：

```javascript
// 积分规则配置示例
const pointsRules = {
  earnRules: {
    REGISTRATION: 50,
    FIRST_LOGIN: 20,
    PROFILE_COMPLETION: 30,
    ORDER_PURCHASE: { multiplier: 1.2 },
    ORDER_REVIEW: 10,
    PRODUCT_SHARE: { amount: 5, dailyLimit: 20 },
    CONTINUOUS_LOGIN: { base: 2, bonusDays: 7, bonusAmount: 10 }
  },
  spendRules: {
    COUPON_EXCHANGE: { points: 100, value: 5 },
    ORDER_DISCOUNT: { maxPercent: 0.2, rate: 0.05 }
  },
  roleMultipliers: {
    PROFESSOR_CUSTOMER: 1.2,
    CUSTOMER: 1.0
  }
};
```

## 5. 用户引导和留存路径

### 5.1 新用户引导流程

1. **注册登录** → 获得 50+20 积分
2. **完善资料** → 获得 30 积分
3. **浏览产品** → 引导了解产品分类
4. **首次购买** → 引导完成首单（可提供新人优惠）
5. **评价晒单** → 获得 10 积分

### 5.2 积分和权益展示

为用户提供清晰的积分和权益展示：
- 当前积分余额
- 积分获取和使用记录
- 可参与的积分活动
- 可兑换的权益和优惠券

## 6. 实施计划

1. **阶段一：基础架构**
   - 创建用户积分和等级相关数据模型
   - 实现积分计算和等级判定逻辑
   - 开发基础API接口

2. **阶段二：业务集成**
   - 集成到注册、登录、订单等核心流程
   - 实现积分变动记录和查询
   - 开发用户等级展示组件

3. **阶段三：管理功能**
   - 开发管理员用户等级管理界面
   - 实现积分和等级调整功能
   - 开发升级申请审批流程

4. **阶段四：优化体验**
   - 添加等级晋升通知
   - 开发积分商城功能
   - 实现个性化权益推荐

## 7. 数据安全和隐私

- 积分和等级信息敏感，需确保数据加密存储
- 用户行为数据收集需符合隐私政策
- 管理员操作需记录审计日志
- 防止积分作弊和恶意刷分

---

本设计方案提供了完整的用户分层体系和权益体系框架，可根据实际业务需求进行调整和扩展。实施后将有效提升用户粘性、促进用户活跃度和消费转化。