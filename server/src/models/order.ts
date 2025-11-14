import { OrderState } from '../enums/status';
import { randomUUID } from 'crypto';

export type OrderItem = {
  sku: string;
  qty: number;
};

export type VoucherFile = {
  mimeType: string;
  sizeMB: number;
  url?: string;
};

export type ShippingInfo = {
  carrier: string;
  trackingNo: string;
  carrierCode?: string;
  labelUrl?: string;
  labelFormat?: 'PDF' | 'PNG';
  weight?: number;
  insuredAmount?: number;
  recipientName?: string;
  recipientPhone?: string;
};

export type Order = {
  id: string;
  userId?: string | null;
  items: OrderItem[];
  address: string;
  state: OrderState;
  lockedUntil: Date | null;
  voucherFiles?: VoucherFile[];
  auditReason?: string;
  shipping?: ShippingInfo;
  createdAt: Date;
  updatedAt: Date;
};

export function createOrder(payload: {
  items: OrderItem[];
  address: string;
  lockHours: number;
  userId?: string | null;
}): Order {
  const id = randomUUID();
  const now = new Date();
  const lockedUntil = new Date(now.getTime() + payload.lockHours * 3600 * 1000);
  return {
    id,
    userId: payload.userId ?? null,
    items: payload.items,
    address: payload.address,
    state: OrderState.PENDING_VOUCHER,
    lockedUntil,
    createdAt: now,
    updatedAt: now,
  };
}
