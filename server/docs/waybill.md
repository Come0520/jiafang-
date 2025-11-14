# 电子面单（顺丰）功能说明

本模块支持为处于 `PAID_CONFIRMED` 状态的订单生成顺丰电子面单，并将返回的运单号与面单链接写入订单的 `shipping` 字段。生成面单后，可直接使用发货接口进行状态流转。

## 路由

- `POST /api/waybill/:id`（管理员）
  - 入参（JSON）：
    - `carrier`：`"SF"`（可选，默认 `SF`）
    - `labelFormat`：`"PDF"|"PNG"`（可选，默认 `PDF`）
    - `weight`：`number`（可选）
    - `insuredAmount`：`number`（可选）
  - 前置条件：订单状态必须为 `PAID_CONFIRMED`
  - 返回：`{ id, shipping }`，其中 `shipping` 包含 `carrier`、`trackingNo`、`labelUrl`、`labelFormat` 等字段
  - 审计：记录 `waybill_create`，包含 `carrier`、`trackingNo`、`labelUrl`

- `POST /api/ship/:id`（管理员）
  - 入参（JSON）：
    - `carrier`：`string`
    - `trackingNo`：`string`（可选）
  - 说明：若未传 `trackingNo`，将回退使用订单上已生成的电子面单号
  - 前置条件：订单状态必须为 `PAID_CONFIRMED`
  - 返回：`{ id, state: "SHIPPED", shipping }`

## 配置

`server/config/default.json` 新增：

```json
{
  "shipping": {
    "provider": "sf",
    "sf": { "mock": true, "carrierCode": "SF" }
  }
}
```

真实接入顺丰时，将在 `shipping.sf` 下配置密钥与账号信息。

## 接入说明

当前实现为 mock 版本：

- 生成带时间戳的顺丰运单号（形如 `SF{ts}{suffix}`）。
- 基于上传 mock 的 `baseUrl` 生成面单链接占位（`/labels/sf/{orderId}/{trackingNo}.pdf`）。
- 后续可替换为真实顺丰电子面单接口调用，无需改动上层路由。

## 验收标准（Given-When-Then）

- Given 订单为 `PAID_CONFIRMED`；When 管理员调用 `/api/waybill/:id`；Then 返回 `trackingNo` 与 `labelUrl`，审计记录 `waybill_create`。
- Given 订单已生成电子面单；When 管理员调用 `/api/ship/:id` 未传 `trackingNo`；Then 系统使用订单上已有运单号并置状态为 `SHIPPED`。
- Given 非管理员；When 调用 `/api/waybill/:id`；Then 返回 401 `UNAUTHORIZED`。
