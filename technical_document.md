# 家纺小程序技术文档

## 1. 仓库概览

本仓库是一个完整的家纺电商小程序后端系统，提供产品管理、订单处理、用户认证等核心功能，支持多角色权限管理和微信小程序登录。

**主要功能/亮点：**
- 基于角色的差异化价格显示（专业客户可见划线价）
- 完整的订单生命周期管理（创建、查询、取消）
- 支持微信小程序一键登录和普通账号登录
- 多层级的权限控制系统
- 数据库故障优雅降级机制

**典型应用场景：**
- 家纺产品在线展示与销售
- 面向不同类型客户的差异化定价
- 订单管理与处理流程
- 基于微信生态的用户获取与留存

## 2. 目录结构

本项目采用清晰的前后端分离架构，后端使用 Node.js + TypeScript 构建，前端为微信小程序。后端采用模块化设计，将路由、服务、数据访问层等清晰分离。核心业务逻辑位于 `server/src` 目录，前端小程序代码位于 `miniprogram` 目录。配置文件集中管理，测试用例单独存放，便于维护和扩展。

```plaintext
├── server/                  # 后端服务代码
│   ├── src/                 # 源代码目录
│   │   ├── routes/          # API 路由定义
│   │   ├── models/          # 数据模型定义
│   │   ├── repo/            # 数据访问层
│   │   ├── services/        # 业务逻辑层
│   │   ├── enums/           # 枚举类型定义
│   │   ├── middleware/      # 中间件
│   │   └── index.ts         # 应用入口
│   ├── tests/               # 测试用例
│   ├── prisma_pg/           # 数据库相关配置
│   └── config/              # 应用配置文件
├── miniprogram/             # 微信小程序代码
│   ├── pages/               # 小程序页面
│   ├── utils/               # 工具函数
│   └── app.js               # 小程序入口
└── deploy/                  # 部署相关配置
```

**核心目录说明：**
* **server/src/routes/**: 定义所有 API 路由，包括产品、订单、认证等接口
* **server/src/enums/**: 定义系统中的枚举类型，如角色、订单状态等
* **server/src/models/**: 定义业务数据模型和相关方法
* **miniprogram/pages/**: 包含小程序各个功能页面的实现

## 3. 系统架构与主流程

本系统采用典型的三层架构设计，前端通过 RESTful API 与后端交互，后端负责业务逻辑处理和数据持久化。系统整体遵循职责分离原则，各模块间通过明确的接口进行通信。

### 架构层次

1. **表示层**：微信小程序前端，负责用户界面展示和交互
2. **控制层**：Express 路由和控制器，处理 HTTP 请求和响应
3. **业务层**：核心业务逻辑实现
4. **数据访问层**：通过 Prisma ORM 与数据库交互
5. **数据存储层**：PostgreSQL 数据库

### 主要流程

**1. 用户登录流程**

```mermaid
sequenceDiagram
    participant Client as 微信小程序
    participant Server as 后端API
    participant WX as 微信服务器
    participant DB as 数据库

    Client->>Server: POST /auth/weapp-login (code)
    Server->>WX: 请求 jscode2session
    WX-->>Server: 返回 openid/unionid
    Server->>DB: 查询/创建用户
    DB-->>Server: 返回用户信息
    Server->>Server: 生成 JWT Token
    Server-->>Client: 返回 accessToken
```

**2. 产品查询流程**

```mermaid
sequenceDiagram
    participant Client as 客户端
    participant Server as 后端API
    participant Auth as 认证中间件
    participant Repo as 产品仓库
    participant DB as 数据库

    Client->>Server: GET /products (带Token)
    Server->>Auth: 验证Token
    Auth-->>Server: 返回用户角色
    Server->>Repo: 查询产品列表
    Repo->>DB: 执行数据库查询
    DB-->>Repo: 返回产品数据
    Repo-->>Server: 返回产品对象
    Server->>Server: 根据角色处理价格显示
    Server-->>Client: 返回格式化产品数据
```

**3. 订单创建流程**

```mermaid
sequenceDiagram
    participant Client as 客户端
    participant Server as 后端API
    participant Auth as 认证中间件
    participant Repo as 订单仓库
    participant Queue as 任务队列
    participant DB as 数据库

    Client->>Server: POST /orders (items, address)
    Server->>Auth: 验证Token和权限
    Auth-->>Server: 权限验证通过
    Server->>Server: 验证订单数据
    Server->>Server: 创建订单对象
    Server->>Repo: 保存订单
    Repo->>DB: 插入订单记录
    DB-->>Repo: 确认保存
    Server->>Queue: 注册超时任务
    Server-->>Client: 返回订单ID和状态
```

## 4. 核心功能模块

### 4.1 用户认证与管理

用户认证模块支持多种登录方式，包括微信小程序登录和传统账号密码登录，并实现了基于角色的权限控制。系统采用 JWT 进行身份验证，确保 API 访问安全。

**主要功能点：**
- 微信小程序一键登录（jscode2session）
- 传统账号密码登录
- 用户注册（默认授予操作员角色）
- JWT Token 生成与验证
- 账号状态管理（禁用/启用）
- 开发环境管理员后门（可选）

**权限控制流程：**
1. 用户登录获取 JWT Token
2. 访问受保护 API 时携带 Token
3. 服务器验证 Token 并解析用户角色
4. 根据角色进行权限判断和业务处理

### 4.2 产品管理

产品模块负责产品信息的展示和查询，支持按类别和关键词搜索。系统根据用户角色显示不同价格信息，为专业客户提供特殊价格。

**主要功能点：**
- 产品列表查询（支持搜索和分类过滤）
- 产品详情查询
- 基于角色的差异化价格显示
- 数据库故障时的优雅降级（返回空列表）

**价格显示规则：**
- PROFESSOR_CUSTOMER 角色：显示划线价（compareAtPrice）
- CUSTOMER 角色：显示原价（price）
- ADMIN/OPERATOR 角色：显示原价并标记为已授权

### 4.3 订单管理

订单模块处理订单的创建、查询和取消等操作，实现了完整的订单生命周期管理。系统支持订单状态过滤、排序和分页，便于用户和管理员查看订单信息。

**主要功能点：**
- 订单创建与提交
- 订单列表查询（支持状态过滤、排序、分页）
- 订单详情查询
- 订单取消（仅限特定状态）
- 库存锁定机制
- 凭证超时自动取消（队列任务）

**订单状态流转：**
- PENDING_VOUCHER：等待凭证
- REJECTED：已拒绝
- CANCELLED：已取消
- 其他订单状态通过订单管理接口进行流转

### 4.4 角色与权限管理

系统实现了细粒度的权限控制系统，通过角色组合实现灵活的权限分配。不同角色拥有不同的访问权限和功能权限，确保系统安全性和用户体验。

**主要角色：**
- ADMIN：管理员，拥有最高权限
- OPERATOR：操作员，处理凭证等操作
- CUSTOMER：普通客户
- PROFESSOR_CUSTOMER：专业客户，可查看特殊价格
- REVIEWER：审核员，用于审核操作
- PRICE_ACCESS：价格访问权限，允许客户查看价格

**权限应用场景：**
- 价格显示控制：根据角色决定显示何种价格
- 订单创建限制：客户需要 PRICE_ACCESS 权限才能下单
- 管理功能访问：根据角色控制管理功能的可用性

## 5. 核心 API/类/函数

### 5.1 认证相关 API

#### `POST /auth/login`
**功能**：用户账号密码登录
**参数**：`username` (string) 用户名, `password` (string) 密码
**返回**：`accessToken` (string), `expiresIn` (string)
**特点**：支持开发环境管理员后门，包含登录限流保护

```typescript
router.post('/auth/login', loginLimiter, async (req, res) => {
  // 验证请求数据
  // 检查开发环境管理员后门
  // 查询用户并验证密码
  // 生成 JWT Token 并返回
});
```
<mcsymbol name="登录接口" filename="auth.ts" path="server/src/routes/auth.ts" startline="62" type="function"></mcsymbol>

#### `POST /auth/weapp-login`
**功能**：微信小程序登录
**参数**：`code` (string) 微信登录 code
**返回**：`accessToken` (string), `expiresIn` (string)
**特点**：自动创建/关联微信用户，默认授予 CUSTOMER 角色

```typescript
router.post('/auth/weapp-login', loginLimiter, async (req, res) => {
  // 验证 code 参数
  // 调用微信 API 获取 openid/unionid
  // 查询或创建用户
  // 生成 JWT Token 并返回
});
```
<mcsymbol name="微信登录接口" filename="auth.ts" path="server/src/routes/auth.ts" startline="167" type="function"></mcsymbol>

#### `get /auth/me`
**功能**：获取当前用户信息
**参数**：无（通过 JWT Token 获取）
**返回**：`id` (string), `username` (string), `roles` (string[])
**特点**：解析 JWT Token 获取用户信息，无需查询数据库

```typescript
router.get('/auth/me', (req, res) => {
  // 验证并解析 JWT Token
  // 返回用户基本信息
});
```
<mcsymbol name="获取用户信息接口" filename="auth.ts" path="server/src/routes/auth.ts" startline="120" type="function"></mcsymbol>

### 5.2 产品相关 API

#### `GET /products`
**功能**：获取产品列表
**参数**：`q` (string 可选) 搜索关键词, `category` (string 可选) 分类
**返回**：产品信息数组
**特点**：根据用户角色返回不同价格信息，支持搜索和分类筛选

```typescript
router.get('/products', async (req, res) => {
  // 验证用户身份
  // 解析用户角色
  // 获取查询参数
  // 查询产品数据
  // 根据角色处理价格显示
  // 返回格式化数据
});
```
<mcsymbol name="产品列表接口" filename="products.ts" path="server/src/routes/products.ts" startline="6" type="function"></mcsymbol>

#### `GET /products/:id`
**功能**：获取产品详情
**参数**：`id` (string) 产品 ID
**返回**：产品详细信息
**特点**：根据用户角色返回不同价格信息，包含完整产品属性

```typescript
router.get('/products/:id', async (req, res) => {
  // 验证用户身份
  // 解析用户角色
  // 查询产品详情
  // 根据角色处理价格显示
  // 返回产品信息
});
```
<mcsymbol name="产品详情接口" filename="products.ts" path="server/src/routes/products.ts" startline="70" type="function"></mcsymbol>

### 5.3 订单相关 API

#### `POST /orders`
**功能**：创建新订单
**参数**：`items` (array) 订单项, `address` (string) 地址
**返回**：`id` (string), `state` (string), `lockedUntil` (string)
**特点**：需要价格访问权限，创建成功后注册超时任务

```typescript
router.post('/orders', async (req, res) => {
  // 验证请求数据
  // 验证用户身份和权限
  // 创建订单对象
  // 保存订单到数据库
  // 注册超时任务
  // 返回订单信息
});
```
<mcsymbol name="创建订单接口" filename="orders.ts" path="server/src/routes/orders.ts" startline="77" type="function"></mcsymbol>

#### `GET /orders`
**功能**：获取订单列表
**参数**：
  - `state` (string 可选) 订单状态过滤
  - `sort` (string 可选) 排序字段
  - `order` (string 可选) 排序方向
  - `page` (number 可选) 页码
  - `limit` (number 可选) 每页数量
  - `format` (string 可选) 返回格式
  - `mine` (boolean 可选) 是否仅返回当前用户订单
**返回**：订单信息数组或分页对象
**特点**：支持多种过滤、排序和分页选项

```typescript
router.get('/orders', async (req, res) => {
  // 解析查询参数
  // 查询订单数据
  // 根据参数过滤、排序和分页
  // 返回格式化数据
});
```
<mcsymbol name="订单列表接口" filename="orders.ts" path="server/src/routes/orders.ts" startline="12" type="function"></mcsymbol>

#### `POST /orders/:id/cancel`
**功能**：取消订单
**参数**：`id` (string) 订单 ID
**返回**：`id` (string), `state` (string)
**特点**：仅限特定订单状态可取消，取消后释放库存锁定

```typescript
router.post('/orders/:id/cancel', async (req, res) => {
  // 查询订单
  // 验证订单状态
  // 更新订单状态
  // 释放库存锁定
  // 返回更新后的订单信息
});
```
<mcsymbol name="取消订单接口" filename="orders.ts" path="server/src/routes/orders.ts" startline="147" type="function"></mcsymbol>

### 5.4 核心枚举

#### `Role` 枚举
**功能**：定义系统中的用户角色
**主要成员**：
- `ADMIN`: 管理员
- `OPERATOR`: 操作员
- `CUSTOMER`: 客户
- `PROFESSOR_CUSTOMER`: 专业客户
- `REVIEWER`: 审核员
- `PRICE_ACCESS`: 价格访问权限

```typescript
export enum Role {
  ADMIN = 'admin',
  OPERATOR = 'operator',
  CUSTOMER = 'customer',
  PROFESSOR_CUSTOMER = 'professor_customer',
  REVIEWER = 'reviewer',
  PRICE_ACCESS = 'price_access'
}
```
<mcsymbol name="角色枚举" filename="Role.ts" path="server/src/enums/Role.ts" startline="4" type="class"></mcsymbol>

## 6. 技术栈与依赖

| 类别 | 技术/库 | 用途 | 来源 |
|------|---------|------|------|
| **后端框架** | Node.js + TypeScript | 服务端运行环境和开发语言 | <mcfile name="package.json" path="server/package.json"></mcfile> |
| **Web 框架** | Express | API 服务和路由管理 | <mcfile name="products.ts" path="server/src/routes/products.ts"></mcfile> |
| **数据库** | PostgreSQL + Prisma | 数据存储和 ORM | <mcfile name="schema.prisma" path="server/prisma_pg/schema.prisma"></mcfile> |
| **认证** | JWT (jsonwebtoken) | 用户认证和授权 | <mcfile name="auth.ts" path="server/src/routes/auth.ts"></mcfile> |
| **数据验证** | Joi | 请求数据验证 | <mcfile name="auth.ts" path="server/src/routes/auth.ts"></mcfile> |
| **配置管理** | config | 应用配置管理 | <mcfile name="products.ts" path="server/src/routes/products.ts"></mcfile> |
| **安全** | bcrypt | 密码哈希 | <mcfile name="auth.ts" path="server/src/routes/auth.ts"></mcfile> |
| **限流** | express-rate-limit | API 访问限流 | <mcfile name="auth.ts" path="server/src/routes/auth.ts"></mcfile> |
| **队列** | BullMQ | 任务队列（如订单超时处理） | <mcfile name="orders.ts" path="server/src/routes/orders.ts"></mcfile> |
| **前端** | 微信小程序 | 客户端应用 | <mcfile name="app.js" path="miniprogram/app.js"></mcfile> |

## 7. 关键模块与典型用例

### 7.1 微信小程序登录

**功能说明**：用户通过微信小程序一键登录，系统自动创建或关联用户账号。

**配置与依赖**：
* 微信小程序 appid 和 secret（环境变量或配置文件）
* 启用微信登录功能（配置项：WEAPP_ENABLED）

**使用示例**：

```javascript
// 小程序端代码
wx.login({
  success: res => {
    if (res.code) {
      // 发送 code 到后端换取 openid 和 session_key
      wx.request({
        url: 'https://your-api-server.com/auth/weapp-login',
        method: 'POST',
        data: { code: res.code },
        success: response => {
          // 保存 token
          wx.setStorageSync('token', response.data.accessToken);
        }
      });
    }
  }
});
```

**常见问题与解决方案**：
* **问题**：微信登录失败，返回 errcode
  **解决方案**：检查 appid 和 secret 是否正确，确保网络连接正常

* **问题**：无法获取 unionid
  **解决方案**：确保微信小程序已绑定到开放平台账号

### 7.2 差异化价格显示

**功能说明**：根据用户角色显示不同的产品价格，专业客户可查看特殊价格。

**配置与依赖**：
* 用户角色设置（通过管理接口配置）
* 产品 SKU 价格和划线价设置

**使用示例**：

```javascript
// 获取产品列表（带认证 Token）
wx.request({
  url: 'https://your-api-server.com/products',
  method: 'GET',
  header: {
    'Authorization': `Bearer ${wx.getStorageSync('token')}`
  },
  success: res => {
    // 根据用户角色，返回的价格会自动调整
    const products = res.data;
    console.log(products[0].minPrice); // 根据角色显示不同价格
  }
});
```

**权限要求**：
* 需要有效的 JWT Token
* PROFESSOR_CUSTOMER 角色：查看划线价
* CUSTOMER 角色：查看原价
* ADMIN/OPERATOR 角色：查看原价并标记为已授权

### 7.3 订单创建与管理

**功能说明**：创建新订单并进行后续管理，包括查询和取消操作。

**配置与依赖**：
* 价格访问权限（PRICE_ACCESS 角色）
* 库存锁定时间配置（inventoryLockHours）

**使用示例**：

```javascript
// 创建订单
wx.request({
  url: 'https://your-api-server.com/orders',
  method: 'POST',
  header: {
    'Authorization': `Bearer ${wx.getStorageSync('token')}`
  },
  data: {
    items: [
      { productId: 'prod1', skuId: 'sku1', quantity: 2 }
    ],
    address: '收货地址'
  },
  success: res => {
    const orderId = res.data.id;
    console.log('订单创建成功，ID:', orderId);
  }
});

// 取消订单
wx.request({
  url: `https://your-api-server.com/orders/${orderId}/cancel`,
  method: 'POST',
  header: {
    'Authorization': `Bearer ${wx.getStorageSync('token')}`
  },
  success: res => {
    console.log('订单已取消');
  }
});
```

**注意事项**：
* 订单取消仅在 PENDING_VOUCHER 或 REJECTED 状态下允许
* 订单创建成功后会自动锁定库存一段时间
* 超时未处理的订单会自动取消（通过队列任务实现）

## 8. 配置、部署与开发

### 8.1 环境配置

系统支持通过环境变量或配置文件进行配置，主要配置项包括：

* **JWT 配置**：
  - `JWT_SECRET`: JWT 签名密钥
  - `jwt.expiresIn`: Token 过期时间

* **微信小程序配置**：
  - `WEAPP_APPID`: 小程序 appid
  - `WEAPP_SECRET`: 小程序 secret
  - `WEAPP_ENABLED`: 是否启用微信登录

* **数据库配置**：
  - 数据库连接信息（通过 Prisma 配置）

* **限流配置**：
  - `rateLimit.windowMs`: 限流时间窗口
  - `rateLimit.maxRequests`: 最大请求数

### 8.2 部署方式

系统支持 Docker 部署，提供了完整的 Dockerfile 和 docker-compose 配置。部署步骤如下：

1. 配置环境变量或修改配置文件
2. 构建 Docker 镜像
3. 使用 docker-compose 启动服务

```bash
# 使用 docker-compose 启动
cd /Users/laichangcheng/Trae/家纺小程序
cp .env.example .env
# 编辑 .env 文件，填写必要配置
# 启动服务
docker-compose up -d
```

### 8.3 开发流程

1. **环境准备**：
   ```bash
   cd server
   npm install
   ```

2. **数据库设置**：
   ```bash
   cd prisma_pg
   npx prisma migrate dev
   ```

3. **开发服务器**：
   ```bash
   npm run dev
   ```

4. **运行测试**：
   ```bash
   npm test
   ```

## 9. 监控与维护

### 9.1 日志系统

系统采用标准输出记录关键操作日志，便于与容器化环境集成。主要日志包括：

* API 请求日志
* 错误日志（带 traceId）
* 降级日志（数据库不可用时）

### 9.2 健康检查

系统提供健康检查端点，用于监控服务状态：

* `/health` 端点用于检查服务可用性
* 数据库连接状态检查

### 9.3 常见问题排查

1. **数据库连接失败**
   - 检查数据库连接配置
   - 验证数据库服务是否正常运行
   - 查看错误日志中的具体错误信息

2. **JWT 认证失败**
   - 检查 Token 是否过期
   - 验证 JWT_SECRET 是否一致
   - 确保 Token 格式正确

3. **微信登录失败**
   - 检查微信小程序配置是否正确
   - 验证网络连接是否正常
   - 查看微信 API 返回的错误码

## 10. 总结与亮点回顾

本家纺小程序后端系统具有以下核心优势和亮点：

1. **完善的多角色权限系统**：通过细粒度的角色定义，实现了灵活的权限控制，满足不同用户群体的需求。

2. **差异化价格策略**：支持为专业客户提供特殊价格，实现了精细化的定价管理。

3. **多种登录方式**：同时支持微信小程序一键登录和传统账号登录，兼顾用户体验和系统兼容性。

4. **优雅的故障降级**：在数据库不可用等异常情况下，系统能够自动降级，确保基本功能可用。

5. **完整的订单生命周期管理**：实现了订单创建、查询、取消等功能，并通过队列任务处理超时订单。

6. **安全性考虑**：包含登录限流、密码哈希、JWT 认证等安全措施，保障系统安全。

7. **可维护性设计**：代码结构清晰，采用模块化设计，便于后续维护和扩展。

该系统为家纺电商小程序提供了稳定、安全、功能完善的后端支持，能够满足不同规模业务的需求，同时具备良好的扩展性和可维护性。