# 产品字段与管理端API扩展

本文档说明后端支持的商品与SKU字段，以及管理端创建/更新接口的请求示例。

## 商品 (Product) 字段

- 基本：`id`, `name`, `category`, `description`, `createdAt`, `updatedAt`
- 媒体：`images[]`(兼容旧字段), `mainImage`, `gallery[]`, `videoUrl`, `attachments[]`
- 详情：`detailHtml`, `detailBlocks[]`（支持 `image|text|table|video` 四种块）
- 运营/SEO：`subtitle`, `brand`, `tags[]`, `slug`, `metaTitle`, `metaDescription`, `status(draft|active|archived)`, `visibility[]`
- 类目：`categoryPath[]`
- 价格：`compareAtPrice`（商品级，通常以 SKU 为准）
- 单位/物流：`unit`, `weight`, `dimensions{length,width,height}`, `shippingClass`

## SKU 字段

- 基本：`sku`, `spec`, `price`, `stock`
- 媒体：`images[]`
- 属性：`attributes{ key: value }`, `barcode`
- 价格：`compareAtPrice`
- 物流：`weight`, `dimensions{length,width,height}`
- 运营：`safetyStock`, `leadTimeDays`

## 管理端接口

### 创建商品

- `POST /api/admin/products`
- 请求示例（可根据需要裁剪上传内容）：

```json
{
  "name": "羽绒被",
  "mainImage": "https://cdn.example.com/products/p1/main.jpg",
  "gallery": [
    "https://cdn.example.com/products/p1/1.jpg",
    "https://cdn.example.com/products/p1/2.jpg"
  ],
  "unit": "件",
  "category": "被子",
  "categoryPath": ["家纺", "被子", "羽绒被"],
  "subtitle": "保暖蓬松",
  "brand": "舒眠家纺",
  "tags": ["新品", "冬季"],
  "status": "active",
  "visibility": ["web", "miniapp"],
  "description": "90%白鸭绒，保暖舒适",
  "detailHtml": "<p>填充物：白鸭绒</p>",
  "detailBlocks": [
    { "type": "text", "content": "适用温度：-10℃~10℃" },
    {
      "type": "image",
      "url": "https://cdn.example.com/products/p1/detail.jpg",
      "alt": "细节图"
    }
  ],
  "slug": "down-quilt",
  "metaTitle": "羽绒被 - 保暖蓬松",
  "metaDescription": "舒眠家纺羽绒被，90%白鸭绒",
  "weight": 2.2,
  "dimensions": { "length": 220, "width": 240, "height": 25 },
  "shippingClass": "default",
  "skus": [
    {
      "sku": "P1-150x200",
      "spec": "150x200cm",
      "price": 49900,
      "stock": 100,
      "compareAtPrice": 59900,
      "barcode": "6901234567890",
      "images": ["https://cdn.example.com/products/p1/150x200.jpg"],
      "attributes": { "color": "米白", "season": "冬季" },
      "weight": 1.8,
      "dimensions": { "length": 200, "width": 150, "height": 20 }
    }
  ]
}
```

### 更新商品

- `PUT /api/admin/products/:id`
- 所有字段均为可选，支持部分更新。

### 删除商品

- `DELETE /api/admin/products/:id`

### 列表与详情

- `GET /api/products`：列表返回 `image` 字段优先采用 `mainImage`，否则回退 `images[0]`
- `GET /api/products/:id`：返回完整 `Product` 对象

## 说明

- 字段校验基于 Joi，新增字段均为可选，不影响现有流程与测试。
- 项目已统一为 Prisma（Supabase Postgres）持久化驱动，需通过数据库迁移存储新增字段。

## Prisma 模型迁移与生成

为使 Prisma 驱动支持上述扩展字段，字段定义位于：

- `server/prisma_pg/schema.prisma`（Supabase PostgreSQL）

包含但不限于：`mainImage`, `gallery`, `videoUrl`, `attachments`, `unit`, `categoryPath`, `subtitle`, `brand`, `tags`, `status`, `visibility`, `detailHtml`, `detailBlocks`, `slug`, `metaTitle`, `metaDescription`, `weight`, `dimensions`, `shippingClass`, `compareAtPrice`；以及 SKU 侧的 `compareAtPrice`, `barcode`, `images`, `attributes`, `weight`, `dimensions`, `safetyStock`, `leadTimeDays`。

### 迁移与生成（Supabase Postgres）

1. 设置 `DATABASE_URL` 指向 Supabase 的 Postgres DSN（建议包含 `sslmode=require`）。
2. 生成客户端与迁移：
   - `npm run prisma:pg:generate`
   - 开发环境：`npm run prisma:pg:migrate:dev`
   - 生产/部署：`npm run prisma:pg:migrate:deploy`
3. 运行种子（预置 admin/operator）：
   - `npx prisma db seed`
4. 验证表结构（`npx prisma studio` 或数据库客户端）。

> 生产环境请使用 `prisma migrate deploy`，并做好备份与回滚策略。
