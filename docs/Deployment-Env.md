# 部署环境变量与运行手册（Server v0.1）

本文件列出生产/预发部署所需的环境变量、启动步骤与排障建议。

## 必备环境变量
- JWT_SECRET：JWT 签名密钥（必须设置为强随机值）
- DATABASE_URL：数据库连接串
  - 开发/预发/生产（Postgres）：`postgresql://app:app@postgres:5432/appdb?schema=public`
- SUPABASE_DATABASE_URL：Supabase 托管 Postgres 连接串（生产推荐）
  - 示例：`postgresql://postgres:<PASSWORD>@<PROJECT>.supabase.co:5432/postgres?sslmode=require`
  - 生产建议：强制 `sslmode=require`，必要时改用 PgBouncer 池地址。
- LOG_LEVEL：`info`（默认）/`debug`（排查）/`warn`
- ENABLE_QUEUE：`true`（生产建议）/`false`（测试默认）
- QUEUE_DRIVER：`bullmq`（生产建议）/`memory`（本地/测试）
- UPLOAD_PROVIDER：`mock`（预发默认）/`s3` 或 `oss`（生产）
  - S3 额外变量：`S3_BUCKET`、`S3_REGION`、`S3_ACCESS_KEY_ID`、`S3_SECRET_ACCESS_KEY`
  - OSS 额外变量：`ALI_OSS_ACCESS_KEY_ID`、`ALI_OSS_ACCESS_KEY_SECRET`

## 启动步骤（Docker Compose）
1. 准备 docker-compose.yml（仓库根目录已提供示例）。
2. 设置环境：
   - 所有环境使用 Postgres，确保 `DATABASE_URL` 指向有效实例（或映射 `SUPABASE_DATABASE_URL`）。
   - 如需初始化数据，设置 `RUN_SEED=true`。
3. 启动：`docker compose up -d`
4. 验证：访问 `http://<host>:3000/health`，确认返回 `{ status, version, traceId }` 且响应头包含 `x-trace-id`。

### Supabase 模式（远程托管数据库）
- 使用标准 `docker-compose.yml`，将 `SUPABASE_DATABASE_URL` 映射为服务的 `DATABASE_URL`。
- SSL：保持连接串 `sslmode=require`；如使用 PgBouncer，请评估与 Prisma 的兼容模式（事务/会话）。

> 注：容器入口脚本仅支持 Postgres 路径，并强制校验 `DATABASE_URL` 为 Postgres/Supabase；不再支持 SQLite 回退。

## CI/CD 注入建议（GitHub Actions）
- 在仓库 Settings → Secrets 添加：`JWT_SECRET`、`SUPABASE_DATABASE_URL`（或 `DATABASE_URL` 指向 Postgres）。
- 在 `.github/workflows/ci.yml` 中：
  - test/e2e/staging 均注入 Postgres 的 `DATABASE_URL`（推荐使用 `SUPABASE_DATABASE_URL`），执行 `npm run prisma:pg:migrate:deploy` 与 `npm run prisma:pg:generate`。
  - Supabase 迁移：为 `main` 分支配置 `pg-migrate-supabase` 作业，使用 `SUPABASE_DATABASE_URL` Secrets 执行迁移与状态检查。

## 预发验收清单
- /health 响应体包含 `{ status, version, traceId }`，响应头包含 `x-trace-id`。
- 登录/注册故障（断开数据库）返回 503，响应体包含 `{ code: 'DB_UNAVAILABLE', traceId }`。
- 队列 ENABLE_QUEUE=true 时，voucher 超时取消与发货通知工作正常（日志中可观察 traceId）。
- 上传通路（mock/s3/oss）状态正常，错误路径返回明确错误码并携带 traceId。

## 常见排障
- Prisma 初始化错误（P1001 或无法连接）：
  - 检查 `DATABASE_URL`、网络连通性、防火墙与用户权限。
  - 容器入口会继续启动，但接口返回 503，使用 traceId 在日志中定位具体错误。
- JWT 认证失败：确认 `JWT_SECRET` 与客户端一致，并检查 token 过期时间配置。
- 限流触发：观察 `RateLimit-*` 响应头，必要时调整 `config/default.json` 或环境覆盖。

---
如需，我可以继续提供 Helm Chart 与 K8s 部署清单以对接生产集群。