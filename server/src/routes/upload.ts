import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import config from 'config';
import { requireAdmin } from '../middleware/adminAuth';
import { productRepo } from '../repo/productRepo';
import { uploadService } from '../services/upload';

const router = Router();

// Ensure upload directory exists under public/uploads
const uploadDir = path.resolve(process.cwd(), 'public/uploads');
try {
  fs.mkdirSync(uploadDir, { recursive: true });
} catch (_e) {
  // directory may already exist or be inaccessible; ignore to keep handler non-fatal
}

// Basic rate limit for admin upload ops (align with admin ops limiter)
const adminOpsLimiter = (() => {
  try {
  const cfg = (config.has('rateLimitAdminOps')
  ? (config.get<{ windowMs: number; maxRequests: number }>('rateLimitAdminOps'))
  : (config.get<{ windowMs: number; maxRequests: number }>('rateLimit')));
  return rateLimit({ windowMs: cfg.windowMs, limit: cfg.maxRequests, standardHeaders: true, legacyHeaders: false });
  } catch {
    return rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false });
  }
})();

// Configure disk storage; keep original extension, generate unique filename
const storage = multer.diskStorage({
  destination: (_req: any, _file: any, cb: (error: Error | null, destination: string) => void) => cb(null, uploadDir),
  filename: (_req: any, file: any, cb: (error: Error | null, filename: string) => void) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const base = path.basename(file.originalname || 'upload', ext).replace(/[^a-zA-Z0-9_-]/g, '');
    const stamp = Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    cb(null, `${base || 'file'}_${stamp}${ext}`);
  },
});

// 不限制文件大小，交由磁盘与反向代理控制；前端字段区分 image/video
const upload = multer({
  storage,
});

// Single file upload
router.post('/admin/upload', requireAdmin, adminOpsLimiter, upload.single('file'), async (req, res) => {
  const f = (req as any).file as any | undefined;
  if (!f) {
    return res.status(400).json({ code: 'UPLOAD_NO_FILE', message: 'no file provided' });
  }
  const publicUrl = `/uploads/${f.filename}`;
  return res.json({ url: publicUrl, filename: f.filename, size: f.size, mimeType: f.mimetype, originalname: f.originalname });
});

// Multiple files upload
router.post('/admin/upload/batch', requireAdmin, adminOpsLimiter, upload.array('files', 12), async (req, res) => {
  const files = ((req as any).files as any[] | undefined) || [];
  if (!files.length) {
    return res.status(400).json({ code: 'UPLOAD_NO_FILES', message: 'no files provided' });
  }
  const items = files.map((f) => ({ url: `/uploads/${f.filename}`, filename: f.filename, size: f.size, mimeType: f.mimetype, originalname: f.originalname }));
  return res.json({ count: items.length, items });
});

// Presign upload URL for direct client-side PUT (S3/OSS/Mock)
router.post('/admin/upload/presign', requireAdmin, adminOpsLimiter, async (req, res) => {
  try {
    const body = (req.body || {}) as any;
    const objectKey = typeof body.objectKey === 'string' ? body.objectKey : '';
    const contentType = typeof body.contentType === 'string' ? body.contentType : '';
    const expiresInSec = typeof body.expiresInSec === 'number' ? body.expiresInSec : undefined;
    if (!objectKey || !contentType) {
      return res.status(400).json({ code: 'PRESIGN_INVALID_PAYLOAD', message: 'objectKey and contentType required' });
    }
    const presigned = await uploadService.presign({ objectKey, contentType, expiresInSec });
    return res.json(presigned);
  } catch (e: any) {
    const msg = e?.message || 'presign failed';
    return res.status(500).json({ code: 'PRESIGN_FAILED', message: msg });
  }
});

// Delete an uploaded file safely (only if not referenced by any product or SKU)
router.post('/admin/upload/delete', requireAdmin, adminOpsLimiter, async (req, res) => {
  try {
    const body = (req.body || {}) as any;
    const urlInput = typeof body.url === 'string' ? body.url : undefined;
    const filenameInput = typeof body.filename === 'string' ? body.filename : undefined;
    const objectKeyInput = typeof body.objectKey === 'string' ? body.objectKey : undefined;
    let filename = '';
    let url = '';
    let objectKey: string | undefined = objectKeyInput;
    if (urlInput && urlInput.startsWith('/uploads/')) {
      url = urlInput;
      filename = path.basename(urlInput);
    } else if (filenameInput) {
      filename = path.basename(filenameInput);
      url = `/uploads/${filename}`;
    } else if (urlInput) {
      url = urlInput;
      // try map public URL to objectKey via configured publicBaseUrl
      const provider = (process.env.UPLOAD_PROVIDER || (config as any).get?.('upload.provider') || 'mock').toLowerCase();
      if (!objectKey) {
        const s3Base = (config as any).has?.('upload.s3.publicBaseUrl') ? (config as any).get('upload.s3.publicBaseUrl') : process.env.UPLOAD_S3_PUBLIC_BASE_URL;
        const ossBase = (config as any).has?.('upload.oss.publicBaseUrl') ? (config as any).get('upload.oss.publicBaseUrl') : process.env.OSS_PUBLIC_BASE_URL;
        const base = provider === 's3' ? s3Base : provider === 'oss' ? ossBase : '';
        if (base && typeof base === 'string' && url.startsWith(String(base))) {
          objectKey = url.slice(String(base).length).replace(/^\//, '');
        }
      }
      if (!objectKey) {
        return res.status(400).json({ code: 'DELETE_INVALID_PAYLOAD', message: 'objectKey required for remote delete' });
      }
    }
    // Reference check across products and SKUs
    const products = await productRepo.list();
    const refs: Array<{ id: string; field: string; sku?: string }> = [];
    for (const p of products) {
      const pid = p.id;
      const pushRef = (field: string, sku?: string) => refs.push({ id: pid, field, sku });
      if (p.mainImage === url) pushRef('mainImage');
      if (p.videoUrl === url) pushRef('videoUrl');
      const arrFields: Array<{ name: string; values?: string[] }> = [
        { name: 'images', values: p.images || [] },
        { name: 'gallery', values: p.gallery || [] },
        { name: 'attachments', values: p.attachments || [] },
      ];
      for (const f of arrFields) {
        if ((f.values || []).includes(url)) pushRef(f.name);
      }
      // detailBlocks: image/video url
      const blocks = Array.isArray(p.detailBlocks) ? p.detailBlocks : [];
      for (const b of blocks as any[]) {
        if (b && typeof b === 'object') {
          if ((b.type === 'image' || b.type === 'video') && b.url === url) pushRef(`detailBlocks:${b.type}`);
        }
      }
      // SKUs images
      for (const s of (p.skus || [])) {
        const imgs = Array.isArray(s.images) ? s.images : [];
        if (imgs.includes(url)) pushRef('sku.images', s.sku);
      }
    }
    if (refs.length > 0) {
      return res.status(409).json({ code: 'FILE_IN_USE', message: 'file is referenced by products', refs });
    }

    // Local or remote delete
    if (url.startsWith('/uploads/')) {
      const targetPath = path.resolve(uploadDir, filename);
      if (!targetPath.startsWith(uploadDir)) {
        return res.status(400).json({ code: 'DELETE_PATH_INVALID', message: 'invalid path' });
      }
      try {
        await fs.promises.unlink(targetPath);
        return res.json({ deleted: true, url });
      } catch (e: any) {
        if (e && e.code === 'ENOENT') {
          return res.status(404).json({ code: 'FILE_NOT_FOUND', message: 'file not found' });
        }
        return res.status(500).json({ code: 'DELETE_FAILED', message: 'delete failed' });
      }
    } else {
      try {
        if (!objectKey) return res.status(400).json({ code: 'DELETE_INVALID_PAYLOAD', message: 'objectKey missing' });
        await uploadService.deleteObject(objectKey);
        return res.json({ deleted: true, url, objectKey });
      } catch (_e) {
        return res.status(500).json({ code: 'DELETE_FAILED', message: 'remote delete failed' });
      }
    }
  } catch (_e) {
    // unexpected error during delete handler
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'delete handler error' });
  }
});

// Cleanup: delete all files in /uploads not referenced by any product/SKU/detailBlocks
router.post('/admin/upload/cleanup', requireAdmin, adminOpsLimiter, async (_req, res) => {
  try {
    const products = await productRepo.list();
    const referenced = new Set<string>();
    const push = (u?: string) => { if (u && u.startsWith('/uploads/')) referenced.add(u); };
    for (const p of products) {
      push(p.mainImage);
      push(p.videoUrl);
      (p.images || []).forEach(push);
      (p.gallery || []).forEach(push);
      (p.attachments || []).forEach(push);
      const blocks = Array.isArray(p.detailBlocks) ? p.detailBlocks : [];
      for (const b of blocks as any[]) {
        if (b && typeof b === 'object') {
          if ((b.type === 'image' || b.type === 'video') && typeof b.url === 'string') push(b.url);
        }
      }
      for (const s of (p.skus || [])) {
        const imgs = Array.isArray(s.images) ? s.images : [];
        imgs.forEach(push);
      }
    }
    const files = await fs.promises.readdir(uploadDir);
    const deleted: string[] = [];
    const kept: string[] = [];
    for (const f of files) {
      // skip directories
      const full = path.resolve(uploadDir, f);
      const stat = await fs.promises.lstat(full).catch(() => null);
      if (!stat || !stat.isFile()) continue;
      const url = `/uploads/${f}`;
      if (referenced.has(url)) { kept.push(url); continue; }
      try {
        await fs.promises.unlink(full);
        deleted.push(url);
      } catch (_e) {
        // ignore individual file unlink errors during cleanup
      }
    }
    return res.json({ deletedCount: deleted.length, keptCount: kept.length, deleted, kept });
  } catch {
    return res.status(500).json({ code: 'CLEANUP_FAILED', message: 'cleanup error' });
  }
});

export default router;
