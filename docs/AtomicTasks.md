# 原子化任务清单（v1.5）

说明：依据《PRD v1.5》《架构 v1.5》《ApproveChecklist v1.5》《TestPlan v1.5》，将实现范围拆解为可执行的原子任务。每项包含标题、简述与主要依赖，便于排期与并行协作。

## 新增（v1.5）更新要点
- 审计与追踪：全链路 `traceId` 注入与响应头、审计日志必填字段（含 `traceId`、actor、action、target、result、reason、timestamp）。
- 速率限制：登录与敏感操作的分级限流与响应头（`x-rate-limit-*`）。
- CI 质量门槛：全局分支覆盖率 ≥70%（阻断），关键模块补充负路径用例。
- 验收映射：将上述要求映射到 E2E/集成测试与文档证据，进入审批环节的签署材料。
 - 直传与RBAC：支持对象存储直传（S3/OSS）与对象键规范；更新 RBAC 权限矩阵（`reviewer/admin` 审核，`operator/admin` 预签名），统一凭证上传错误码。

## 小程序（微信C端）

- AT-MP-01 登录授权与会话管理 — 通过`code`登录换取JWT；全局会话与过期处理。依赖：BE-AUTH-01。
- AT-MP-02 请求封装与拦截器 — 封装`wx.request`、统一错误与重试、注入`traceId`。依赖：BE-COMMON-01。
- AT-MP-03 首页（Banner/公告/分类入口/推荐位） — 静态结构与动态数据渲染。依赖：BE-CMS-01。
- AT-MP-04 所有产品列表与筛选/排序 — 左侧分类、关键词搜索、分页/滚动加载。依赖：BE-PROD-01。
- AT-MP-05 商品详情与SKU选择 — 轮播、属性选择、库存显示、护理说明。依赖：BE-PROD-02。
- AT-MP-06 购物车 — 加入/增减/移除/勾选结算、总价计算。依赖：BE-CART-01。
- AT-MP-07 下单创建（无在线支付） — 选择地址与备注，生成`PENDING_VOUCHER`订单。依赖：BE-ORDER-01、BE-ADDR-01。
- AT-MP-08 地址管理 — 列表/新增/编辑/删除/默认地址设置。依赖：BE-ADDR-01。
- AT-MP-09 订单列表与详情 — 状态分组、物流信息、留言展示。依赖：BE-ORDER-02。
- AT-MP-10 付款凭证上传（OSS直传） — 多图1–3张、类型与大小校验、失败重试。依赖：BE-FILE-01、BE-VOUCHER-01。
- AT-MP-10 付款凭证上传（对象存储直传 S3/OSS） — 多图1–3张、类型与大小校验、失败重试。依赖：BE-FILE-01、BE-VOUCHER-01。
- AT-MP-11 订阅消息引导与消息中心 — 关键节点订阅弹窗、消息列表与未读标识。依赖：BE-NOTIFY-01。
- AT-MP-12 “我的”中心与收藏占位 — 资料展示、功能入口汇总。依赖：BE-AUTH-01。
- AT-MP-13 空态与异常页 — 未登录空态、列表空态与错误提示统一。
- AT-MP-14 性能优化 — 首屏1s、交互<200ms、骨架屏与资源按需加载。
- AT-MP-15 全局追踪显示与错误页关联 — 在错误页/反馈弹窗展示或复制 `x-trace-id`（便于客服定位）。依赖：BE-COMMON-01。
- AT-MP-16 限流提示与退避 — 登录/上传等操作在命中限流时展示退避策略与剩余配额。依赖：BE-RATE-01。

## 运营后台（Web，React/AntD Pro）

- AT-ADM-01 管理员登录与RBAC — 登录页、菜单权限、路由守卫。依赖：BE-AUTH-02。
- AT-ADM-02 分类管理 — 层级分类增删改查、排序与图标。依赖：BE-CAT-01。
- AT-ADM-03 SPU管理 — 基础信息、详情富文本、推荐位与季节标签。依赖：BE-SPU-01。
- AT-ADM-04 SKU管理 — 规格/材质/厚度等属性、价格与库存。依赖：BE-SKU-01。
- AT-ADM-05 Banner与公告管理 — 图片上传、排序、状态。依赖：BE-CMS-01。
- AT-ADM-06 订单列表与详情 — 状态筛选、搜索、导出CSV。依赖：BE-ORDER-02。
- AT-ADM-07 凭证审核 — 通过/驳回（必填原因）、复核可选、审计日志。依赖：BE-VOUCHER-02、BE-AUDIT-01。
- AT-ADM-08 发货录入 — 快递公司与运单号、备注、状态流转。依赖：BE-SHIP-01。
- AT-ADM-09 报表概览 — 订单量、通过率、驳回TOP、发货时效。依赖：BE-REPORT-01。
- AT-ADM-10 操作日志页面 — 审计日志查询与过滤。依赖：BE-AUDIT-01。
- AT-ADM-11 Trace/Audit 关联视图 — 在订单详情页提供审计动作与 `traceId` 快速跳转。依赖：BE-AUDIT-01、BE-COMMON-01。

## 服务端（NestJS）

- BE-COMMON-01 全局基础设施 — 验证管道、异常过滤器、统一响应与错误码、`traceId`注入。
- BE-AUTH-01 小程序登录 — `weapp-login`实现（code→openid/unionid→JWT）。依赖：外部微信接口。
- BE-AUTH-02 后台登录 — 管理员认证与会话、密码哈希与策略。
- BE-ENT-01 实体与迁移 — users/addresses/categories/products_spu/products_sku/promotions/orders/order_items/payment_vouchers/shipments/admin_users/audit_logs。
- BE-CAT-01 分类接口 — 列表与层级管理。
- BE-SPU-01 SPU接口 — CRUD、详情HTML管理。
- BE-SKU-01 SKU接口 — CRUD、库存与价格。
- BE-PROD-01 商品列表检索 — 分类/关键词/筛选与排序。
- BE-PROD-02 商品详情与SKU接口 — 详情与SKU组合返回。
- BE-CART-01 购物车接口 — 增删改查与合计。
- BE-ADDR-01 地址接口 — 用户地址CRUD与默认标记。
- BE-ORDER-01 下单创建与锁库存 — 创建`PENDING_VOUCHER`订单，锁定库存48小时，排队超时释放任务。依赖：BE-QUEUE-01。
- BE-ORDER-02 订单查询与状态流转 — 列表分页、详情、取消（仅`PENDING_VOUCHER`/`REJECTED`）。
- BE-FILE-01 对象存储直传签名（S3/OSS） — 生成凭证上传预签名、类型/大小校验与 RBAC 限制（仅 `operator/admin`）。
- BE-VOUCHER-01 凭证提交 — 记录文件列表与备注，订单转`IN_REVIEW`。
- BE-VOUCHER-02 凭证审核 — 通过→`PAID_CONFIRMED`；驳回→`REJECTED`，写审计与通知。
- BE-SHIP-01 发货录入 — 快递公司/运单号持久化，订单转`SHIPPED`，通知触发。
- BE-NOTIFY-01 订阅消息发送器 — 下单/审核/发货/完成/取消模板消息抽象（可先留桩）。
- BE-AUDIT-01 操作日志 — 审核/发货/库存变更记录。
- BE-QUEUE-01 队列与定时 — BullMQ队列、锁库存超时释放（48h）调度。
- BE-SEC-01 安全配置 — Helmet/CORS/速率限制/XSS/SQL注入防护。
- BE-DOC-01 Swagger文档 — OpenAPI生成与分组。
- BE-RATE-01 速率限制与响应头 — 针对登录/审核/查询等路径设置配额与窗口，返回 `x-rate-limit-limit`、`x-rate-limit-remaining`、`x-rate-limit-reset`。依赖：BE-SEC-01。
- BE-OBS-01 可观测性指标 — 记录审核通过/驳回计数、取消计数、队列滞留时间，暴露 `/metrics`（可选）。依赖：BE-AUDIT-01、BE-QUEUE-01。

## DevOps / CI/CD / 部署

- DO-CI-01 GitHub Actions — `lint/test/build` 三段流水线与报告。
- DO-MP-01 miniprogram-ci — 体验版自动上传配置。
- DO-SRV-01 PM2进程管理 — `ecosystem.config.js`与`pm2 reload`脚本。
- DO-NGX-01 Nginx反代与静态托管 — `api/admin`路由与HTTPS强制跳转。
- DO-DEP-01 部署脚本 — `deploy.sh`（拉取→校验→备份→替换→reload）。
- DO-ENV-01 环境变量管理 — dev/staging/prod 分环境配置。
- DO-CI-02 覆盖率门槛 — CI 阶段设置全局分支覆盖率 ≥70% 为阻断阈值，并输出覆盖报告归档。
 - DO-DB-01 Supabase 项目与密钥管理 — 创建 Supabase 项目、生成连接串并配置 GitHub Secrets `SUPABASE_DATABASE_URL`（生产 `sslmode=require`）。依赖：DO-ENV-01。
 - DO-DB-02 CI 迁移作业（Supabase） — 新增 `pg-migrate-supabase`，在 `main` 分支自动执行 Prisma `migrate deploy` 与 `migrate status`，失败阻断。依赖：DO-DB-01、DO-CI-01。
 - DO-DEP-02 Supabase 部署模式 — 提供 `docker-compose.supabase.yml`，以 `SUPABASE_DATABASE_URL` 注入服务；验证健康检查与日志。依赖：DO-ENV-01。
 - DO-SEC-02 数据库连接池与 SSL — 评估/启用 PgBouncer，生产强制 `sslmode=require`；记录峰值连接占用与告警阈值。依赖：DO-DB-01。
 - DO-RBK-01 迁移回滚演练 — 按《PG-Migration-Runbook.md》执行一次演练并记录证据（迁移前后状态与业务可用性）。依赖：DO-DB-02。

## 安全与合规

- SEC-UP-01 上传限制统一 — 1–3张、jpg/png/pdf、单张≤5MB、总计≤15MB，统一错误码。
- SEC-RBAC-01 权限与审计 — 后台RBAC与操作日志落地。
- SEC-HTTPS-01 全站HTTPS与HSTS — 强制80→443与证书更新策略。

## 依赖关系与里程碑建议

- M1：BE-ENT-01、BE-CAT-01、BE-SPU-01、BE-SKU-01、AT-MP-03/04/05、AT-ADM-02/03/04。
- M2：BE-CART-01、BE-ADDR-01、BE-ORDER-01/02、AT-MP-06/07/08/09。
- M3：BE-FILE-01、BE-VOUCHER-01/02、BE-NOTIFY-01、AT-MP-10/11、AT-ADM-07。
- M4：BE-SHIP-01、AT-ADM-08、AT-MP-09（物流信息）、DO-CI-01/DO-DEP-01/DO-SRV-01、DO-CI-02。

---

维护说明：任务完成后在评审会更新此清单的状态与备注；若范围变更，需同步《PRD/架构/ApproveChecklist/TestPlan》并更新依赖链；质量门槛（追踪/审计/限流/覆盖）需在交付前完成自检并提供证据。