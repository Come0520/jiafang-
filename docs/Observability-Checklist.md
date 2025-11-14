# 可观测性与告警清单（生产 v1.5）

该清单用于上线后保障系统稳定性与问题可追踪性，涵盖日志、指标、追踪与告警阈值建议。

## 日志（Logging）
- 请求日志包含：traceId、userId/role、path、status、latency
- 关键事件：审核、拒绝、发货、取消、上传失败、预签名失败/直传登记失败
- 异常捕获：统一错误处理输出错误码与堆栈摘要

### 审计与追踪（新增）
- 审计日志必备字段：`userId`、`action`、`targetType=order`、`targetId`、`payload.traceId`，驳回时包含 `payload.reason`。
- Trace 传播：`traceId` 通过中间件生成并注入 `req`/`res.locals`，响应头统一返回 `x-trace-id` 用于对齐客户端与服务端日志。
- 限流头：登录与管理员操作返回标准限流响应头（`RateLimit-*`），便于观察速率限制效果与异常尖刺。
 - 管理员操作限流（细化）：创建用户与更新角色采用更严格的 `windowMs/max` 配置（参考 `server/src/routes/users.ts#adminOpsLimiter`），需在预发/生产验证响应头 `ratelimit-limit/ratelimit-remaining`。
 - 上传直签：预签名生成与凭证登记的请求/响应应记录 `traceId`，错误时输出明确错误码与失败原因。

## 指标（Metrics）
- HTTP：请求数、错误率、P95/P99 延迟
- 队列：入队数、消费成功率、重试次数、死信队列长度
- 数据库：连接池使用率、慢查询、失败率

### 性能基线（预发）
- 目标路径：登录、下单、订单列表、审核通过/驳回、发货
- 采集方法：在预发环境进行 30 分钟稳定压测，记录 P95/P99 延迟与错误率，作为生产上线对照基线。
- 推荐阈值（参考）：
  - 登录/下单/审核/发货：P95 < 300ms，错误率 < 0.5%
  - 订单列表（分页 10 条）：P95 < 250ms，错误率 < 0.5%
- 基线入库：将本次压测的 P95/P99/错误率与版本号记录到变更日志，生产监控按此阈值告警并跟踪趋势。

### 数据库（Supabase 细则）
- PgBouncer：连接池利用率、等待队列长度、`max_client_conn` 命中率；峰值期占用 < 80%。
- 连接错误分类：认证失败、SSL 握手失败、超时与断线重连次数；定期审查并建立告警。
- 慢查询观测：> 1s TopN 查询与执行计划审查，必要时补充索引或分页策略。
- 环境一致性：所有环境（CI/预发/生产）统一使用 PostgreSQL（Supabase 推荐）；纳入统一的数据库指标与告警监控范围。
- SSL 强制：生产连接统一 `sslmode=require`；非 SSL 连接监控应报警。

## 追踪（Tracing）
- 端到端 Trace：主要路径（登录/下单/上传/审核/发货）打点
- 跨服务：HTTP 与队列处理链路的上下文传播（traceId）
 - 队列任务：voucher 超时取消、通知发送任务在执行日志中打印 `traceId` 以便关联（可在任务入队时携带）。

## 告警阈值建议
- 错误率：后端 5 分钟窗口 >1%（警告），>3%（严重）
- 队列：死信长度 > 50（警告），> 200（严重）
- 数据库：连接占用 > 80%（警告），> 95%（严重）
- Redis：延迟或不可达，立即严重告警
 - PgBouncer：等待队列长度 > 50（警告），> 200（严重）；`max_client_conn` 连续命中 > 5 次（严重）。
 - SSL：握手失败率 5 分钟窗口 > 0.5%（警告），> 1%（严重）。

## 环境变量与部署参数
- `LOG_LEVEL`：`info`（默认）/`debug`（排查）/`warn`
- `ENABLE_QUEUE`：生产建议 `true`
- `QUEUE_DRIVER`：`bullmq`
- `REDIS_URL`：生产 Redis 地址
- `DATABASE_URL`：Postgres 连接串
 - `UPLOAD_PROVIDER`：`s3` | `oss`
 - S3：`AWS_ACCESS_KEY_ID`、`AWS_SECRET_ACCESS_KEY`（或 STS 临时密钥）
 - OSS：`ALI_OSS_ACCESS_KEY_ID`、`ALI_OSS_ACCESS_KEY_SECRET`

## 验收
- 健康检查：`/health` 返回 `{ status: 'ok', version }`，响应头包含 `x-trace-id`，响应体包含 `traceId`
- 日志采集：在预发/生产观察到关键操作日志
- 指标面板：HTTP/队列/数据库三类指标面板可用并有数据
- 告警：阈值策略已生效（可做演练触发）
 - 审计验证：审核操作在审计列表可检索，payload 中可找到对应 `traceId` 与驳回原因（如适用）。
 - 上传验收：预签名与凭证登记请求在日志/审计中可通过 `traceId` 关联，RBAC 授权失败返回 `403` 并记录操作人角色与路径。
 - 登录/注册故障优雅降级：数据库不可用时返回 `503`，响应头包含 `x-trace-id`，响应体包含 `{ code: 'DB_UNAVAILABLE', traceId }`，便于客户端与后端日志对齐定位。

---
如需，我可以按照当前栈提供 Prometheus/Grafana/ELK 的最小接入方案与部署步骤列表。