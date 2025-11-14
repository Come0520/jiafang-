# 测试计划与用例（v1.5）

说明：覆盖单元、集成与端到端（E2E），并包含非功能性测试与退出准则。用例以Given-When-Then方式编写，确保与《PRD/架构 v1.2》一致。

## 测试范围与环境

- 范围：小程序C端、运营后台Web、服务端API、对象存储直传（S3/OSS）、队列任务、通知触达。
- 环境：dev/staging/prod 三套；数据隔离；开启`traceId`。
- 数据库策略（统一 Postgres）：
  - 所有环境：`PostgreSQL + Prisma + Redis(BullMQ)`（Supabase 推荐）。
  - 本地验证前置：
    - `docker compose up -d` 启动 `postgres:15` 与 `redis:7`。
    - 配置 `server/.env`：
      - `JWT_SECRET="local-dev-secret"`
      - `REDIS_URL="redis://localhost:6379"`
      - 使用连接串：`DATABASE_URL="postgresql://postgres:apppass@localhost:5432/jiafang?schema=public"`
      - 或使用 Supabase：`SUPABASE_DATABASE_URL`（并映射到 `DATABASE_URL`）。
    - 生成与迁移：`npm run prisma:pg:generate` → `npm run prisma:pg:migrate:dev` → `npx prisma db seed --schema prisma_pg/schema.prisma`。
    - 启动服务并健康检查：`npm run dev` → 访问 `http://localhost:3000/health`。
- 指标：接口平均响应<300ms；小程序首屏<1s；关键交互<200ms。

## 单元测试（服务端）

- UT-ENT-01 实体映射 — 字段/关系与迁移一致性。
- UT-ORDER-01 锁库存 — 创建订单锁定库存48h；重复创建与并发扣减保护。
- UT-ORDER-02 超时释放 — BullMQ定时任务在48h后释放库存与更新状态。
- UT-ORDER-03 取消状态校验 — 仅`PENDING_VOUCHER`/`REJECTED`允许取消，其他状态拒绝并返回`ORDER_STATE_NOT_ALLOWED`。
- UT-VOUCHER-01 文件约束校验 — 类型/大小/数量校验与错误码：`VOUCHER_FILE_TYPE_INVALID`、`VOUCHER_FILE_SIZE_EXCEEDED`、`VOUCHER_FILE_COUNT_EXCEEDED`。
- UT-VOUCHER-02 审核流 — approve→`PAID_CONFIRMED`，reject→`REJECTED`，写审计与触发通知。
  - 审计字段校验：`userId/action/targetType/targetId/payload.traceId` 必须存在；驳回包含 `payload.reason`。
  - 测试映射：`audit_order_reviews.test.ts`、`audit_user_actions.test.ts`。
- UT-NOTIFY-01 模板消息调度 — 下单/审核/发货/完成/取消事件触发器（可桩）。

## 集成测试（API）

- IT-AUTH-01 微信登录 — `weapp-login`返回`token`与用户信息，异常code处理。
- IT-CAT-01 分类列表 — 返回层级与排序正确。
- IT-PROD-01 商品检索 — 关键词/筛选/排序与分页正确。
- IT-ADDR-01 地址CRUD — 新增/编辑/删除/默认标记生效。
- IT-CART-01 购物车CRUD — 增删改查与合计计算准确。
- IT-ORDER-01 下单创建 — 创建`PENDING_VOUCHER`订单、锁库存成功。
  - 负路径补充：请求体缺失、`items=[]`、`address` 非字符串 → `400 VALIDATION_FAILED`。
  - 测试映射：`orders_create_validation.test.ts`。
- IT-ORDER-02 订单取消 — 在允许状态取消成功并释放库存；禁止状态返回错误码。
- IT-AUTHZ-01 审核与发货授权矩阵 — 仅 `reviewer/admin` 可调用 `/api/audit/:id`；`operator` 禁止；发货 `/api/ship/:id` 仅 `admin` 允许。
  - 测试映射：`audit_reviewer_role.test.ts`。
- IT-VOUCHER-01 直传签名 — 获取签名成功，非法类型/过大返回错误码；仅 `operator/admin` 角色允许获取签名，未授权返回 `403 FORBIDDEN`。
  - 测试映射：`vouchers_presign.test.ts`。
- IT-VOUCHER-02 凭证提交与审核 — 提交后`IN_REVIEW`；审核通过/驳回流转与消息触发。
  - 审计落库：审核接口写入 `audit_approve/audit_reject`；响应与主流程不受审计异常影响。
- IT-SHIP-01 发货录入 — 录入后转`SHIPPED`并可查询物流信息。
  - 负路径补充：缺失或类型错误的 `carrier/trackingNo` → `400 VALIDATION_FAILED`。
  - 测试映射：`ship_invalid_payload.test.ts`。
- IT-REPORT-01 报表概览 — 指标存在且计算逻辑正确（可初版粗粒度）。

## 端到端（E2E）

- E2E-MP-01 浏览与加购 — 首页→列表→详情→加购→购物车展示正确。
- E2E-MP-02 下单与凭证 — 地址选择→下单→上传1–3张凭证→状态转`审核中`。
- E2E-MP-03 审核通过与发货 — 后台审核通过→用户收到通知→后台录入发货→用户查看物流。
- E2E-MP-04 审核驳回与重传 — 后台驳回（含原因）→用户端展示→重新上传→再次审核通过。
- E2E-ADM-01 后台登录与权限 — 仅授权角色可访问审核与发货页面；操作留审计。仅 `reviewer/admin` 可审核；`operator` 不可访问审核页；发货仅 `admin`。
- E2E-ADM-02 订单筛选与导出 — 按状态筛选与导出CSV成功。

## 非功能性测试

- NF-PERF-01 性能 — 首页首屏<1s、接口平均<300ms；压力下降级策略验证（缓存与限流）。
- NF-SEC-01 安全 — XSS/SQL注入/速率限制；上传白名单与大小限制；越权访问阻止。
- NF-REL-01 稳定性 — 队列故障恢复、任务重试策略与幂等性。

## Given-When-Then 样例（精选）

- Given 用户勾选SKU并结算，When 创建订单成功，Then 订单状态为`PENDING_VOUCHER`且库存锁定48小时。
- Given 待凭证订单，When 上传3张`jpg`各4MB，Then 创建凭证记录并转`IN_REVIEW`。
- Given 审核中订单，When 审核通过，Then 状态转`PAID_CONFIRMED`并触发通知。
- Given 审核中订单，When 驳回并填写原因，Then 状态转`REJECTED`，用户可重新上传。
- Given 已核款订单，When 录入快递与运单号，Then 状态转`SHIPPED`并可查询物流信息。
- Given 已发货订单，When 用户确认收货，Then 状态转`COMPLETED`（或后台手动标记）。
- Given 待凭证订单，When 用户取消，Then 状态转`CANCELLED`并释放库存与通知。

## 覆盖率与准入/退出

 - 覆盖率目标：后端单元测试≥80%，关键API集成测试≥70%；CI 全局分支覆盖率≥70%（门槛，不低于该值）。
   - 当前（server/src）：行 91.66%、函数 94.64%、语句 96.15%、分支 94.61%。
   - 关键路由覆盖提升：`users.ts` 分支 94.91%，`orders.ts` 97.14%，`ship.ts` 95.65%。
- 准入标准：关键路径E2E通过、非功能性性能指标达标、主要风险用例通过。
- 退出标准：所有验收场景通过、无高危缺陷、回归完成。

## 执行与报告

- 工具：Jest/Supertest（后端）、Playwright/Cypress（后台Web）；小程序端真机冒烟。
- CI：在`GitHub Actions`中生成测试报告与覆盖率，构建失败即阻断发布。
  - 列表分页与排序测试映射：
    - 用户列表 `format=object` 与分页头：`users_format_object.test.ts`、`users_total_header.test.ts`。
    - 用户角色过滤与排序：`users_role_sort.test.ts`、`users_pagination_search.test.ts`、`users_time_range.test.ts`。
    - 订单列表 `format=object` 与 `address` 排序：`orders_list_format_object_sort.test.ts`。
  - 直传与RBAC测试映射：
    - 凭证预签名：`vouchers_presign.test.ts`
    - 审核权限矩阵：`audit_reviewer_role.test.ts`
  - 限流头与追踪：
    - 登录与管理员创建用户：`rate_limit_headers.test.ts`。
    - 管理员更新角色：`rate_limit_headers_update_roles.test.ts`。
  - 管理员用户创建与权限：
    - 创建重复用户名返回冲突：`admin_create_user_duplicate.test.ts`。
    - 更新不存在用户返回 404：`admin_update_roles_user_not_found.test.ts`。
- 缺陷管理：缺陷分级与修复SLA；每日测试小结与周报。

### CI 指引（Postgres/Supabase）
 - 启用服务：在 CI 使用服务或 Compose 启动 `postgres:15` 与 `redis:7`，或注入 `SUPABASE_DATABASE_URL`（映射到 `DATABASE_URL`）。
 - 注入机密：`JWT_SECRET` 通过 Secrets；`DATABASE_URL` 指向 Postgres（推荐使用 `SUPABASE_DATABASE_URL`）。
 - 生成与迁移：`npm run prisma:pg:generate` → `npm run prisma:pg:migrate:deploy`。
 - 种子：`npx prisma db seed --schema prisma_pg/schema.prisma`（或沿用 `package.json#prisma.seed`，当前为 `ts-node server/prisma_pg/seed.ts`）。
 - 测试：`npm run test:ci`；默认 `ENABLE_QUEUE=false`（如需验证队列，再启用并添加相应用例）。
 - 追踪与审计：确保响应头含 `x-trace-id`；审计写入包含 `payload.traceId`；限流头（登录/管理员操作）应存在。
 - 示例 YAML（片段，供参考）：
   - 使用 `defaults.run.working-directory: server`
   - 步骤：`npm ci` → `npm run prisma:pg:generate` → `npm run prisma:pg:migrate:deploy` → `npx prisma db seed --schema prisma_pg/schema.prisma` → `npm run lint` → `npm run test:ci` → `npm run build`

注：当前仓库的 `.github/workflows/ci.yml` 已统一为 Postgres/Supabase 环境，测试与构建均使用 `prisma_pg` 脚本链。请在管道中注入 `SUPABASE_DATABASE_URL`（映射到 `DATABASE_URL`），并准备 Postgres/Redis 服务后执行。

---

维护说明：需求或架构更新需同步调整用例；新增模块需补充相应单元与集成测试条目；当数据库栈或队列策略调整时，需同步更新本节的环境前置与 CI 切换指引。