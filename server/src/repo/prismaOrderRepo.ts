import { db as prisma } from '../db/prisma';
import { Order } from '../models/order';

// 由于最近新增了关系模型（OrderItem、ProductSku），在 Prisma Client 未重新生成前，临时使用 any 兜底，避免类型错误阻塞开发。
const prismaAny: any = prisma as any;

function toOrder(row: any): Order {
  if (!row) return null as any;
  const items = Array.isArray(row.items)
    ? (row.items as any[]).map((it: any) => ({ sku: String(it.sku), qty: Number(it.qty) }))
    : ([] as any);
  return {
    id: row.id,
    userId: (row as any).userId ?? null,
    items,
    address: row.address,
    state: row.state,
    lockedUntil: row.lockedUntil ? new Date(row.lockedUntil) : null,
    voucherFiles: row.voucherFiles as any,
    auditReason: row.auditReason || undefined,
    shipping: row.shipping as any,
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
  } as Order;
}

export const prismaOrderRepo = {
  async insert(order: Order) {
    // 创建订单主记录
    const row = await prisma.order.create({
      data: ({
        id: order.id,
        userId: order.userId ?? undefined,
        address: order.address,
        state: order.state,
        lockedUntil: order.lockedUntil ?? undefined,
        voucherFiles: (order.voucherFiles ?? undefined) as any,
        auditReason: order.auditReason ?? undefined,
        shipping: (order.shipping ?? undefined) as any,
        createdAt: order.createdAt,
      }) as any,
    });
    // 创建订单项（规范化）
    const pid = row.id as string;
    const items = (order.items || []) as { sku: string; qty: number }[];
    for (const it of items) {
      const sku = String(it.sku);
      const qty = Number(it.qty || 0);
      // 查价（按当前 ProductSku.price，若不存在则记 0）
      let unitPrice = 0;
      try {
        const ps = await prismaAny.productSku.findUnique({ where: { sku } });
        unitPrice = ps ? Number(ps.price || 0) : 0;
      } catch {
        unitPrice = 0;
      }
      await prismaAny.orderItem.create({
        data: {
          orderId: pid,
          sku,
          qty,
          unitPrice,
        },
      });
    }
    // 兼容测试环境下的自定义 finder 结构（prismaAny.finders.order.findUnique）
    const full = (prismaAny.order?.findUnique
      ? await prismaAny.order.findUnique({ where: { id: pid }, include: { items: true } })
      : await prismaAny.finders?.order?.findUnique({ where: { id: pid }, include: { items: true } })) as any;
    return toOrder(full);
  },
  async get(id: string) {
    const row = (prismaAny.order?.findUnique
      ? await prismaAny.order.findUnique({ where: { id }, include: { items: true } })
      : await prismaAny.finders?.order?.findUnique({ where: { id }, include: { items: true } })) as any;
    return row ? toOrder(row) : null;
  },
  async update(order: Order) {
    await prisma.order.update({
      where: { id: order.id },
      data: ({
        userId: order.userId ?? undefined,
        address: order.address,
        state: order.state,
        // 需要显式写入 null 来清除锁定时间（Prisma 中 undefined 表示不更新该字段）
        lockedUntil: order.lockedUntil === null ? null : (order.lockedUntil ?? undefined),
        voucherFiles: (order.voucherFiles ?? undefined) as any,
        auditReason: order.auditReason ?? undefined,
        shipping: (order.shipping ?? undefined) as any,
        // updatedAt由@updatedAt自动更新
      }) as any,
    });
    const full = (prismaAny.order?.findUnique
      ? await prismaAny.order.findUnique({ where: { id: order.id }, include: { items: true } })
      : await prismaAny.finders?.order?.findUnique({ where: { id: order.id }, include: { items: true } })) as any;
    return toOrder(full!);
  },
  async list() {
    const rows = (prismaAny.order?.findMany
      ? await prismaAny.order.findMany({ include: { items: true }, orderBy: { createdAt: 'desc' } })
      : await prismaAny.finders?.order?.findMany({ include: { items: true }, orderBy: { createdAt: 'desc' } })) as any[];
    return rows.map(toOrder);
  },
  async clear() {
    await prisma.order.deleteMany();
  },
};