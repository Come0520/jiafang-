import { jest } from '@jest/globals';

describe('shippingProvider.createWaybill (SF mock)', () => {
  beforeEach(() => {
    jest.resetModules();
    delete process.env.NODE_CONFIG;
  });

  test('defaults to SF provider and returns PDF label', async () => {
    const { shippingProvider } = await import('../src/services/shippingProvider');
    const order = { id: 'O-SF-1' } as any;
    const res = await shippingProvider.createWaybill(order, {});
    expect(res.carrierCode).toBe('SF');
    expect(res.labelFormat).toBe('PDF');
    expect(res.labelUrl).toContain(`/labels/sf/${order.id}/`);
    expect(res.labelUrl.endsWith('.pdf')).toBe(true);
    expect(typeof res.trackingNo).toBe('string');
  });

  test('accepts PNG label format and uses .png extension', async () => {
    const { shippingProvider } = await import('../src/services/shippingProvider');
    const order = { id: 'O-SF-2' } as any;
    const res = await shippingProvider.createWaybill(order, { labelFormat: 'PNG' });
    expect(res.labelFormat).toBe('PNG');
    expect(res.labelUrl.endsWith('.png')).toBe(true);
  });

  test('respects upload.mock.baseUrl from config when provided', async () => {
    process.env.NODE_CONFIG = JSON.stringify({ shipping: { provider: 'sf' }, upload: { mock: { baseUrl: 'https://mock.example.org' } } });
    const { shippingProvider } = await import('../src/services/shippingProvider');
    const order = { id: 'O-SF-3' } as any;
    const res = await shippingProvider.createWaybill(order, {});
    expect(res.labelUrl).toContain('https://mock.example.org/labels/sf/O-SF-3/');
  });

  test('unknown provider falls back to SF path', async () => {
    process.env.NODE_CONFIG = JSON.stringify({ shipping: { provider: 'unknown' } });
    const { shippingProvider } = await import('../src/services/shippingProvider');
    const order = { id: 'O-SF-4' } as any;
    const res = await shippingProvider.createWaybill(order, {});
    expect(res.carrierCode).toBe('SF');
    expect(res.labelUrl).toContain(`/labels/sf/${order.id}/`);
  });
});