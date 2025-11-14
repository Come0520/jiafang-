# 系统架构设计文档：罗莱家纺微信小程序与后台管理系统

文档版本：v1.5  
撰写日期：2025-11-06  
域名与部署参数：详见《运维手册》（不在公开PRD/架构文档披露）

## 1. 架构目标与约束

- 目标：支撑“无在线支付”的下单 → 线下打款 → 凭证上传 → 后台审核 → 发货录入 → 通知与追踪的业务闭环；小程序体验流畅、后台管理高效、安全合规。
 - 约束：部署在阿里云 ECS；对象存储与CDN使用阿里云 OSS + CDN；数据库使用 Supabase（PostgreSQL 托管，推荐）或阿里云 RDS/Neon/Cloud SQL（备选）；生产强制 `sslmode=require`，建议使用 PgBouncer 连接池；缓存与队列使用阿里云 Tair Redis；日志采集使用阿里云 SLS；通过 MCP 流程发布到 ECS。

## 2. 系统组件与职责

- 微信小程序（C端）
  - 技术：原生微信小程序 + TypeScript + Vant Weapp
  - 功能：商品浏览/搜索/分类、SKU选择、购物车、订单创建、凭证上传、地址管理、消息通知、个人中心
  - 交互：调用后端 REST API（/api/v1），直传签名上传至 OSS

- 运营后台（Web）
  - 技术：React 18 + Ant Design Pro（Umi 4 + Ant Design 5 + ProComponents）
  - 功能：SPU/SKU管理、分类与内容、订单与凭证审核、发货录入、报表、权限与操作日志
  - 交互：调用后端 REST API（/admin/v1）

- 服务端（API）
  - 技术：Node.js 18 + Express 5 + Prisma（PostgreSQL/Supabase，仅此）+ Redis 7（Tair）+ BullMQ
  - 模块：Auth、Users、Categories、SPU、SKU、Promotions、Orders、OrderItems、PaymentVouchers、Shipments、Banners、Articles、Files、Reports、Admin、Notifications
  - 责任：业务逻辑、权限校验、对象存储签名、订阅消息触发、日志与审计

- 数据与存储
  - RDS PostgreSQL（生产/预发/开发/CI）：核心业务数据（用户/地址/商品/订单/凭证/发货/日志）
  - Tair Redis：会话缓存、限流、任务队列、热点数据
  - OSS + CDN：商品图片/详情媒体/凭证图片；开启版本与生命周期策略
  - SLS：应用与Nginx日志采集与查询

- 部署与网络
  - ECS：运行 Nginx（反向代理/静态托管）与 Node 服务（PM2/systemd）
  - SLB（可选）：对外暴露 80/443，健康检查与负载均衡
  - 安全组：仅开放 80/443；22 只对固定IP/堡垒机开放；DB与Redis仅内网访问

## 3. 域名与路由规划

- 主域：luolai-sd.xin
- 子域：
  - 旧地址 api.luolai-sd.xin 已废弃（Nginx 层统一返回 404）
  - admin.luolai-sd.xin → Nginx 静态托管 Ant Design Pro 构建产物
  - 静态资源：OSS/CDN 域（如 oss-cn-xxx.aliyuncs.com 或自定义 res.luolai-sd.xin）

## 4. 接口与命名规范（摘要）

- 版本：/api/v1（小程序端）、/admin/v1（后台端）
- URL：复数资源 + kebab-case（/orders、/order-items、/spus、/skus）
- JSON字段：camelCase；数据库字段：snake_case
- 响应：{ success, data, error, traceId, ts }；分页 { items, page, pageSize, total }
- 错误码：UPPER_SNAKE_CASE（VALIDATION_FAILED、STOCK_NOT_ENOUGH、VOUCHER_REJECTED 等）

### 审计与追踪（新增）
- Trace 中间件：为每次请求生成 `traceId`，写入响应头 `x-trace-id`，并注入 `req`/`res.locals` 供业务与审计使用。
- 审计日志：审核操作在 `auditRepo.record` 写入 `{ userId, action, targetType, targetId, payload: { traceId, reason? } }`；异常不影响主流程（try/catch）。
- 管理员认证：`requireAdmin` 支持 JWT 与测试头 `x-admin:true`，并在 `req.user` 注入 `{ id, username, roles }` 用于审计。

## 5. 关键业务时序（文字描述）

1) 下单（无在线支付）
   - 小程序提交订单（SPU/SKU + 数量 + 地址 + 备注）→ 服务端创建订单（状态：PENDING_VOUCHER）→ 返回订单号与应付金额 → 引导用户线下打款。
2) 上传付款凭证
   - 用户选择凭证图片 → 请求后端获取 OSS 直传签名 → 小程序直传图片到 OSS → 提交凭证记录（绑定订单）→ 订单状态：IN_REVIEW。
3) 后台审核
   - 审核员在后台查看凭证与订单金额 → 通过（PAID_CONFIRMED）或驳回（REJECTED，附原因）→ 触发订阅消息通知。
4) 发货录入
   - 运营录入快递公司与运单号 → 订单状态：SHIPPED → 用户收到发货通知，可查询物流。
5) 完成
   - 用户确认收货或后台手动标记完成 → 订单状态：COMPLETED。（自动物流签收标记列为后续迭代）

## 6.1 业务规则（锁库存/超时/取消）

- 锁库存：订单创建（PENDING_VOUCHER）时按SKU数量锁定库存，锁定期默认48小时（可配置）。
- 释放库存：订单取消或锁定期超时自动释放；由队列（BullMQ）定时执行任务。
- 取消：仅允许在 `PENDING_VOUCHER` 与 `REJECTED` 状态取消；其后状态不可取消。
- 通知：订单创建、审核结果、发货、完成、取消均触发订阅消息。

## 6. 数据模型（摘要）

- users、addresses、categories、products_spu、products_sku、stock_logs、promotions、orders、order_items、payment_vouchers、shipments、banners、articles、admin_users、audit_logs
- 状态枚举：订单（PENDING_VOUCHER/IN_REVIEW/REJECTED/PAID_CONFIRMED/SHIPPED/COMPLETED/CANCELLED），凭证（PENDING/APPROVED/REJECTED）

### 状态映射（中文 ↔ 英文枚举）

- 待凭证 → PENDING_VOUCHER
- 凭证审核中 → IN_REVIEW
- 凭证驳回 → REJECTED
- 已核款（待发货） → PAID_CONFIRMED
- 已发货 → SHIPPED
- 已完成 → COMPLETED
- 已取消 → CANCELLED
- 凭证：待审核 → PENDING；通过 → APPROVED；驳回 → REJECTED

## 7. 安全设计

- 认证与权限：JWT（短期）+ 可选刷新；RBAC（角色/资源/操作）
- 传输：全站HTTPS（HSTS）；Nginx 强制 80→443
- 访问控制：安全组、白名单；DB/Redis 内网访问
- 防护：Helmet、CORS、速率限制、XSS/SQL注入防护；上传文件类型/大小限制；内容安全（可选）

### 上传文件限制（统一规范）

- 凭证文件：1–3张；类型：jpg/png/pdf；单张≤5MB；总计≤15MB；直传对象存储（S3/OSS），路径 `vouchers/{orderId}/{timestamp}_{rand}_{filename}`。
- 错误码：VOUCHER_FILE_TYPE_INVALID、VOUCHER_FILE_SIZE_EXCEEDED、VOUCHER_FILE_COUNT_EXCEEDED。

### RBAC 权限矩阵（摘要，新增）

- 角色：`admin`、`reviewer`、`operator`。
- 授权（示例路由）：
  - `admin`：用户管理（`/api/users*`）、发货（`/api/ship/:id`）、审核（`/api/audit/:id`）、凭证预签名（`/api/vouchers/presign`）。
  - `reviewer`：审核（`/api/audit/:id`）允许；发货与用户管理拒绝；可查看订单与凭证。
  - `operator`：凭证预签名与提交（`/api/vouchers/*`）允许；审核与发货拒绝；用户管理拒绝。
- 默认角色：新注册用户默认为普通用户（无后台权限）；后台账号由管理员分配角色。

### 上传提供商配置（新增）

- 配置键：
  - `upload.provider`: `s3` | `oss`
  - `upload.s3.bucket`, `upload.s3.region`, `upload.s3.maxSize`, `upload.s3.allowedTypes`, `upload.keyPrefix='vouchers'`
  - `upload.oss.bucket`, `upload.oss.region`, `upload.oss.maxSize`, `upload.oss.allowedTypes`
- 凭证与环境变量：
  - S3：`AWS_ACCESS_KEY_ID`、`AWS_SECRET_ACCESS_KEY`（或 STS 临时密钥）；建议最小权限访问策略。
  - OSS：`ALI_OSS_ACCESS_KEY_ID`、`ALI_OSS_ACCESS_KEY_SECRET`（或 RAM 角色）；建议最小权限访问策略。
  - 仅在非测试环境启用直传：通过环境开关与白名单域名控制。

## 8. 部署拓扑（ECS）

- 组件：ECS（Nginx/Node）、RDS PostgreSQL、Tair Redis、OSS/CDN、SLS、（可选）SLB
  - 目录：
    - /srv/releases/{version}：版本包
    - /srv/current：线上软链接
    - /var/log/app：应用日志；/var/log/nginx：Nginx日志
  - 发布：PM2 管理进程（pm2 reload/app）；Nginx 静态托管 admin 构建产物

## 9. CI/CD 与 MCP 部署

- CI：GitHub Actions
  - 前端后台：npm ci → build → 产物 dist
  - 后端：npm ci → build → 产物（js + package.json + pm2 配置）
  - 小程序：miniprogram-ci 上传体验版
- 产物发布：
  - 使用 rsync/scp 将 dist 与 server 包上传至 ECS /srv/releases/{version}
  - 切换 /srv/current 软链接，执行 pm2 reload，健康检查通过后清理旧版本
- MCP：
  - 在平台配置目标实例与发布流水线（参数详见《运维手册》）
  - 触发参数：版本号、资产存储路径、环境标识（staging/prod）
  - 部署脚本（示例）：deploy.sh（拉取产物→校验→备份→替换→pm2 reload→回滚钩子）

## 10. 监控与告警

- 日志：应用日志（JSON）与 Nginx 访问/错误日志采集到 SLS；设置索引与仪表盘
- 指标：QPS、错误率、响应时长、队列积压；Prometheus + Grafana（可选）
- 告警：云监控（CPU/内存/磁盘/网络）、SLS 查询告警（错误率/慢请求）

### 10.1 可观测性细则（新增）
- 日志：所有路由返回 `x-trace-id`；审计日志必须包含 `payload.traceId`；登录与管理员操作应返回标准限流头（`RateLimit-*`）。
- 指标：审核通过率、审核驳回率、凭证上传失败率、取消率等业务指标纳入报表。
- 追踪：核心链路（登录/下单/上传/审核/发货）打点并传播 `traceId`；队列任务与HTTP之间上下文可关联。

## 11. 性能与容量规划（初稿）

- 接口目标：平均响应 < 300ms（常规请求）；首屏 < 1s（小程序）
- 容量：ECS 2C/4G 起步（demo），生产建议≥4C/8G；RDS 按数据量与并发评估；Redis 用于热点与限流
- 缓存策略：分类与热门商品、SKU库存短缓存；防止缓存击穿/雪崩（随机过期、双层兜底）

## 12. 风险与对策

- 尺寸/规格不匹配 → 详情页与下单确认加强提示，后台SKU校验与推荐替代
- 凭证真伪与金额差异 → 引入 OCR 作为辅助手段 + 人工复核，保留审核日志
- 库存同步与超卖 → 下单时锁定库存（短期预扣），支付核款后最终扣减；异常订单释放库存
- 灰度与回滚 → 版本化发布、软链接切换、保留最近3个版本一键回滚

## 13. 目录结构建议（代码）

- 小程序：
  - src/pages/{home,products,cart,mine}
  - src/components、src/services、src/store、src/utils
  - project.config.json、tsconfig.json、.eslintrc.js、.prettierrc
- 后台（React/AntD Pro）：
  - src/pages/{Products,Orders,Vouchers,Shipments,Categories,Banners,Reports,Settings}
  - src/services、src/models、src/components、src/utils
  - config/routes.ts、config/proxy.ts、.eslintrc.js、.prettierrc
- 后端（Express/Prisma）：
  - src/routes/{auth,users,categories,spu,sku,promotions,orders,order-items,payment-vouchers,shipments,banners,articles,files,reports,admin,notifications}
  - src/middleware/{auth,rbac,rate-limit,helmet,cors}
  - src/services 与 src/repositories（基于 PrismaClient 的仓库模式）
  - prisma_pg/schema.prisma、prisma_pg/migrations、server/prisma_pg/seed.ts
  - .eslintrc.js、.prettierrc

## 14. 对外依赖与版本建议

- Node.js 18、Express 5、Prisma 5、PostgreSQL 15、Redis 7、React 18、Umi 4、Ant Design 5、Ant Design Pro 最新稳定版、TanStack Query 最新稳定版

—— 完 ——

## 15. 错误码规范（UPPER_SNAKE_CASE）

- VALIDATION_FAILED、UNAUTHORIZED、FORBIDDEN、NOT_FOUND
- ORDER_STATE_NOT_ALLOWED、STOCK_NOT_ENOUGH
- VOUCHER_REJECTED、VOUCHER_FILE_TYPE_NOT_ALLOWED、VOUCHER_FILE_TOO_LARGE、VOUCHER_FILE_COUNT_EXCEEDED
- RATE_LIMITED、INTERNAL_ERROR

## 16. 变更日志

- v1.5：对齐《ApproveChecklist v1.5》，补充 RBAC 权限矩阵与直传提供商配置；统一对象键规范与错误码（`TYPE_INVALID/SIZE_EXCEEDED/COUNT_EXCEEDED`）；注明默认角色策略与非测试环境开关。
- v1.4：新增审计与追踪设计；统一 `traceId` 注入与响应头；审核写审计并包含 `traceId`；补充可观测性细则与限流头规范。
- v1.3：同步数据库栈为 SQLite（dev/CI）与 PostgreSQL（staging/prod），服务端技术栈更新为 Express 5 + Prisma；更新部署拓扑与依赖建议。（已废弃）
- v1.6：统一数据库栈为 PostgreSQL（Supabase 推荐），移除 SQLite；更新 CI、Compose 与入口脚本。
- v1.2：移除敏感部署信息；明确“完成”仅用户确认或后台标记；新增锁库存/超时/取消规则；统一状态映射与上传文件限制；补充错误码规范。
- v1.0：初版架构文档。

## 附录：RBAC 权限可视化（流程图）

说明：以下为基于当前授权规则的文本版流程图，便于对齐后台与接口的权限控制。可在后续加入 Mermaid 渲染或图形版。

```mermaid
flowchart LR
  A[用户登录] --> B{角色}
  B -->|admin| C[审核接口 /api/audit/:id]
  B -->|admin| D[发货接口 /api/ship/:id]
  B -->|admin| E[预签名 /api/vouchers/presign]
  B -->|reviewer| C
  B -->|operator| E
  B -->|operator| F[审核/发货接口]
  C --> C1[允许]
  D --> D1[允许]
  E --> E1[允许]
  F --> F1[拒绝 403]
```

矩阵速览：
- 审核：`reviewer/admin` 允许；`operator` 禁止。
- 发货：仅 `admin` 允许；其余禁止。
- 预签名：`operator/admin` 允许；其余禁止。
