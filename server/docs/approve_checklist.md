# 电子面单（顺丰）上线审批清单

用于在发布前确认电子面单功能的准备情况与质量标准。

## 功能与接口

- [x] 管理员路由 `POST /api/waybill/:id` 可用
- [x] 仅 `PAID_CONFIRMED` 状态允许生成面单
- [x] 审计日志记录 `waybill_create`
- [x] 发货路由 `/api/ship/:id` 支持缺省 `trackingNo` 并回退到订单面单号

## 配置与密钥

- [x] `config/default.json` 中添加 `shipping.provider=sf`
- [x] 顺丰密钥与账号信息位于 `shipping.sf`（当前为 mock 占位）
- [x] 上传服务 `upload.mock.baseUrl` 存在，用于面单链接占位

## 测试与质量

- [x] 单元测试：面单生成、权限校验、发货回退逻辑
- [x] 所有服务端测试通过（CI `npm run test`）
- [x] 代码风格与Lint符合规范

## 安全与权限

- [x] 仅管理员可生成电子面单
- [x] 请求参数校验与状态校验完备

## 运维与回滚

- [x] 无外部强依赖（mock 实现），可平滑切换至真实顺丰接口
- [x] 出现异常时不影响订单主流程（审计写入失败不阻塞）
