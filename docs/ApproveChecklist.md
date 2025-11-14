# 审批清单与质量门控（v1.5）

适用范围：`PRD.md v1.2`、`Architecture.md v1.2`、`AtomicTasks.md v1.4`、`E2E-Scenarios.md v1.4`、`TestPlan.md v1.2`、`Observability-Checklist.md`

目的：在进入 Automate（自动化编码与测试）阶段前，进行人类审查与签署，确保范围清晰、边界一致、测试可执行、风险可控。

---

## 一、审批总览
- 项目名称：罗莱家纺微信小程序与后台管理系统
- 文档版本：PRD v1.2、Architecture v1.2、AtomicTasks v1.4、E2E-Scenarios v1.4、TestPlan v1.2
- 审批角色：产品负责人（PO）、技术负责人（Tech Lead）、测试负责人（QA Lead）、运营负责人（Ops）

## 二、质量门控（必须全部通过）
- [ ] 范围清晰：PRD明确包含/不包含功能，边界无歧义。
- [ ] 状态一致：订单/审核/物流/售后状态枚举与架构文档一致。
- [ ] 取消与超时：取消可用状态、48小时锁库与释放策略一致并可配置。
- [ ] 审核SLA：审核时限、通过/驳回流转与通知一致且可追踪（审计日志）。
- [ ] 凭证上传：类型（jpg/png/pdf）、大小（≤5MB/张）、数量（1–3张）与错误码统一。
- [ ] 物流责任：仅手动录入发货信息（自动物流标记明确为后续迭代）。
- [ ] API分层：Controller/Service/DAO 分层与错误码规范统一，测试可覆盖。
- [ ] 安全合规：敏感信息不在架构文档暴露；隐私/日志留存符合规范。
- [ ] 验收标准：PRD含 Given-When-Then 场景，TestPlan 覆盖到关键路径。
- [ ] 原子任务：AtomicTasks 依赖关系完整、无遗漏、可执行。
- [ ] 测试达标：覆盖率目标后端≥80%、关键API集成≥70%，E2E清晰。
- [ ] 配置参数化：锁库时长、上传白名单、限流阈值均可配置（env/config）。
- [ ] RBAC 边界：审核/发货/用户管理/预签名接口角色授权与文档一致，且具备负路径测试覆盖。

### 新增门槛（审计与可观测性）
- [ ] 审计日志必备字段：`userId`（操作者）、`action`、`targetType=order`、`targetId`、`payload.traceId`，驳回场景含 `payload.reason`。
- [ ] 审计覆盖：审核通过写入 `audit_approve`，驳回写入 `audit_reject`；异常不影响主流程（try/catch 保护）。
- [ ] 追踪关联：所有 HTTP 响应包含 `x-trace-id`；`traceId` 同步注入 `req`/`res.locals` 以便落库与日志关联。
- [ ] 限流头：登录与管理员操作返回标准限流响应头（`RateLimit-*`），与配置一致；管理员创建用户与更新角色采用更严格的限流配置（见 `server/src/routes/users.ts`）。
- [ ] CI 阈值：`npm run test:ci` 必须通过且全局分支覆盖率 ≥ 70%（当前已满足）。
 - [ ] 趋势门控：PR 与基线相比 Lines/Branches 下降不超过 2%，且生成覆盖率趋势评论（含 Δ）。
 - [ ] 覆盖率评论：PR 中已包含覆盖率趋势评论（PR vs Base），含 Lines/Functions/Statements/Branches 四项及 Δ。
 - [ ] 分项覆盖率：覆盖率评论中包含变更文件（`server/src/**/*.ts`）的分项覆盖率与 Δ，便于评审聚焦关键改动。

### 新增门槛（RBAC 与直传上传）
- [ ] 角色矩阵定义一致：`admin`（管理/发货/用户）、`reviewer`（审核）、`operator`（操作/凭证）、普通用户（下单）。
- [ ] 审核接口授权：`POST /api/audit/:id` 仅 `reviewer|admin` 允许；`operator` 明确拒绝（401/403）。
- [ ] 发货与用户接口授权：`POST /api/ship/:id`、`GET/POST/PATCH /api/users*` 仅 `admin` 允许。
- [ ] 预签名接口授权：`POST /api/vouchers/presign` 仅 `operator|admin` 允许；未认证/角色不匹配返回 401/403。
- [ ] 注册默认角色：`POST /api/auth/register` 新用户默认授予 `operator` 角色（可在后台调整）。
- [ ] 预签名安全：校验 `voucher.allowedTypes` 与 `voucher.maxSizeMB`；拒绝非白名单类型与超限文件。
- [ ] 对象键规范：`vouchers/{orderId}/{timestamp}_{rand}_{filename}`；包含 `orderId` 便于追踪，避免暴露 PII。
- [ ] 上传提供商切换：`upload.provider` 支持 `mock|s3`；当为 `s3` 时必须提供 `upload.s3.bucket` 与 `upload.s3.region` 或对应环境变量。
- [ ] 凭据管理：S3 访问密钥通过环境变量注入（`AWS_ACCESS_KEY_ID`、`AWS_SECRET_ACCESS_KEY`），不得硬编码。
- [ ] 审计记录：获取预签名时写入 `presign_voucher`，包含 `objectKey` 与 `contentType`，与 `traceId` 关联。

### 流程与状态（细化验收）
- [ ] 订单流转：`PENDING_VOUCHER → IN_REVIEW → (PAID_CONFIRMED|REJECTED)`，与错误码一致（见 `ErrorCode`）。
- [ ] 取消规则：仅在 `PENDING_VOUCHER` 与 `REJECTED` 允许取消；取消后 `lockedUntil=null` 并释放库存锁。
- [ ] 凭证上传：类型限制（jpg/png/pdf）、大小（≤5MB/张）、数量（1–3）；超限返回专项错误码（文件数/类型/大小）。
- [ ] 队列策略：开启队列（`ENABLE_QUEUE=true`）时注册凭证超时自动取消任务（BullMQ/内存回退）。

## 三、需确认/待决策项（TBC）
- [ ] 支付与核款：对账账户与核款责任主体（财务/运营）明确。
- [x] 凭证时限：已定版为 48 小时（与库存锁一致）；提醒策略暂未纳入本期，后续在小程序端提供剩余时长提示。
- [ ] 物流公司列表：后台录入的快递公司枚举与校验规则。
- [ ] 取消/修改：允许修改收货地址/电话的状态与时点（及风控）。
- [ ] 发票与售后：发票开具流程与售后边界（换货/退货）是否纳入本期。
- [ ] 报表口径：指标定义（下单数/核款率/发货时长）与统计周期。
- [ ] 数据留存：凭证与日志留存天数、删除策略与合规确认。

### 决策现状
- 凭证时限：48小时已确认；系统已实现“自动取消”（队列延时触发 + 定时扫描兜底），生产建议启用队列（ENABLE_QUEUE=true, QUEUE_DRIVER=bullmq）。
- 物流公司列表：首版自由文本输入，后续引入枚举与校验（SF/顺丰、YD/韵达、ZT/中通、YD/圆通等）。
- 取消/修改：仅在 `PENDING_VOUCHER`/`REJECTED` 状态允许取消；地址/电话修改仅在 `PENDING_VOUCHER` 状态允许，其他状态禁止。
- 发票与售后：不纳入本期，后续迭代单独立项（PRD v1.3）。
- 报表口径：首版提供概览（下单数/审核通过率/发货时长P95），按日/周统计；详细报表与导出留待后续。
- 数据留存：凭证与审计日志建议留存180天（合规确认后最终定版）；支持按需删除与匿名化。

### 验收证据（测试与覆盖率）
- 单元测试：
  - `audit_order_reviews.test.ts` 覆盖审核通过/驳回的审计写入与 `traceId`。
  - `orderRepo_impls_unit.test.ts` 覆盖内存与持久化仓库 CRUD 与初始化加载，提高 `repo/*` 分支覆盖。
- 边界与负路径：
  - `auth_negative_paths.test.ts` 覆盖 401/409 分支（注册重复用户名等）。
  - `orders_negative_paths_extra.test.ts` 覆盖分页越界与 `REJECTED` 状态下取消。
  - 新增 `orders_create_validation.test.ts` 覆盖下单请求缺失/空 items/地址类型错误等负路径验证，提高 `routes/orders.ts` 分支覆盖。
  - 新增 `ship_invalid_payload.test.ts` 覆盖发货请求缺失或类型错误的 `carrier/trackingNo` 字段校验，提高 `routes/ship.ts` 分支覆盖。
- 列表分页与排序：
  - `users_format_object.test.ts` 覆盖用户列表 `format=object` 的分页结构与 `X-Total-Count`。
  - `users_role_sort.test.ts` 覆盖角色过滤与按 `username` 的升/降序排序。
  - 新增 `orders_list_format_object_sort.test.ts` 覆盖订单列表 `format=object`、分页与按 `address` 的升/降序排序（无依赖具体地址值，断言顺序正确）。
- 限流与可观测性：
  - `rate_limit_headers.test.ts` 覆盖登录与管理员创建用户的标准 `RateLimit-*` 响应头；管理员更新角色同配置。
- CI结果：`npm run test:ci` 全部通过；覆盖率（server/src）：行 91.66%、函数 94.64%、语句 96.15%、分支 94.61%；全局分支覆盖率 ≥ 70% 已达标。

#### RBAC 与直传上传（新增验收证据）
- `audit_reviewer_role.test.ts` 验证审核路由 `reviewer` 可用、`operator` 被拒绝（401/403），并记录审计与 `traceId`。
- `vouchers_presign.test.ts` 验证未认证/非法类型/超限拒绝与有效载荷返回预签名 URL，且对象键包含 `vouchers/{orderId}/` 前缀。
- `e2e/full_flow.test.ts` 验证操作员上传凭证、管理员审核与发货的端到端流程在 RBAC 下联通。

### 新增门槛（数据库与 Supabase）
- [ ] Secrets 管理：`SUPABASE_DATABASE_URL` 已在 GitHub Secrets 配置，权限受限（仅主仓库维护者可写）。
- [ ] CI 迁移：`pg-migrate-supabase` 作业已启用，仅 `main` 分支自动执行 Prisma `migrate deploy` 与 `migrate status`；迁移失败阻断发布。
 - [ ] SSL 强制：生产连接字符串包含 `sslmode=require`；非 SSL 连接在生产禁用；CI/预发与测试统一使用 Postgres（Supabase 推荐）。
- [ ] 连接池：PgBouncer 已启用或有明确评估计划；峰值连接占用 < 80%（观察期一周），超过阈值触发告警。
- [ ] 回滚演练：具备回滚剧本（参见《PG-Migration-Runbook.md》），完成一次演练并记录证据（迁移前后状态与业务可用性）。
- [ ] 文档同步：`PG-Migration-Runbook.md` 与 `Deployment-Quickstart.md` 已包含 Supabase 模式步骤与注意事项；`docker-compose.supabase.yml` 验证通过。
- [ ] 监控告警：数据库连接池利用率、失败率、慢查询已纳入观察与告警阈值；演练告警触发有效。

### 新增：审计日志保留策略与归档
- [ ] 定义审计日志保留周期（建议：生产 180 天，预生产 90 天）。
- [ ] 制定归档策略：每周将超过保留期的数据归档到冷存储（对象存储/数据仓库），并保留索引元数据。
- [ ] 审计查询入口仅查询活动集（保留期内），归档集走离线报表链路。
- [ ] 在 `Observability-Checklist.md` 登记归档任务运行状态与失败告警。

## 六、决策更新记录
- 2025-11-05：凭证时限确认为 48 小时；已实现自动取消（队列延时触发 + scheduler 兜底）；配置参数 inventoryLockHours=48（server/config/default.json）。
 - 2025-11-05：新增审计与追踪门槛；`traceId` 注入 `req/res.locals` 并落审计；CI 分支覆盖率门槛设为 ≥70%，当前已满足。
 - 2025-11-05：补充 v1.4 文档对齐（AtomicTasks、E2E-Scenarios）；新增三类测试以提升覆盖率（订单创建负路径、订单列表 `format=object` 与排序、发货负路径）；CI 覆盖率稳定在行 91.66% / 分支 94.61%。
 - 2025-11-06：补充 RBAC 与直传上传门槛；`/audit` 路由授权调整为 `reviewer|admin`；新增 `/vouchers/presign` 授权与安全校验；S3 提供商配置与凭据规范明确；新增相关测试作为验收证据。

## 四、风险与缓解
- 并发与库存：下单并发与锁库一致性风险 → 幂等与事务、重试。
- 审核人力：审核SLA可能波动 → 队列优先级与提醒机制。
- 物流延迟：手动录入依赖运营 → 看板与逾期提醒、导出对账。
- 上传合规：文件违规风险 → 白名单校验、病毒扫描（可选后续）。

## 五、审批结论
- 结论：
  - [ ] 批准进入 Automate 阶段
  - [ ] 退回修改（请在下方填写修改意见）

- 修改意见（如退回）：
  - 1）
  - 2）

- 签署：
  - PO：__________ 日期：____/____
  - Tech Lead：__________ 日期：____/____
  - QA Lead：__________ 日期：____/____
  - Ops：__________ 日期：____/____

---

维护建议：当 PRD/架构/任务/测试任一变化，需同步更新本审批清单并重新签署。