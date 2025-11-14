# PostgreSQL 迁移执行与回滚手册（生产上线 B 路径）

本文档用于指导在预发/生产环境进行 PostgreSQL 迁移的标准操作，覆盖前置检查、执行步骤、验证、回滚与应急预案。适用对象：Tech Lead、后端工程、Ops。

## 一、前置检查
- 环境变量：确保在目标环境注入 `DATABASE_URL`、`JWT_SECRET`、`REDIS_URL`。
- 账号与权限：建议迁移阶段使用 `postgres` 超级用户连接串，或在 `prisma_pg/schema.prisma` 配置 `shadowDatabaseUrl` 并授予业务账号必要权限（`CREATEDB` 或已创建影子库）。
- 可用性验证：
  - `psql -h <host> -p <port> -U <user> -d <db> -c 'SELECT 1'`
  - `redis-cli -h <host> -p <port> ping`（如启用 BullMQ）
- 备份策略：启用数据库快照或逻辑备份（`pg_dump`），确认回滚窗口与数据一致性要求。

## 二、迁移执行流程（预发/生产）
> 以下命令在仓库根或 server 目录执行，按环境调整连接串。

1) 设置环境变量（示例）
```
export DATABASE_URL="postgresql://postgres:apppass@<host>:5432/jiafang?schema=public"
export REDIS_URL="redis://<host>:6379"
export JWT_SECRET="<prod-secret>"
```

2) 生成 Prisma Client（Postgres）
```
npm run prisma:pg:generate
```

3) 部署迁移（无交互）
```
npm run prisma:pg:migrate:deploy
```

4) 播种数据（可选，依业务需要）
- 方法 A：直接运行种子脚本（依赖当前生成的 `@prisma/client`）
```
npx ts-node server/prisma_pg/seed.ts
```
- 方法 B：使用 Prisma CLI（需指定 schema）
```
npx prisma db seed --schema prisma_pg/schema.prisma
```

5) 应用服务启动与检查
```
npm run start
curl -s http://localhost:3000/health
```
预期：`ok: true`，并在 `ENABLE_QUEUE=true` 与 `QUEUE_DRIVER=bullmq` 条件下，队列正常启动。

## 三、验证清单
- 表结构与索引：`User/Order/AuditLog` 与唯一约束（`User.username`）均存在。
- 核心流程：注册/登录/下单/上传/审核/发货 全链路无错误码异常。
- 队列任务：发货通知任务入队与处理成功率≥99%，失败重试与死信策略可用。
- 性能基线：平均响应时间、错误率、数据库连接池与队列吞吐无显著回退。

## 四、回滚流程
- 触发条件：迁移失败、服务不可用或关键指标异常。
- 操作步骤：
  1) 维护窗口内立即切换至备份快照或前一版本数据库；
  2) 切换 `DATABASE_URL` 指向旧库，并重启服务；
  3) 创建事件记录与审计条目，标注影响范围与恢复时间；
  4) 复盘异常根因，准备修复迁移并重新演练。

## 五、注意事项与最佳实践
- 迁移前冻结发布：在上线窗口前 48 小时冻结高风险变更（数据模型、队列架构）。
- 分环境灰度：预发环境验证通过后再切生产，必要时分库或分表灰度。
- 观察期：上线后 24–48 小时设定观察期与告警阈值，保障快速响应。

## 六、参考配置
- CI Job（pg-migration-check）：在 GitHub Actions 中启动 Postgres/Redis，执行 `prisma:pg:generate` 与 `prisma:pg:migrate:deploy` 以自动验证迁移。
- 运行时变量：
  - `DATABASE_URL`：Postgres 连接串
  - `REDIS_URL`：Redis 连接串（BullMQ）
  - `QUEUE_DRIVER`：`bullmq`（生产）或 `memory`（开发/测试）
  - `ENABLE_QUEUE`：`true` 开启消费，`false` 禁用（测试默认）

## 七、Supabase 执行与回滚指南
- 连接与安全：
  - 使用 Supabase 控制台的 Database → Connection string → `URI`；建议附加 `sslmode=require`。
  - 将 `SUPABASE_DATABASE_URL` 注入部署与 CI（GitHub Secrets），运行时映射到应用的 `DATABASE_URL`。
  - 连接池（可选）：评估 PgBouncer 与 Prisma 的兼容模式（事务/会话），如启用请使用 Supabase 的池化端口并在连接串中设置相应参数。

- CI 集成（pg-migrate-supabase Job）：
  - `env.DATABASE_URL=${{ secrets.SUPABASE_DATABASE_URL }}`。
  - 步骤：`npm run prisma:pg:generate` → `npm run prisma:pg:migrate:deploy` → `npx prisma migrate status --schema prisma_pg/schema.prisma`。

- 生产切换：
  - 在部署配置中将 `DATABASE_URL` 切换到 Supabase；保持 `JWT_SECRET` 与队列配置不变。
  - 切换后执行 `/health` 与关键路径烟雾测试（登录、下单、审核、发货）。

- 回滚策略：
  - 首选使用 Supabase 备份/快照或 PITR（按项目计划启用）；如异常，立即将 `DATABASE_URL` 指向上一个快照并重启服务。
  - Prisma 回滚采用“前滚修复”策略：创建修复迁移并重新部署；避免生产环境 `reset` 操作。

---
如需在多账号策略下执行迁移，请在 `prisma_pg/schema.prisma` 设置 `shadowDatabaseUrl` 并为业务账号预创建影子库，避免权限不足导致迁移失败。

## 八、JSON→关系表回填（Order.items 到 OrderItem）
> 生产必须先完成回填，再删除旧列，避免数据丢失。以下为标准流程与 SQL 示例。

### 背景
- 历史订单项存储于 `Order.items JSON` 字段，规范化后改为子表 `OrderItem(orderId, sku, qty, unitPrice, createdAt, updatedAt)`。
- 为保障历史数据，需在部署删除列之前执行回填，将 JSON 数组展开为多行并写入 `OrderItem`；单价可按当时 `ProductSku.price`（找不到则记 0）。

### 执行步骤（生产）
1) 在迁移前创建一次性回填 SQL 脚本，并在维护窗口执行；建议开启快照/PITR。
2) 回填后进行抽样核验（订单详情与报表一致性）。
3) 部署删除列迁移（`ALTER TABLE "Order" DROP COLUMN items;`），并应用新的唯一约束与索引。

### 回填 SQL 示例（合并重复 SKU 并求和数量）
```sql
-- 1) 将 JSON 数组展开为中间结果（按订单合并相同 SKU 的数量）
WITH expanded AS (
  SELECT
    o.id AS order_id,
    (elem->>'sku') AS sku,
    COALESCE((elem->>'qty')::int, 0) AS qty
  FROM "Order" o
  CROSS JOIN LATERAL jsonb_array_elements(o.items) AS elem
), merged AS (
  SELECT order_id, sku, SUM(qty) AS qty
  FROM expanded
  GROUP BY order_id, sku
)
-- 2) 插入到 OrderItem，按当前 ProductSku.price 作为单价（无则 0）
INSERT INTO "OrderItem" ("orderId", "sku", "qty", "unitPrice", "createdAt", "updatedAt")
SELECT m.order_id, m.sku, m.qty, COALESCE(ps.price, 0), NOW(), NOW()
FROM merged m
LEFT JOIN "ProductSku" ps ON ps.sku = m.sku
ON CONFLICT ("orderId", "sku") DO UPDATE SET
  "qty" = EXCLUDED."qty",
  "unitPrice" = EXCLUDED."unitPrice",
  "updatedAt" = NOW();
```

### 验证与核验
- 随机抽样 20 个订单比对：`GET /api/orders/:id` 返回的 `items` 与回填后的 `OrderItem` 行一致（SKU 与数量）。
- 报表与审计：如有依赖单价的报表，确认单价回填策略与历史价格一致性要求；必要时记录差异与兜底规则。
- 索引与约束：确认 `OrderItem(orderId, sku)` 唯一约束与 `FOREIGN KEY(orderId) REFERENCES Order(id) ON DELETE CASCADE` 生效。

### 删除列与清理
- 在确认回填成功后执行删除列迁移，避免应用层误用旧字段：
```sql
ALTER TABLE "Order" DROP COLUMN IF EXISTS items;
```
- 清理：移除与旧 JSON 字段相关的应用代码路径与容错逻辑。

### 风险与缓解
- 价格一致性：如历史价格与当前价格不一致，需基于订单时间或审计记录选择价格来源；本文示例采用“当前 SKU 价格”。
- 重复项冲突：若历史订单 JSON 存在重复 SKU，本流程按合并策略处理，避免唯一约束冲突。
- 大表性能：对大规模订单表，建议分批回填（按时间窗口或分页），并在低峰期执行。