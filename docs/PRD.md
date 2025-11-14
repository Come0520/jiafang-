# 项目PRD：罗莱家纺微信小程序与后台管理系统

文档版本：v1.5  
撰写日期：2025-11-06  
维护者：项目组（产品/设计/前后端）

## 1. 项目概述

- 项目名称：罗莱家纺商城（微信小程序）+ 运营后台（Web）
- 背景与目标：为用户提供罗莱家纺产品的线上浏览、下单需求提交与订单追踪；支付在小程序外完成（线下转账/微信转账/其他渠道）。用户上传付款流水单（付款凭证）后，由后台审核并在通过后手动录入快递信息完成发货。
- 参考样式：以提供的4张页面截图为视觉与交互结构参考（首页、所有产品、购物车、我的）。
- 成功标准：
  - 用户可完成从浏览到提交订单需求、上传付款凭证、查询订单进度的完整闭环。
  - 运营人员可完成商品上/下架、库存与分类维护、凭证审核、发货录入与状态通知。
  - 关键指标：下单转化率、凭证审核通过率、发货及时率、售后处理时长。

## 2. 项目范围

### 2.1 包含
1) 微信小程序端：商品浏览、分类与搜索、商品详情（多SKU选择）、购物车、地址管理、下单与需求提交（无在线支付）、上传付款凭证、订单查询、消息通知、个人中心、客服入口。  
2) 运营后台Web：商品与分类管理（SPU/SKU）、库存与价格管理、订单与凭证审核、发货/物流管理、促销配置、用户与地址查看、权限与操作日志、报表统计。  
3) 通知体系：微信订阅消息/服务通知（下单成功、审核结果、发货提醒等）。

### 2.2 不包含
- 在线支付、支付渠道对接（明确“不在小程序完成支付”）。
- 自动物流对接与电子面单（列入后续迭代；初版不做自动签收标记）。
- 复杂售后流程（当前支持手动售后处理与备注，后续可迭代退换货流程）。

## 3. 用户与角色

- 用户（C端）：浏览商品、选择规格、提交订单需求、上传付款凭证、查看订单状态与物流信息。
- 运营管理员（A端）：商品上/下架、分类维护、价格与库存管理、审核付款凭证、录入发货信息、查看用户订单与地址、处理售后。
- 审核员（可与管理员合并角色）：专职审核付款凭证与核价，给出通过/驳回结果与备注（可选复核）。

## 4. 关键业务流程

### 4.1 下单与付款流程（无在线支付）
1) 用户在小程序浏览商品，选择SKU（尺寸/颜色/材质等），加入购物车并提交订单需求（生成订单号与应付金额）。  
2) 用户线下完成打款（银行转账/微信转账等），在小程序上传付款凭证（转账截图/票据照片），或客服在后台代上传。  
3) 后台审核凭证：
   - 通过：订单状态改为“已核款”，进入“待发货”。
   - 驳回：订单状态改为“凭证驳回”，需说明原因，用户可重新上传。  
4) 运营人员手动录入快递公司与运单号，状态改为“已发货”。
5) 用户收到发货通知，在小程序查看物流信息；订单完成由“用户确认收货”或后台手动标记完成（自动物流签收标记列为后续迭代）。

### 4.2 商品上/下架与库存
- 管理员在后台维护商品SPU/多SKU（尺寸/颜色/花型/材质/厚度分档），设置上架/下架、促销（折扣角标、满减/赠品/组合套装）、推荐位（热卖爆款/新品推荐等）。

### 4.3 消息通知
- 触发节点：下单成功、凭证审核通过/驳回、已发货、订单完成、售后反馈。  
- 形式：微信订阅消息；在小程序“消息中心/订单详情”内展示通知记录。

## 5. 小程序端详细需求

### 5.1 登录与权限
- 使用微信登录授权（获取openid/unionid）。
- 购物车、我的、上传凭证、地址管理、订单查询均需登录；未登录进入提示“请登录重试”。

### 5.2 首页（参考截图结构）
- 顶部：当前位置展示与切换、搜索框（占位“搜索商品”）。
- Banner轮播：由后台配置，主题围绕家纺与季节场景。  
- 公告/资讯：滚动展示“洗涤护理指南/爆款活动/发货时效说明”。
- 分类入口（圆形图标，四列展示）：
  - 四件套、被子/被芯、枕头/枕芯、床品配件（床笠/保护垫/枕套）、毛巾/浴巾、窗帘/家居。  
- 推荐位卡片：热卖爆款/新品推荐/礼赠精选。  
- 浮动客服按钮：电话与微信联系。  
- 底部Tab：首页、所有产品、购物车、我的。

### 5.3 所有产品（列表与筛选）
- 左侧分类导航：精选/四件套/被子/枕芯/配件/毛浴/窗帘等。  
- 顶部搜索框：关键词匹配、热门搜索。  
- 列表项结构：商品图、标题、价格、原价（可选）、折扣角标、加入购物车图标。  
- 筛选：价格区间、材质（纯棉/天丝/真丝/羽绒/纤维）、尺寸（1.5m/1.8m/2.0m床，枕芯规格）、季节（春秋/冬季）、是否套装。  
- 排序：默认、价格升降、上新、热度。  
- 支持分页或滚动加载。

### 5.4 商品详情
- 展示：图片轮播、标题、简述、价格、SKU选择（尺寸/颜色/材质/厚度/套装）、库存、洗涤护理图标、包装与物流说明、图文详情。  
- 操作：加入购物车、收藏、客服咨询。  
- 推荐：相似商品/同分类推荐。  
- 说明：色差因显示器/光线存在差异；洗涤与保养说明（30℃水洗/不可漂白/中温熨烫等）。

### 5.5 购物车
- 核心：商品列表、SKU回显、数量增减、移除、总价计算。  
- 进入需登录；支持勾选结算。  
- 结算后生成“待凭证订单”，引导“去打款”说明（收款账户/二维码、订单号、金额、有效期/超时自动取消策略）。

### 5.6 订单与付款凭证
- 订单列表：全部/待凭证/审核中/已核款/待发货/已发货/已完成/凭证驳回/已取消。  
- 订单详情：商品项与SKU、金额、凭证状态、物流信息、留言备注、客服入口。  
- 上传付款凭证：支持多图上传（1-3张），限制大小与格式（jpg/png/pdf）；支持备注文字；可删除与重新上传。  
- 审核结果展示：通过/驳回及原因；驳回后允许重新上传。

### 5.7 地址管理
- 增删改查地址、默认地址设置、收货人/手机号/省市区/详细地址/备注。  
- 下单时选择地址。

### 5.8 消息与通知
- 订阅消息引导：关键节点弹窗引导用户允许订阅。  
- 通知列表与订单消息气泡提醒。

### 5.9 我的
- 展示个人资料与入口：订单、地址、收藏、客服、设置与隐私、发票说明（若需）。

### 5.10 其他
- 异常与空态：购物车与“我的”未登录空态提示；列表无数据空态。  
- 性能：首页首屏<1s、交互响应<200ms（常规网络）。

## 6. 运营后台Web需求

### 6.1 登录与权限
- 角色：管理员、审核员、运营。支持RBAC；敏感操作需二次确认。  
- 操作日志：记录审核、发货、价格与库存变更。

### 6.2 商品管理（SPU/SKU）
- SPU：基础信息、图文详情、洗涤护理说明、推荐位、季节标签。  
- SKU：尺寸（床/枕芯规格）、颜色/花型、材质（纯棉/天丝/真丝/羽绒/纤维等）、厚度（春秋/冬季）、条码编码、库存与价格。  
- 媒体：图片与视频上传，排序与水印（可选）。  
- 促销：折扣、满减、赠品、套装组合；角标与文案配置。  
- 运费模板（可迭代）：按地区与重量/件数计费，偏远地区规则。  
- 批量导入：SKU与库存的Excel导入（后续迭代）。

### 6.3 分类与内容
- 分类：层级分类与排序、图标配置。  
- 内容：Banner与公告、洗涤护理指南文章管理。

### 6.4 订单管理
- 列表：按状态筛选、搜索订单号/手机号；导出CSV。  
- 详情：商品项与SKU、金额、地址、备注、客服记录、凭证信息、审核记录。  
- 操作：取消订单、修改备注、售后标记、补差价备注（若需）。

### 6.5 付款凭证管理与审核
- 支持上传客户凭证（客服代传）或查看用户在小程序上传的凭证。  
- 审核流：通过/驳回（必填原因），支持复核人。  
- 可选自动校验：OCR识别金额与账户，规则比对订单号与金额差异报警。  
- 审核结果同步至订单与消息通知。

### 6.6 发货与物流
- 发货录入：快递公司、运单号、发货时间、包裹重量/保价（可选）、备注。  
- 物流查询：对接第三方查询（可选），或提供跳转。  
- 批量导入：支持Excel批量录入运单信息（后续迭代）。

### 6.7 用户与地址
- 用户列表与搜索、地址查看、风险标记、黑名单（可选）。

### 6.8 报表与统计
- 订单量、审核通过率、驳回原因TOP、发货时效、商品热度与转化、SKU缺货预警。  
- 导出CSV。

## 7. 数据模型（示例）

- users(id, openid, unionid, nickname, mobile, created_at, status)
- addresses(id, user_id, receiver, mobile, province, city, district, detail, is_default)
- categories(id, name, parent_id, sort, icon_url, status)
- products_spu(id, name, subtitle, default_cover_url, detail_html, season_tag, status, category_id, recommend_slot)
- products_sku(id, spu_id, sku_code, size, color, material, pattern, thickness, price, original_price, stock, status, cover_url)
- stock_logs(id, sku_id, change, reason, operator_id, created_at)
- promotions(id, type, title, config_json, start_at, end_at, status)
- orders(id, user_id, order_no, status, total_amount, created_at, address_id, remark)
- order_items(id, order_id, sku_id, quantity, unit_price, attrs_json)
- payment_vouchers(id, order_id, uploader_id, urls, amount_recognized, status, reviewed_by, reviewed_at, reject_reason)
- shipments(id, order_id, company, tracking_no, shipped_at, weight, insured_amount, note)
- banners(id, image_url, title, link, sort, status)
- articles(id, title, content, status, sort)
- admin_users(id, username, password_hash, role, status)
- audit_logs(id, admin_id, action, target_type, target_id, detail, created_at)

订单状态枚举：
- 待凭证（下单已生成）
- 凭证审核中
- 凭证驳回
- 已核款（待发货）
- 已发货
- 已完成
- 已取消

凭证状态枚举：待审核/通过/驳回。

## 8. API接口（示例草案，按规范版）

基础约定：
- 版本号：/api/v1（小程序端）、/admin/v1（后台端）。
- 返回封装：统一使用 { success, data, error, traceId, ts }。分页使用 { items, page, pageSize, total }。
- 认证：Bearer Token（JWT），小程序端通过微信code换取登录态。
- 错误码：UPPER_SNAKE_CASE（详见“错误码规范”）。

小程序端（/api/v1）：
- POST /api/v1/auth/weapp-login  // 入参：code；出参：token、用户信息
- GET  /api/v1/categories
- GET  /api/v1/spus?categoryId=&keyword=&sort=&page=&pageSize=
- GET  /api/v1/spus/{spuId}
- GET  /api/v1/spus/{spuId}/skus
- GET  /api/v1/cart
- POST /api/v1/cart/items           // body: { skuId, quantity }
- PATCH /api/v1/cart/items/{skuId}  // body: { quantity }
- DELETE /api/v1/cart/items/{skuId}
- POST /api/v1/orders               // body: { items:[{ skuId, quantity }], addressId, remark }
- GET  /api/v1/orders?status=&page=&pageSize=
- GET  /api/v1/orders/{orderId}
- POST /api/v1/orders/{orderId}/vouchers   // body: { files:[url], remark }
 - POST /api/vouchers/presign               // 凭证直传预签名（授权：operator/admin，类型/大小/数量校验）
- POST /api/v1/orders/{orderId}/cancel     // 仅允许在 PENDING_VOUCHER/REJECTED
- GET  /api/v1/orders/{orderId}/shipments
- GET  /api/v1/addresses
- POST /api/v1/addresses
- PUT  /api/v1/addresses/{addressId}
- DELETE /api/v1/addresses/{addressId}

后台端（/admin/v1）：
- POST /admin/v1/auth/login
- CRUD /admin/v1/spus, /admin/v1/skus, /admin/v1/categories, /admin/v1/banners, /admin/v1/articles, /admin/v1/promotions
- GET  /admin/v1/orders?status=&keyword=&page=&pageSize=
- GET  /admin/v1/orders/{orderId}
- POST /admin/v1/orders/{orderId}/voucher-review   // body: { decision: approve|reject, reason?, reviewedBy, secondReview?: boolean }
- POST /admin/v1/orders/{orderId}/shipment         // 录入发货
- GET  /admin/v1/reports/overview
- GET  /admin/v1/logs

## 9. 视觉与交互规范（依据截图结构，家纺主题化）

- 色彩：米白/暖灰为主体，辅以棕金强调价格与按钮，柔和清洁的家纺风格。  
- 字体与字号：中文常规14/16号，标题18-20，按钮16。  
- 组件与布局：
  - 搜索框：圆角、浅灰占位；
  - 轮播：16:9，家纺场景图；
  - 分类图标：圆形，四列；
  - 列表卡片：轻阴影、圆角；右侧“购物车”图标按钮；
  - Tab栏：四项；
  - 浮动客服：电话与微信两个圆形按钮。  
- 空态与提示：购物车与“我的”未登录显示“请登录重试”；订单无数据显示引导“继续逛逛”。
- 详情页专属：洗涤护理图标集（机洗温度/不可漂白/不可干洗/低温烘干/中温熨烫等）。

## 10. 非功能性与合规

- 安全与隐私：身份鉴权、HTTPS、后端接口鉴权；文件上传类型与大小限制，恶意文件校验；敏感数据脱敏；操作日志与审计。  
- 性能与可用性：接口平均响应<300ms；资源按需加载与缓存；CDN静态资源。  
- 稳定与运维：错误上报、APM监控、每日备份与7天保留。  
- 法规合规：遵循微信小程序平台规范与隐私政策；展示用户协议与隐私政策。

## 11. 工程规范（结合VibeCoding敏捷5S）

- 整理（Seiri）：定期清理冗余代码与依赖；函数单一职责；每天提交前运行代码检测。  
- 整顿（Seiton）：前端目录采用 features/shared/types/styles/docs 等分层；文件命名遵循 PascalCase/ camelCase/ kebab-case。  
- 清扫（Seiso）：提交前 lint 与单测；控制台无多余日志；及时处理编译警告与类型错误。  
- 清洁（Seiketsu）：统一 Prettier/ESLint 规范；代码评审清单：规范、测试、文档、安全、性能。  
- 素养（Shitsuke）：每周回顾与技术债看板；CI/CD 在 GitHub Actions 执行 lint/test/build。

## 12. 验收标准

- 浏览：分类与搜索能返回正确列表；详情展示完整SKU与洗护信息；推荐位可配置。  
- 下单：购物车结算生成订单；金额与商品项/SKU正确。  
- 凭证：用户可上传1-3张凭证，状态正确流转；驳回显示原因并可重新上传。  
- 审核：后台审核操作有日志；结果同步至用户消息与订单状态。  
- 发货：录入快递公司与单号后，用户可看到物流信息并收到通知。  
- 权限：不同角色访问受控；敏感接口需登录。  
- 性能：首页首屏<1s、关键操作<200ms（常规网络）。

### 12.1 验收场景（Given-When-Then）
- Given 用户勾选SKU并结算，When 创建订单成功，Then 订单状态为“待凭证”，对应SKU库存锁定48小时，超时未上传凭证自动取消并释放库存。
- Given 待凭证订单，When 用户上传1–3张jpg/png/pdf且单张≤5MB总计≤15MB，Then 文件直传OSS成功并创建凭证记录，订单转“审核中”。
- Given 审核中订单，When 审核员点击通过并填写备注（可选），Then 订单转“已核款”，触发订阅消息并写入操作日志。
- Given 审核中订单，When 审核员填写驳回原因并提交，Then 订单转“凭证驳回”，用户端显示原因并允许重新上传。
- Given 已核款订单，When 运营录入快递公司与运单号，Then 订单转“已发货”，用户可查看物流信息并收到通知。
- Given 待凭证或凭证驳回订单，When 用户或后台取消，Then 订单转“已取消”，释放库存并发通知；已核款及之后不可取消。
- Given 常规网络，When 打开首页，Then 首屏在1秒内可交互；When 加购或结算，Then 响应时间<200ms。

## 13. 里程碑规划（建议）

- M0（1周）：PRD确认、信息架构与UI草图。  
- M1（2周）：商品浏览与分类、详情页（SKU选择）、基础后台商品管理。  
- M2（1周）：购物车与下单（无支付）、订单生成与查询。  
- M3（2周）：凭证上传与后台审核流、订阅消息。  
- M4（1周）：发货录入与物流通知、订单完成。  
- M5（1周）：报表统计与操作日志、优化与上线准备。  
- 总计：约8周（可并行与压缩）。

## 14. 风险与假设

- 尺寸与规格不匹配：需提供清晰尺寸对照与床/枕芯适配说明；下单前提醒确认尺寸。  
- 色差与材质体验：以场景实拍与色卡说明降低差异；允许合理退换政策。  
- 库存与补货：多SKU易缺货，需缺货预警与替代推荐。  
- 线下支付时效不可控：在订单详情明确“凭证审核需X个工作日”。  
- 合规与售后：卫生类商品拆封后影响退换，需在详情与协议信息中明确。

## 15. 已决策/默认值（v1.2）

- 待凭证超时阈值：48小时（可配置 `order.pendingVoucherTtlHours`）。
- 取消允许状态：PENDING_VOUCHER、REJECTED；其余状态不可取消。
- 审核SLA：2个工作日内完成初审（可选复核）。
- 物流签收：初版不做自动签收，用户确认或后台标记完成。
- 凭证文件：1–3张，jpg/png/pdf，单张≤5MB，总计≤15MB。

## 16. 附录：术语与状态

- 待凭证：订单创建后等待用户或客服上传付款凭证。  
- 已核款：凭证审核通过。  
- 已发货：运营已录入快递信息并完成发货。  
- 凭证驳回：审核不通过，需用户重新上传。  
- 订阅消息：基于微信订阅消息模板进行触达。

## 17. 技术栈与架构（阿里云 + React/Ant Design Pro）

- 小程序：原生微信小程序（WXML/WXSS/JS）+ TypeScript；Vant Weapp；直传OSS；miniprogram-ci。
- 后台（Web）：React 18 + Ant Design Pro（Umi 4 + Ant Design 5）；Axios；RBAC；ProTable/ProForm。
- 服务端：Node.js 18 + Express/NestJS（视实现）+ Prisma；Redis 7（Tair）+ BullMQ；Swagger；操作日志。
- 存储与基础设施：阿里云 RDS/OSS/CDN/Tair/SLS；HTTPS；Nginx；PM2。

### 数据库栈选择（当前决策）
- 开发/本地与 CI：`PostgreSQL + Prisma`（统一栈；本地使用主机或 Docker；CI 通过 `SUPABASE_DATABASE_URL` 映射为 `DATABASE_URL`）。
- 预发/生产：`PostgreSQL + Prisma + Redis(BullMQ)`（保持一致；推荐 Supabase 托管 Postgres，或 RDS/Cloud SQL 作为备选）。
- 说明：接口与数据模型保持不变；统一使用 Postgres，迁移由 Prisma 管理；生产建议 `sslmode=require` 并监控连接池（PgBouncer）。

## 18. 状态枚举与映射（统一规范）

- 订单状态映射：
  - 待凭证 → `PENDING_VOUCHER`
  - 凭证审核中 → `IN_REVIEW`
  - 凭证驳回 → `REJECTED`
  - 已核款（待发货） → `PAID_CONFIRMED`
  - 已发货 → `SHIPPED`
  - 已完成 → `COMPLETED`
  - 已取消 → `CANCELLED`
- 凭证状态映射：
  - 待审核 → `PENDING`
  - 通过 → `APPROVED`
  - 驳回 → `REJECTED`

## 19. 业务规则（锁库存/超时/取消）

- 锁库存：创建订单时按SKU数量锁定库存；锁定期默认48小时。
- 释放库存：订单取消或锁定期超时自动释放；超时任务由队列定时执行。
- 取消规则：仅 `PENDING_VOUCHER` 与 `REJECTED` 可取消；取消后发送通知并记录审计。
- 审核重试：驳回后允许用户重新上传凭证，最多N次（默认3次）。
- 通知：订单创建、审核结果、发货、完成、取消均触发订阅消息。

## 20. 凭证文件约束（后端与前端一致）

- 数量：1–3张；类型：jpg/png/pdf；单张≤5MB；总计≤15MB。
- 对象键（S3/OSS）：`vouchers/{orderId}/{timestamp}_{rand}_{filename}`；开启生命周期与版本管理。

## 21. 权限规则（RBAC，v1.5）

- 角色：管理员（admin）、审核员（reviewer）、运营（operator）。
- 审核 `/api/audit/:id`：仅 `reviewer/admin` 允许；`operator` 禁止。
- 发货 `/api/ship/:id`：仅 `admin` 允许。
- 凭证预签名 `/api/vouchers/presign`：`operator/admin` 允许。
- 默认：新注册用户无后台权限；后台账号由管理员分配角色。

## 22. 错误码规范（v1.5）

- 通用：`VALIDATION_FAILED`、`UNAUTHORIZED`、`FORBIDDEN`、`NOT_FOUND`、`INTERNAL_ERROR`、`RATE_LIMITED`。
- 订单：`ORDER_STATE_NOT_ALLOWED`、`STOCK_NOT_ENOUGH`。
- 凭证：`VOUCHER_REJECTED`、`VOUCHER_FILE_TYPE_INVALID`、`VOUCHER_FILE_SIZE_EXCEEDED`、`VOUCHER_FILE_COUNT_EXCEEDED`。
 

 

## 23. 变更日志

- v1.5：新增凭证预签名API；统一对象键（S3/OSS）；补充 RBAC 权限规则；统一错误码命名（TYPE_INVALID/SIZE_EXCEEDED/COUNT_EXCEEDED）。
- v1.2：统一状态映射与错误码；明确锁库存/超时/取消规则；补充GWT验收场景；固定凭证文件约束；取消仅允许在待凭证/驳回；去除初版自动物流签收表述。
- v1.1：初版PRD草案。