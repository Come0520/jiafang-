## PR 审批核对清单（v1.4）

请在提交前逐项勾选，确保与最新规范对齐。

### 范围与文档
- [ ] 已对齐并更新：`docs/ApproveChecklist.md v1.4`
- [ ] 已同步：`docs/AtomicTasks.md v1.4`、`docs/E2E-Scenarios.md v1.4`、`docs/Observability-Checklist.md`
- [ ] 验收标准（Given-When-Then）在 `TestPlan.md` 有对应映射/更新

### 测试与覆盖率
- [ ] CI 通过（lint/test/build）
- [ ] 全局分支覆盖率 ≥ 70%（门槛）
- [ ] 关键路由覆盖率稳定：`users.ts`、`orders.ts`、`ship.ts`（参考 CI 覆盖率 Artifact: server-coverage）
- [ ] 新增/变更代码具备合理的单元/集成测试
 - [ ] 覆盖率趋势评论已生成（PR vs Base），包含 Lines/Functions/Statements/Branches 与 Δ
 - [ ] 趋势门控已通过：与基线相比 Lines/Branches 下降不超过 2%

### 审计与可观测性
- [ ] 所有 HTTP 响应包含 `x-trace-id`
- [ ] 管理员操作（创建/更新用户）返回标准 `RateLimit-*` 响应头
- [ ] 审核操作落审计：`audit_approve`/`audit_reject`，且 `payload.traceId` 存在；驳回含 `payload.reason`
- [ ] 发货操作有审计记录（包含 `traceId`）

### 取消与锁库
- [ ] 仅在 `PENDING_VOUCHER`/`REJECTED` 允许取消；取消释放库存锁并清空 `lockedUntil`
- [ ] 凭证超时（48h）自动取消机制已验证（队列或定时扫描兜底）

### 变更说明
- 变更摘要：
- 风险与回滚：
- 相关 Issue/需求链接：

> 注：CI 将归档 `server/coverage` 为 Artifact（名称：`server-coverage`），请在必要时附上覆盖率快照或对比说明。