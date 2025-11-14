# 启用真实微信登录（WeChat Mini Program）

目标：在体验版/正式版启用真实的微信登录（不依赖本地管理员兜底）。

## 1. 服务端配置

- 必填环境变量（或 `server/config/production.json` 中配置）：
  - `WEAPP_ENABLED=true`
  - `WEAPP_APPID=<你的小程序AppID>`
  - `WEAPP_SECRET=<你的小程序AppSecret>`
  - 生产建议关闭开发兜底：`DEV_ADMIN_ENABLED=false`
  - 强化安全：`JWT_SECRET=<强随机密钥>`

- HTTPS 域名：
  - 准备 `api.<your-domain>.com`，反向代理到 Node 服务（参考 `deploy/nginx/nginx.conf`）。
  - 证书需有效且与域名匹配；建议开启 HSTS。

## 2. 微信公众平台（小程序后台）

- 开发管理 → 开发设置 → 服务器域名：
  - 在 “request 合法域名” 中加入 `https://api.<your-domain>.com`。
  - 真机环境必须为 HTTPS 且在白名单，开发者工具可临时关闭校验但不适用于真机。

## 3. 小程序 BASE_URL 注入

- 方式A：CI 注入（推荐）
  - 设置 `WEAPP_BASE_URL=https://api.<your-domain>.com`
  - 执行：`npm --prefix miniprogram run ci:upload`
  - 脚本会写入 `miniprogram/env.js` 的 `ENV_BASE_URL`，运行时覆盖默认 `BASE_URL`。

- 方式B：本地临时覆盖
  - 在开发者工具控制台执行：`wx.setStorageSync('BASE_URL', 'https://api.<your-domain>.com')`

## 4. 禁用本地兜底（强制走微信登录）

- 自本次变更起，支持运行时开关：
  - 启用：`wx.setStorageSync('FORCE_WEAPP_LOGIN', true)`
  - 禁用：`wx.removeStorageSync('FORCE_WEAPP_LOGIN')`
  - 开启后，即使在体验版/本地环境，`/api/auth/weapp-login` 非 200 也不会自动回退至 `/api/auth/login`（管理员账号）。

## 5. 验收标准（Given-When-Then）

- Given 已配置 `WEAPP_ENABLED=true`、真实 `WEAPP_APPID/WEAPP_SECRET`，域名在微信“合法域名”白名单，BASE_URL 指向 HTTPS 域名；
  When 在体验版或正式版打开小程序；
  Then `POST /api/auth/weapp-login` 返回 200，响应体包含 `accessToken`，随后 `GET /api/auth/me` 返回用户信息（用户名形如 `wx_<openid|unionid>`）。

- Given 将 `FORCE_WEAPP_LOGIN` 置为 `true`；
  When 微信登录失败（例如 `invalid appid` 或临时网络异常）；
  Then 不触发管理员兜底，前端提示微信登录失败，便于定位配置问题。

## 6. 故障排查

- `400 WEAPP_CODE_INVALID / invalid appid`：检查 `WEAPP_APPID/WEAPP_SECRET` 与小程序后台一致；确认请求发往 HTTPS 域名且在白名单。
- `503 WEAPP_DISABLED`：检查 `WEAPP_ENABLED` 是否为 `true`。
- 真机请求失败：确认未关闭“合法域名校验”（真机不可关闭）；证书是否有效；网络是否可达。
- 始终回退管理员登录：检查是否设置了 `FORCE_WEAPP_LOGIN=true`；正式版 `envVersion=release` 默认不会回退。

## 7. 回退策略

- 临时回到本地调试：`wx.setStorageSync('BASE_URL', 'http://localhost:3000')` 并关闭 `FORCE_WEAPP_LOGIN`。
- 生产应保持 `DEV_ADMIN_ENABLED=false`，避免误用管理员兜底。