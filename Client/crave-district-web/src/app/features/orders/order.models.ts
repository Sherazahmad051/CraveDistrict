export type PublicOrderType = 'takeaway' | 'delivery';
export type PosOrderType = 'DineIn' | 'Takeaway';
export type PaymentMethod = 'Cash' | 'Card';

export interface OrderLineInput {
  productId: number;
  variantId: number;
  addonIds: number[];
  quantity: number;
}

export interface PlaceOrderRequest {
  type: PublicOrderType;
  name: string;
  phone: string;
  address: string;
  lines: OrderLineInput[];
}

export interface PosOrderRequest {
  type: PosOrderType;
  tableNumber: string | null;
  lines: OrderLineInput[];
}

export interface PlacedOrder {
  number: string;
  token: string;
}

export interface PosOrderResult {
  number: string;
  total: number;
}

export interface PaymentResult {
  change: number;
}

export interface OrderRow {
  number: string;
  status: string;
  total: number;
  paid: boolean;
}

export interface TrackedOrder {
  status: string;
  total: number;
}
