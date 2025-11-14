import { db as prisma } from '../db/prisma';
import { Product, Sku } from '../models/product';

const db = prisma as any;

function toProduct(row: any): Product | null {
  if (!row) return null;
  const skus: Sku[] = (row.skus || []).map((s: any) => ({
    sku: s.sku,
    spec: s.spec ?? undefined,
    price: Number(s.price),
    stock: Number(s.stock),
    compareAtPrice: s.compareAtPrice != null ? Number(s.compareAtPrice) : undefined,
    barcode: s.barcode ?? undefined,
    images: Array.isArray(s.images) ? (s.images as string[]) : (s.images ? (s.images as any) : undefined),
    attributes: s.attributes ?? undefined,
    weight: s.weight != null ? Number(s.weight) : undefined,
    dimensions: s.dimensions ?? undefined,
    safetyStock: s.safetyStock != null ? Number(s.safetyStock) : undefined,
    leadTimeDays: s.leadTimeDays != null ? Number(s.leadTimeDays) : undefined,
  }));
  return {
    id: row.id,
    name: row.name,
    images: Array.isArray(row.images) ? (row.images as string[]) : (row.images ? (row.images as any) : []),
    mainImage: row.mainImage ?? undefined,
    gallery: Array.isArray(row.gallery) ? (row.gallery as string[]) : (row.gallery ? (row.gallery as any) : undefined),
    videoUrl: row.videoUrl ?? undefined,
    attachments: Array.isArray(row.attachments) ? (row.attachments as string[]) : (row.attachments ? (row.attachments as any) : undefined),
    skus,
    unit: row.unit ?? undefined,
    category: row.category ?? undefined,
    categoryPath: Array.isArray(row.categoryPath) ? (row.categoryPath as string[]) : (row.categoryPath ? (row.categoryPath as any) : undefined),
    subtitle: row.subtitle ?? undefined,
    brand: row.brand ?? undefined,
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : (row.tags ? (row.tags as any) : undefined),
    status: row.status ?? undefined,
    visibility: Array.isArray(row.visibility) ? (row.visibility as string[]) : (row.visibility ? (row.visibility as any) : undefined),
    description: row.description ?? undefined,
    detailHtml: row.detailHtml ?? undefined,
    detailBlocks: Array.isArray(row.detailBlocks) ? (row.detailBlocks as any[]) : (row.detailBlocks ? (row.detailBlocks as any) : undefined),
    slug: row.slug ?? undefined,
    metaTitle: row.metaTitle ?? undefined,
    metaDescription: row.metaDescription ?? undefined,
    weight: row.weight != null ? Number(row.weight) : undefined,
    dimensions: row.dimensions ?? undefined,
    shippingClass: row.shippingClass ?? undefined,
    compareAtPrice: row.compareAtPrice != null ? Number(row.compareAtPrice) : undefined,
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
  } as Product;
}

export const prismaProductRepo = {
  async insert(payload: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<Product> {
    const product = await db.product.create({
      data: {
        id: payload.id ?? undefined,
        name: payload.name,
        images: (payload.images ?? []) as any,
        mainImage: payload.mainImage ?? undefined,
        gallery: (payload.gallery ?? undefined) as any,
        videoUrl: payload.videoUrl ?? undefined,
        attachments: (payload.attachments ?? undefined) as any,
        unit: payload.unit ?? undefined,
        category: payload.category ?? undefined,
        categoryPath: (payload.categoryPath ?? undefined) as any,
        subtitle: payload.subtitle ?? undefined,
        brand: payload.brand ?? undefined,
        tags: (payload.tags ?? undefined) as any,
        status: payload.status ?? undefined,
        visibility: (payload.visibility ?? undefined) as any,
        description: payload.description ?? undefined,
        detailHtml: payload.detailHtml ?? undefined,
        detailBlocks: (payload.detailBlocks ?? undefined) as any,
        slug: payload.slug ?? undefined,
        metaTitle: payload.metaTitle ?? undefined,
        metaDescription: payload.metaDescription ?? undefined,
        weight: payload.weight != null ? Number(payload.weight) : undefined,
        dimensions: (payload.dimensions ?? undefined) as any,
        shippingClass: payload.shippingClass ?? undefined,
        compareAtPrice: payload.compareAtPrice != null ? Number(payload.compareAtPrice) : undefined,
        // skus 由后续 createMany/循环创建
      },
    });
    const pid = product.id as string;
    const skus = (payload.skus || []) as Sku[];
    for (const s of skus) {
      await db.productSku.create({
        data: {
          productId: pid,
          sku: s.sku,
          spec: s.spec ?? undefined,
          price: Number(s.price || 0),
          stock: Number(s.stock || 0),
          compareAtPrice: s.compareAtPrice != null ? Number(s.compareAtPrice) : undefined,
          barcode: s.barcode ?? undefined,
          images: (s.images ?? undefined) as any,
          attributes: (s.attributes ?? undefined) as any,
          weight: s.weight != null ? Number(s.weight) : undefined,
          dimensions: (s.dimensions ?? undefined) as any,
          safetyStock: s.safetyStock != null ? Number(s.safetyStock) : undefined,
          leadTimeDays: s.leadTimeDays != null ? Number(s.leadTimeDays) : undefined,
        },
      });
    }
    const full = await db.product.findUnique({ where: { id: pid }, include: { skus: true } });
    return toProduct(full)!;
  },

  async get(id: string): Promise<Product | null> {
    const row = await db.product.findUnique({ where: { id }, include: { skus: true } });
    return toProduct(row);
  },

  async update(id: string, update: Partial<Omit<Product, 'id'>>): Promise<Product> {
    const row = await db.product.update({
      where: { id },
      data: {
        name: update.name ?? undefined,
        images: (update.images ?? undefined) as any,
        mainImage: update.mainImage ?? undefined,
        gallery: (update.gallery ?? undefined) as any,
        videoUrl: update.videoUrl ?? undefined,
        attachments: (update.attachments ?? undefined) as any,
        unit: update.unit ?? undefined,
        category: update.category ?? undefined,
        categoryPath: (update.categoryPath ?? undefined) as any,
        subtitle: update.subtitle ?? undefined,
        brand: update.brand ?? undefined,
        tags: (update.tags ?? undefined) as any,
        status: update.status ?? undefined,
        visibility: (update.visibility ?? undefined) as any,
        description: update.description ?? undefined,
        detailHtml: update.detailHtml ?? undefined,
        detailBlocks: (update.detailBlocks ?? undefined) as any,
        slug: update.slug ?? undefined,
        metaTitle: update.metaTitle ?? undefined,
        metaDescription: update.metaDescription ?? undefined,
        weight: update.weight != null ? Number(update.weight) : undefined,
        dimensions: (update.dimensions ?? undefined) as any,
        shippingClass: update.shippingClass ?? undefined,
        compareAtPrice: update.compareAtPrice != null ? Number(update.compareAtPrice) : undefined,
      },
      include: { skus: true },
    });
    return toProduct(row)!;
  },

  async delete(id: string): Promise<boolean> {
    try {
      await db.product.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  },

  async list(search?: string, category?: string): Promise<Product[]> {
    const where: any = {};
    
    // 按分类过滤
    if (category && category.trim()) {
      where.category = category.trim();
    }
    
    // 按搜索词过滤（在名称中搜索）
    if (search && search.trim()) {
      where.name = {
        contains: search.trim(),
        mode: 'insensitive'
      };
    }
    
    const rows = await db.product.findMany({ 
      where,
      include: { skus: true },
      orderBy: { createdAt: 'desc' }
    });
    return rows.map((r: any) => toProduct(r)!) as Product[];
  },
};