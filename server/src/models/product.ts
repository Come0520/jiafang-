import { randomUUID } from 'crypto';

export type Dimensions = { length: number; width: number; height: number };

export type Sku = {
  sku: string;
  spec?: string;
  price: number;
  stock: number;
  compareAtPrice?: number;
  barcode?: string;
  images?: string[];
  attributes?: Record<string, string>;
  weight?: number;
  dimensions?: Dimensions;
  safetyStock?: number;
  leadTimeDays?: number;
};

export type DetailBlockImage = { type: 'image'; url: string; alt?: string };
export type DetailBlockText = { type: 'text'; content: string };
export type DetailBlockTable = { type: 'table'; rows: Array<{ label: string; value: string }> };
export type DetailBlockVideo = { type: 'video'; url: string };
export type DetailBlock = DetailBlockImage | DetailBlockText | DetailBlockTable | DetailBlockVideo;

export type Product = {
  id: string;
  name: string;
  images?: string[]; // 兼容旧字段
  mainImage?: string;
  gallery?: string[];
  videoUrl?: string;
  attachments?: string[];
  skus: Sku[];
  unit?: string;
  category?: string;
  categoryPath?: string[];
  subtitle?: string;
  brand?: string;
  tags?: string[];
  status?: 'draft' | 'active' | 'archived';
  visibility?: string[]; // 渠道控制，如 ['web','miniapp']
  description?: string;
  detailHtml?: string;
  detailBlocks?: DetailBlock[];
  slug?: string;
  metaTitle?: string;
  metaDescription?: string;
  weight?: number;
  dimensions?: Dimensions;
  shippingClass?: string;
  compareAtPrice?: number; // 商品级（如统一划线价）；通常以 SKU 为准
  createdAt: Date;
  updatedAt: Date;
};

export function createProduct(payload: {
  id?: string;
  name: string;
  images?: string[];
  mainImage?: string;
  gallery?: string[];
  videoUrl?: string;
  attachments?: string[];
  skus: Sku[];
  unit?: string;
  category?: string;
  categoryPath?: string[];
  subtitle?: string;
  brand?: string;
  tags?: string[];
  status?: 'draft' | 'active' | 'archived';
  visibility?: string[];
  description?: string;
  detailHtml?: string;
  detailBlocks?: DetailBlock[];
  slug?: string;
  metaTitle?: string;
  metaDescription?: string;
  weight?: number;
  dimensions?: Dimensions;
  shippingClass?: string;
  compareAtPrice?: number;
}): Product {
  const id = payload.id && payload.id.length > 0 ? payload.id : `P-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 6)}`;
  const now = new Date();
  return {
    id,
    name: payload.name,
    images: payload.images ?? [],
    mainImage: payload.mainImage ?? (payload.images && payload.images.length > 0 ? payload.images[0] : undefined),
    gallery: payload.gallery ?? [],
    videoUrl: payload.videoUrl ?? undefined,
    attachments: payload.attachments ?? [],
    skus: payload.skus ?? [],
    unit: payload.unit ?? undefined,
    category: payload.category ?? undefined,
    categoryPath: payload.categoryPath ?? undefined,
    subtitle: payload.subtitle ?? undefined,
    brand: payload.brand ?? undefined,
    tags: payload.tags ?? undefined,
    status: payload.status ?? 'active',
    visibility: payload.visibility ?? ['web', 'miniapp'],
    description: payload.description ?? undefined,
    detailHtml: payload.detailHtml ?? undefined,
    detailBlocks: payload.detailBlocks ?? undefined,
    slug: payload.slug ?? undefined,
    metaTitle: payload.metaTitle ?? undefined,
    metaDescription: payload.metaDescription ?? undefined,
    weight: payload.weight ?? undefined,
    dimensions: payload.dimensions ?? undefined,
    shippingClass: payload.shippingClass ?? undefined,
    compareAtPrice: payload.compareAtPrice ?? undefined,
    createdAt: now,
    updatedAt: now,
  };
}