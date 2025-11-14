# 家纺小程序最小化上线指南（Deployment Quickstart）

本指南提供一条“最小上线路径”，帮助你在 30–60 分钟内完成服务部署与小程序上传，并通过冒烟验证。

## 前置要求
- 已准备业务域名与有效 HTTPS 证书（例如：`api.example.com`）。
- 服务器可运行 Docker 与 Docker Compose。
- 微信小程序的 `AppID` 与私钥（开发者平台获取）。

## 1. 服务端部署（Docker Compose）

### 1.1 构建服务镜像
```bash
docker build -t jiafang-server:latest ./server
```

### 1.2 生产 Compose（含 Nginx TLS 代理）
在项目根目录新建 `docker-compose.prod.yml`（示例内容）：
```yaml
services:
  server:
    image: jiafang-server:latest
    environment:
      NODE_ENV: "production"
      PORT: "3000"
      JWT_SECRET: ${JWT_SECRET:-change-me}
      DATABASE_URL: "postgresql://app:app@postgres:5432/appdb?schema=public"
      RUN_SEED: "true"
    depends_on:
      postgres:
        condition: service_healthy
    restart: unless-stopped

  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: app
      POSTGRES_DB: appdb
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app"]
      interval: 5s
      timeout: 5s
      retries: 20
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    volumes:
      - ./deploy/nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./deploy/nginx/certs:/etc/nginx/certs:ro
    ports:
      - "80:80"
      - "443:443"
    depends_on:
      - server
    restart: unless-stopped

volumes:
  pgdata:
```

在项目根目录新建 `deploy/nginx/nginx.conf`（示例内容）：
```nginx
worker_processes  1;
events { worker_connections  1024; }
http {
  upstream app_backend { server server:3000; }

  # 强制 HTTPS
  server {
    listen 80;
    server_name api.example.com;
    return 301 https://$host$request_uri;
  }

  server {
    listen 443 ssl;
    server_name api.example.com;
    ssl_certificate     /etc/nginx/certs/fullchain.pem;
    ssl_certificate_key /etc/nginx/certs/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_ciphers         HIGH:!aNULL:!MD5;

    location / {
      proxy_pass         http://app_backend;
      proxy_set_header   Host $host;
      proxy_set_header   X-Real-IP $remote_addr;
      proxy_set_header   X-Forwarded-For $proxy_add_x_forwarded_for;
      proxy_set_header   X-Forwarded-Proto $scheme;
    }
  }
}
```

证书文件放置在 `deploy/nginx/certs/` 目录：`fullchain.pem` 与 `privkey.pem`。

### 1.2.b Supabase 模式（远程托管 Postgres）
如采用 Supabase 托管数据库，使用仓库提供的 `docker-compose.supabase.yml`，不再启动本地 `postgres` 服务，`DATABASE_URL` 从环境注入：
```bash
# 建议包含 sslmode=require 以启用 TLS
export SUPABASE_DATABASE_URL="postgresql://postgres:<password>@db.<project-ref>.supabase.co:5432/postgres?schema=public&sslmode=require"
export JWT_SECRET="<prod-secret>"
docker compose -f docker-compose.supabase.yml up -d
```

### 1.3 启动
```bash
docker compose -f docker-compose.prod.yml up -d
```

### 1.4 健康检查与冒烟
```bash
# 健康检查（需返回 200 且包含版本与 traceId）
curl -i https://api.example.com/health

# 冒烟（复用仓库脚本）
STAGING_BASE_URL=https://api.example.com \
  node server/scripts/smoke_staging.js
```

## 2. 小程序上传与预览（CI）

### 2.1 预览（二维码）
```bash
export WEAPP_APPID=wx_your_appid
export WEAPP_PRIVATE_KEY="$(cat /path/to/private.key)" # 私钥内容
export WEAPP_BASE_URL="https://api.example.com"        # 生产 API 地址
export WEAPP_UPLOAD_SOURCEMAP=true                      # 预览建议开启

npm --prefix miniprogram run ci:preview
```

输出的 `preview-qrcode.png` 可扫码预览。

### 2.2 上传（版本）
```bash
export WEAPP_APPID=wx_your_appid
export WEAPP_PRIVATE_KEY="$(cat /path/to/private.key)"
export WEAPP_BASE_URL="https://api.example.com"
export WEAPP_UPLOAD_SOURCEMAP=false                     # 上传关闭源码映射
export WEAPP_VERSION=1.0.0
export WEAPP_DESC="production upload"

npm --prefix miniprogram run ci:upload
```

CI 脚本会生成 `miniprogram/env.js` 注入 `ENV_BASE_URL`，运行时自动覆盖 `BASE_URL`。

## 3. 微信后台配置
- 将 `https://api.example.com` 加入小程序“开发管理 → 开发设置 → 服务器域名 → request 合法域名”。
- 证书需有效且与域名匹配。

## 4. 线上验证流程（最小集）
1. 管理员登录成功，`/api/auth/login` 返回 `accessToken`。
2. `/health` 返回 `status: ok`，响应头含 `x-trace-id`。
3. 主流程：下单 → 上传凭证（`IN_REVIEW`）→ 审核（`PAID_CONFIRMED`）→ 发货（`SHIPPED`）→ 详情状态一致。
4. 错误门控：非法状态返回 `ORDER_STATE_NOT_ALLOWED`。

## 5. 调试与开关
- 健康页新增“请求日志开关”，用于控制 `DEBUG_HTTP`（默认关闭）。
- 控制台可手动：
  - 开启：`wx.setStorageSync('DEBUG_HTTP', true)`
  - 关闭：`wx.setStorageSync('DEBUG_HTTP', false)`
- 快速切换 API 地址（必要时）：`wx.setStorageSync('BASE_URL', 'https://api.example.com')`

## 6. 常见问题
- 400/401：检查角色与令牌，确认管理员与操作员用户已种子化（`RUN_SEED=true`）。
- 证书错误：确保证书链完整，`fullchain.pem` 包含中间证书。
- 预检失败：如需 Web 端访问，再补充 CORS 配置；小程序请求不受浏览器 CORS 限制。

—— 完 ——