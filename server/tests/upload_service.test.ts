import { jest } from '@jest/globals';

// Global virtual mocks for AWS SDK modules used by upload.ts dynamic require
jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn().mockImplementation((_opts: any) => ({})),
  PutObjectCommand: jest.fn().mockImplementation((_opts: any) => ({})),
}), { virtual: true });
jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn(async () => 'https://s3.example.com/presigned'),
}), { virtual: true });

describe('uploadService.presign', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  test('mock provider returns presigned url and headers', async () => {
    process.env.UPLOAD_PROVIDER = 'mock';
    const { uploadService } = await import('../src/services/upload');
    const res = await uploadService.presign({ objectKey: 'vouchers/ORDER-1/a.png', contentType: 'image/png', expiresInSec: 120 });
    expect(typeof res.uploadUrl).toBe('string');
    expect(res.uploadUrl).toContain('https://upload.example.local');
    expect(res.objectKey).toBe('vouchers/ORDER-1/a.png');
    expect(res.headers && res.headers['Content-Type']).toBe('image/png');
    expect(res.expiresAt).toBeGreaterThan(Date.now());
  });

  test('s3 provider throws when missing bucket/region', async () => {
    jest.resetModules();
    process.env.UPLOAD_PROVIDER = 's3';
    // Explicitly null-out bucket/region so presignS3 throws before requiring AWS modules
    process.env.NODE_CONFIG = JSON.stringify({ upload: { provider: 's3', s3: { bucket: null, region: null } } });
    const { uploadService } = await import('../src/services/upload');
    await expect(uploadService.presign({ objectKey: 'a.pdf', contentType: 'application/pdf' })).rejects.toThrow(/bucket\/region/);
  });

  test('s3 provider returns url when configured', async () => {
    jest.resetModules();
    process.env.UPLOAD_PROVIDER = 's3';
    process.env.NODE_CONFIG = JSON.stringify({ upload: { provider: 's3', s3: { bucket: 't-bkt', region: 'us-east-1' } } });
    const { uploadService } = await import('../src/services/upload');
    const res = await uploadService.presign({ objectKey: 'vouchers/O-1/file.pdf', contentType: 'application/pdf', expiresInSec: 180 });
    expect(res.uploadUrl).toContain('https://s3.example.com');
    expect(res.headers && res.headers['Content-Type']).toBe('application/pdf');
    expect(res.objectKey).toBe('vouchers/O-1/file.pdf');
  });

  test('mock provider clamps expiresInSec to minimum 60 seconds', async () => {
    process.env.UPLOAD_PROVIDER = 'mock';
    const { uploadService } = await import('../src/services/upload');
    const res = await uploadService.presign({ objectKey: 'short.png', contentType: 'image/png', expiresInSec: 1 });
    expect(res.uploadUrl).toContain('exp=60');
    expect(res.expiresAt).toBeGreaterThan(Date.now() + 59_000);
  });

  test('s3 provider uses credentials when provided via env', async () => {
    jest.resetModules();
    process.env.UPLOAD_PROVIDER = 's3';
    process.env.NODE_CONFIG = JSON.stringify({ upload: { provider: 's3', s3: { bucket: 'bkt', region: 'us-east-1' } } });
    process.env.AWS_ACCESS_KEY_ID = 'AKIA123';
    process.env.AWS_SECRET_ACCESS_KEY = 'SECRET123';
    const { uploadService } = await import('../src/services/upload');
    await uploadService.presign({ objectKey: 'b.png', contentType: 'image/png' });
    const aws: any = require('@aws-sdk/client-s3');
    expect(aws.S3Client).toHaveBeenCalledWith(expect.objectContaining({ credentials: expect.objectContaining({ accessKeyId: 'AKIA123', secretAccessKey: 'SECRET123' }) }));
  });

  test('env UPLOAD_PROVIDER overrides config provider', async () => {
    jest.resetModules();
    process.env.NODE_CONFIG = JSON.stringify({ upload: { provider: 's3', s3: { bucket: 'bkt', region: 'us-east-1' } } });
    process.env.UPLOAD_PROVIDER = 'mock';
    const { uploadService } = await import('../src/services/upload');
    const res = await uploadService.presign({ objectKey: 'x.txt', contentType: 'text/plain' });
    expect(res.uploadUrl).toContain('https://upload.example.local');
  });
});