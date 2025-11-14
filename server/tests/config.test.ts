import config from 'config';

describe('config parameters', () => {
  it('has inventory lock hours set', () => {
    const hours = config.get<number>('inventoryLockHours');
    expect(typeof hours).toBe('number');
    expect(hours).toBeGreaterThanOrEqual(24);
  });

  it('voucher constraints exist', () => {
    const maxFiles = config.get<number>('voucher.maxFiles');
    const maxSizeMB = config.get<number>('voucher.maxSizeMB');
    const allowedTypes = config.get<string[]>('voucher.allowedTypes');
    expect(maxFiles).toBeGreaterThanOrEqual(1);
    expect(maxSizeMB).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(allowedTypes)).toBe(true);
  });
});