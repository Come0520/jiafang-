# 端到端（E2E）场景清单与脚本建议（v1.5）

本清单覆盖小程序与后端的核心业务流程，用于 UAT 与上线前回归。建议结合自动化脚本与人工检查，确保用户关键路径稳定。已对齐《ApproveChecklist v1.5》《TestPlan v1.5》，包含审计、追踪与覆盖率门槛相关的验收。

## 场景一：登录与身份
- Given：存在 `admin`、`reviewer` 与 `operator` 预置账号
- When：用户输入正确/错误的用户名密码
- Then：
  - 成功返回 `accessToken`，`/api/auth/me` 可获取角色列表
  - 错误返回 `401`，登录接口有速率限制头
  - 所有响应包含 `x-trace-id`，错误页展示或可复制该 ID

## 场景二：下单与列表
- Given：已登录的普通用户
- When：在“下单创建”页填写地址与至少一个商品（sku/qty），提交
- Then：
  - 返回 `201` 与订单 `id`，跳转详情页可见新订单
  - 列表页可按 `state` 筛选与分页，兼容前端降级过滤
  - 响应头包含 `x-trace-id`，用于后续审计关联

## 场景三：凭证上传（预签名直传）
- Given：存在 `PENDING_VOUCHER` 订单，用户具备 `operator` 身份（或后台 `admin`）
- When：请求凭证预签名并直传到对象存储（S3/OSS），随后登记凭证记录
- Then：
  - 预签名仅 `operator/admin` 允许；未授权返回 `403 FORBIDDEN`
  - 后端校验类型/大小/数量，错误码：`VOUCHER_FILE_TYPE_INVALID`、`VOUCHER_FILE_SIZE_EXCEEDED`、`VOUCHER_FILE_COUNT_EXCEEDED`
  - 登记成功后订单进入 `IN_REVIEW`；所有响应包含 `x-trace-id`

## 场景四：审核与拒绝（管理员/审核员）
- Given：管理员登录，存在待审核订单
- When：审核通过或拒绝（拒绝需填写原因）
- Then：
  - 状态分别流转到 `PAID_CONFIRMED` 或 `REJECTED`，详情页显示最新状态与原因
  - 审计日志记录管理员操作与目标信息，包含必填字段：`traceId/actor/action/target/result/reason/timestamp`
  - 审核拒绝必须填写原因，否则返回明确错误码
  - 仅 `reviewer/admin` 允许进行审核；`operator` 禁止访问审核页或接口

## 场景五：取消订单规则
- Given：存在 `PENDING_VOUCHER` 与 `REJECTED` 订单，另有非允许取消状态订单
- When：用户在不同状态尝试取消
- Then：
  - `PENDING_VOUCHER` 与 `REJECTED` 允许取消成功
  - 其他状态不允许取消并返回明确错误码与消息
  - 响应头包含 `x-trace-id`，取消动作写入审计日志

## 场景六：锁库存与自动释放
- Given：锁库存 48 小时策略启用，`ENABLE_QUEUE=true` 与 `QUEUE_DRIVER=bullmq`
- When：订单在 48 小时内未完成凭证审核
- Then：
  - 队列任务触发释放库存与订单状态更新（策略定义）
  - 在监控/日志中可见相应任务与 `traceId` 关联记录

## 场景七：发货与通知
- Given：管理员将订单设为 `PAID_CONFIRMED`
- When：录入物流与运单号，发货
- Then：
  - 订单状态变为 `SHIPPED`，队列入 `shipping-notifications`
  - 在 `ENABLE_QUEUE=true` 与 `QUEUE_DRIVER=bullmq` 下，通知任务被处理（可在监控中观察指标/日志）
  - 审计日志记录发货动作与目标信息，响应头带 `x-trace-id`

## 场景八：Trace/Audit 关联查询
- Given：完成审核/拒绝/取消/发货等操作且记录了审计日志
- When：在后台操作日志页面或 API 查询审计日志
- Then：
  - 可根据 `traceId`/订单 `id` 精确检索审计记录
  - 审计记录字段完整且与请求响应中的 `x-trace-id` 一致

## 场景九：RBAC 权限矩阵验证（新增）
- Given：预置三类后台角色 `admin/reviewer/operator`
- When：分别访问审核 `/api/audit/:id`、发货 `/api/ship/:id`、预签名 `/api/vouchers/presign`
- Then：
  - 审核：仅 `reviewer/admin` 成功；`operator` 返回 `403`
  - 发货：仅 `admin` 成功；其他角色返回 `403`
  - 预签名：`operator/admin` 成功；其他角色返回 `403`

## 跨场景校验
- 速率限制：登录/管理员操作/普通查询的限制分级与头信息（`x-rate-limit-*`）
- 追踪与日志：请求含 `x-trace-id`，日志/审计写入包含关键操作（审核/发货/取消），可通过 `traceId` 关联
- 错误码一致性：上传、审核、发货、取消的失败路径返回明确错误码与消息
- 覆盖率门槛：CI 全局分支覆盖率 ≥70%，关键路径与负路径用例补齐

## 验收映射（测试与证据）
- 集成/单元测试文件：
  - `server/tests/vouchers_presign.test.ts` — 预签名授权与类型/大小校验
  - `server/tests/audit_reviewer_role.test.ts` — 审核接口的角色授权矩阵
  - `server/tests/audit_order_reviews.test.ts` — 审核通过/拒绝审计字段验证
  - `server/tests/orders_negative_paths_extra.test.ts` — 取消与空态分支覆盖
  - `server/tests/auth_negative_paths.test.ts` — 错误登录、注册冲突与限流/trace 验证
  - `server/tests/orderRepo_impls_unit.test.ts` — 内存与持久化仓库持久化/CRUD 验证
- 覆盖率报告：CI 输出满足全局分支覆盖率 ≥70% 的报告与快照

## 自动化脚本建议
- 使用 `supertest` 扩展现有集成测试，在 Postgres（Supabase）环境下进行验证（统一单栈，不再使用 SQLite）
- 小程序端使用 `miniprogram-simulate` 做逻辑层烟雾测试（输入/跳转/请求），覆盖上述五大场景的基本路径
 - 在 API 层统一验证 `x-trace-id` 与 `x-rate-limit-*` 响应头存在与格式正确

## 数据准备与清理
- 预置管理员与操作员（seed）
- 每个场景结束后删除或重置测试数据，保持环境整洁

---
如需，我可以创建 `tests/e2e/` 目录的脚本骨架（API 流程），以及 `miniprogram` 下的模拟测试示例，便于逐步自动化；同时在 CI 中增加覆盖率门槛校验与报告归档。