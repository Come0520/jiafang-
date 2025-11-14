# Supabase 接入与部署指南

## 概览

- 后端仅支持 PostgreSQL，并在启动时严格校验 `DATABASE_URL` 为 `postgresql://` 或 `postgres://`（见 `src/index.ts:11-39`）。
- Prisma 通过 `prisma_pg/schema.prisma` 读取 `env("DATABASE_URL")`（见 `prisma_pg/schema.prisma:5-10`）。
- 推荐生产使用 Supabase Postgres，开启 `sslmode=require`。
- 域名迁移规范：使用主域名 `https://luolai-sd.xin`，彻底弃用旧地址 `api.luolai-sd.xin`。

## 准备工作

1. 在 Supabase 创建项目，进入数据库页面，获取连接字符串（DSN）。
2. 复制 DSN 并追加 `?schema=public&sslmode=require`。示例：
   - `postgresql://postgres:<password>@db.<project-ref>.supabase.co:5432/postgres?schema=public&sslmode=require`
3. 准备生产用 `JWT_SECRET`（至少 32 字节随机值）。

## 必需环境变量

- `DATABASE_URL`：Supabase DSN（带 `sslmode=require`）
- `JWT_SECRET`：强秘钥
- `PORT`：默认 `3000`
- `CORS_ORIGINS`：设置为 `https://luolai-sd.xin`

## 可选环境变量

- `CORS_ORIGINS`：逗号分隔白名单域名
- `ENABLE_SCHEDULER`、`ENABLE_QUEUE`：是否开启定时任务/队列
- `SENTRY_DSN`：错误监控地址
- 上传服务（如需直传与公开资源）：二选一
  - OSS：`UPLOAD_PROVIDER=oss`、`OSS_BUCKET`、`OSS_ENDPOINT`、`OSS_PUBLIC_BASE_URL`、`OSS_ACCESS_KEY_ID`、`OSS_ACCESS_KEY_SECRET`
  - S3：`UPLOAD_PROVIDER=s3`、`UPLOAD_S3_BUCKET`、`UPLOAD_S3_REGION`、`UPLOAD_S3_PUBLIC_BASE_URL`、`AWS_ACCESS_KEY_ID`、`AWS_SECRET_ACCESS_KEY`

## ECS 切换到 Supabase（生产）

> 服务器目录与进程：代码在 `/opt/jiafang-server/app/server`，环境文件在 `/opt/jiafang-server/.env`，守护进程使用 `pm2`，Nginx 80 反向到 `:3000`。

1. 编辑环境文件 `/opt/jiafang-server/.env`：

   ```env
   NODE_ENV=production
   PORT=3000
   DATABASE_URL=postgresql://postgres:<password>@db.<project-ref>.supabase.co:5432/postgres?schema=public&sslmode=require
   JWT_SECRET=<你的强秘钥>
   # 关闭 Mock 并启用真实数据
   DISABLE_DB_SEED=false
   USE_MOCK_USERS=false
   USE_MOCK_PRODUCTS=false
   USE_MOCK_ORDERS=false
   USE_MOCK_AUDIT=false
   # 开发后门必须关闭
   DEV_ADMIN_ENABLED=false
   # 可选：CORS 白名单
   CORS_ORIGINS=https://luolai-sd.xin
   ```

2. 进入服务目录并执行数据库迁移：

   ```bash
   cd /opt/jiafang-server/app/server
   npm run prisma:pg:migrate:deploy
   ```

3. 重启服务并持久化：
   ```bash
   pm2 restart jiafang-server --update-env
   pm2 save
   ```

## 验收与联调

1. 健康检查：

   ```bash
   curl -sS http://<公网IP>/health
   ```

   返回 `{ status: "ok", version: "...", traceId: "..." }`。

2. 管理登录页：
   - `http://<公网IP>/admin/login`
   - 生产模式需使用真实数据库中的管理员账号；开发后门在生产已禁用。

3. 关键接口探测（示例）：
   - 登录：`POST /api/auth/login`
   - 根路径：`GET /` 应重定向到 `/admin`（由后端控制），Nginx 以主域名代理到后端。
   - 我：`GET /api/auth/me`（携带 `Authorization: Bearer <token>`）
   - 订单：`POST /api/orders` / `GET /api/orders`

## 回滚到 Mock（联调/演示）

> 若数据库暂不可用，可临时回滚为内存 Mock，避免阻塞。

1. 修改 `.env`：
   ```env
   DISABLE_DB_SEED=true
   USE_MOCK_USERS=true
   USE_MOCK_PRODUCTS=true
   USE_MOCK_ORDERS=true
   USE_MOCK_AUDIT=true
   DEV_ADMIN_ENABLED=true
   ```
2. 重启 `pm2` 并验证 `/admin/login` 可直接使用 `admin/admin123`（仅演示环境）。
3. 旧域名 `api.luolai-sd.xin` 应返回 `404` 或不可用（由 Nginx 独立 server 拦截）。

## 常见故障与定位

- 连接错误 `P1001` / 无法连接数据库：检查 `DATABASE_URL`、公网访问与 `sslmode=require`。
- 构建失败类型错误：`src/index.ts:48,55` 已修复泛型调用问题；若仍失败，确认依赖与 TypeScript 版本。
- 报表接口超时：`/reports/*` 使用 2s 超时（见 `src/routes/reports.ts:20-25`）；数据库未通时返回空统计而非 500。

## 安全要点

- 生产必须设置强 `JWT_SECRET`，并关闭 `DEV_ADMIN_ENABLED`（见 `src/index.ts:42-61`）。
- 配置 `CORS_ORIGINS` 为你的域名；Nginx 建议开启 HTTPS 与安全头。

## 参考代码位置

- 启动校验：`src/index.ts:11-39`、生产安全：`src/index.ts:42-61`
- 应用入口与路由注册：`src/app.ts:63-289`
- 健康路由：`src/routes/health.ts:18-21`
- 报表路由：`src/routes/reports.ts:27-90, 93-154, 157-196`
- Prisma 数据源：`prisma_pg/schema.prisma:5-10`
