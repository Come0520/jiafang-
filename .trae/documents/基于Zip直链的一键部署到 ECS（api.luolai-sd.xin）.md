## 输入与前置

* 你提供一个“server 目录打包”的 Zip 直链下载地址（不包含 node\_modules；需包含 package.json、package-lock.json、tsconfig.json、src/**、prisma\_pg/**、config/\*\*）。

* DNS 已指向：`api.luolai-sd.xin → 101.132.152.132`（如未完成，我会提示你完成）。

* 数据库：推荐阿里云 RDS PostgreSQL；若暂未就绪，我将使用本机临时容器 Postgres 过渡并保留数据目录。

## 我将在 ECS 上执行的步骤

1. 基础环境与反代安装

* 安装 Nginx 与证书工具：

```
sudo apt update && sudo apt install -y nginx certbot python3-certbot-nginx
```

* 安装 Node 18 LTS：

```
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash - && sudo apt install -y nodejs
```

1. 下载并解压你的后端代码

```
SERVER_DIR=/opt/jiafang/server
sudo mkdir -p $SERVER_DIR && sudo chown -R $USER:www-data $SERVER_DIR
wget "<你的zip直链>" -O /tmp/jiafang_server.zip
sudo unzip -o /tmp/jiafang_server.zip -d $SERVER_DIR
cd $SERVER_DIR && npm ci
```

1. 数据库准备与迁移

* 方案A（推荐，RDS）：

```
export DATABASE_URL="postgresql://jiafang_app:<强密码>@<RDS主机名>:5432/jiafang?schema=public&sslmode=require"
```

* 方案B（过渡，本机容器）：

```
sudo apt install -y docker.io
sudo docker run -d --name pg -e POSTGRES_PASSWORD=pass -e POSTGRES_DB=jiafang -p 127.0.0.1:5432:5432 postgres:15
export DATABASE_URL="postgresql://postgres:pass@127.0.0.1:5432/jiafang?schema=public"
```

* 执行 Prisma：

```
npm run prisma:pg:generate && npm run prisma:pg:migrate:deploy
```

1. 构建产物

```
npm run build
```

1. 写入生产环境变量（/opt/jiafang/server/.env.production）

```
NODE_ENV=production
PORT=3000
DATABASE_URL=<按上面方案A或B填入>
JWT_SECRET=<强随机秘钥>
CORS_ORIGINS=https://luolai-sd.xin,https://api.luolai-sd.xin
UPLOAD_PROVIDER=mock
ENABLE_QUEUE=false
QUEUE_DRIVER=bullmq
REDIS_URL=
SENTRY_DSN=
SENTRY_TRACES_SAMPLE_RATE=0.05
```

1. 配置 Nginx（api.luolai-sd.xin）并申请证书

```
API_DOMAIN=api.luolai-sd.xin
sudo bash -c 'cat >/etc/nginx/sites-available/'"$API_DOMAIN"' <<EOF
server { listen 80; server_name '"$API_DOMAIN"'; return 301 https://$host$request_uri; }
server {
  listen 443 ssl http2; server_name '"$API_DOMAIN"';
  ssl_certificate /etc/letsencrypt/live/'"$API_DOMAIN"'/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/'"$API_DOMAIN"'/privkey.pem;
  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
EOF'
sudo ln -sf /etc/nginx/sites-available/$API_DOMAIN /etc/nginx/sites-enabled/$API_DOMAIN
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d $API_DOMAIN
```

1. 配置 systemd 并启动后端

```
sudo bash -c 'cat >/etc/systemd/system/jiafang.service <<EOF
[Unit]
Description=Jiafang Server
After=network.target
[Service]
EnvironmentFile=/opt/jiafang/server/.env.production
WorkingDirectory=/opt/jiafang/server
ExecStart=/usr/bin/node dist/src/index.js
Restart=always
RestartSec=3
User=www-data
Group=www-data
[Install]
WantedBy=multi-user.target
EOF'
sudo systemctl daemon-reload && sudo systemctl enable --now jiafang
sudo systemctl status jiafang --no-pager
```

1. 安全组与端口校验

* 入方向开放 `80/443/22`，关闭公网对 `3000`；我会用 `nc -zv 101.132.152.132 80/443` 自检。

1. 联调与闭环验证

* 健康探针：

```
curl -I https://api.luolai-sd.xin/ping
curl -s https://api.luolai-sd.xin/health
```

* 管理后台：`https://api.luolai-sd.xin/admin?accessToken=<管理员令牌>`

* 业务闭环：

  * 登录 → 下单 → `GET /api/orders/:id/quotation.csv`

  * 后台上传凭证 → `POST /api/vouchers` → 审批 → `GET /api/orders/:id/purchase-order.pdf`

## 交付物

* 已启用的 Nginx 站点与有效证书

* `/.env.production`、`/etc/systemd/system/jiafang.service` 与运行中的服务

* 验证脚本输出与 CSV/PDF 实际下载文件

## 验收标准

* `https://api.luolai-sd.xin/ping` 200，可访问

* 管理后台可操作，订单导出 CSV/PDF 成功

* 凭证上传与审批流转正常

## 需要你提供的唯一信息

* server.zip 的“直链下载地址”（方式A）。我收到后即按上述步骤执行，并把完整执行日志与验证结果返回给你。

