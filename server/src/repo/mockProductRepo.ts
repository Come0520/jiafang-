import { Product, createProduct } from '../models/product';
import mockProducts from '../data/mockProducts';

// 简易内存仓库：用于开发期无数据库时的商品数据读写
let db: Product[] = mockProducts.slice();

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

export const mockProductRepo = {
  async insert(payload: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<Product> {
    const p = createProduct(payload);
    db.unshift(p);
    return clone(p);
  },

  async get(id: string): Promise<Product | null> {
    const p = db.find((x) => x.id === id);
    return p ? clone(p) : null;
  },

  async update(id: string, update: Partial<Omit<Product, 'id'>>): Promise<Product> {
    const idx = db.findIndex((x) => x.id === id);
    if (idx < 0) throw new Error('PRODUCT_NOT_FOUND');
    const current = db[idx];
    const merged: Product = {
      ...current,
      name: update.name ?? current.name,
      images: update.images ?? current.images,
      mainImage: update.mainImage ?? current.mainImage,
      gallery: update.gallery ?? current.gallery,
      videoUrl: update.videoUrl ?? current.videoUrl,
      attachments: update.attachments ?? current.attachments,
      unit: update.unit ?? current.unit,
      category: update.category ?? current.category,
      categoryPath: update.categoryPath ?? current.categoryPath,
      subtitle: update.subtitle ?? current.subtitle,
      brand: update.brand ?? current.brand,
      tags: update.tags ?? current.tags,
      status: update.status ?? current.status,
      visibility: update.visibility ?? current.visibility,
      description: update.description ?? current.description,
      detailHtml: update.detailHtml ?? current.detailHtml,
      detailBlocks: update.detailBlocks ?? current.detailBlocks,
      slug: update.slug ?? current.slug,
      metaTitle: update.metaTitle ?? current.metaTitle,
      metaDescription: update.metaDescription ?? current.metaDescription,
      weight: update.weight ?? current.weight,
      dimensions: update.dimensions ?? current.dimensions,
      shippingClass: update.shippingClass ?? current.shippingClass,
      compareAtPrice: update.compareAtPrice ?? current.compareAtPrice,
      skus: update.skus ?? current.skus,
      updatedAt: new Date(),
    } as Product;
    db[idx] = merged;
    return clone(merged);
  },

  async delete(id: string): Promise<boolean> {
    const before = db.length;
    db = db.filter((x) => x.id !== id);
    return db.length < before;
  },

  async list(search?: string, category?: string): Promise<Product[]> {
    // 新的排在前面，模拟按创建时间倒序
    let filtered = db;
    
    // 按分类过滤
    if (category && category.trim()) {
      filtered = filtered.filter(p => p.category === category.trim());
    }
    
    // 按搜索词过滤（在名称中搜索）
    if (search && search.trim()) {
      const searchLower = search.trim().toLowerCase();
      filtered = filtered.filter(p => 
        p.name && p.name.toLowerCase().includes(searchLower)
      );
    }
    
    return clone(filtered);
  },
};

export default mockProductRepo;