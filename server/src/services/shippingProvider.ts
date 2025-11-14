import config from 'config';
import { Order } from '../models/order';

export type WaybillParams = {
  carrier?: 'SF';
  labelFormat?: 'PDF' | 'PNG';
  weight?: number;
  insuredAmount?: number;
};

export type WaybillResult = {
  trackingNo: string;
  labelUrl: string;
  labelFormat: 'PDF' | 'PNG';
  carrierCode: string;
};

function randomSuffix(len = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

async function createWaybillSF(order: Order, params: WaybillParams): Promise<WaybillResult> {
  const labelFormat = params.labelFormat ?? 'PDF';
  const carrierCode = 'SF';
  // 在真实实现中，这里调用顺丰的电子面单接口获取运单号与面单文件
  // 当前以 mock 方式生成一个可追踪的运单号，并返回可下载的面单链接
  const trackingNo = `SF${new Date().getTime()}${randomSuffix(4)}`;

  // 复用上传 mock baseUrl 构造一个稳定的 labelUrl，占位为实际文件地址
  const baseUrl = config.has('upload.mock.baseUrl')
    ? (config.get<string>('upload.mock.baseUrl'))
    : 'https://upload.example.local';
  const ext = labelFormat === 'PDF' ? 'pdf' : 'png';
  const labelUrl = `${baseUrl}/labels/sf/${order.id}/${trackingNo}.${ext}`;

  return { trackingNo, labelUrl, labelFormat, carrierCode };
}

export const shippingProvider = {
  async createWaybill(order: Order, params: WaybillParams): Promise<WaybillResult> {
    const provider = (config.has('shipping.provider')
      ? (config.get<string>('shipping.provider'))
      : 'sf').toLowerCase();
    if (provider === 'sf') {
      return createWaybillSF(order, params);
    }
    // 默认回退到 SF mock
    return createWaybillSF(order, params);
  },
};