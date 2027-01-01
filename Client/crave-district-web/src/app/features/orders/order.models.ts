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
  discountCode?: string | null;
}

export interface PosOrderRequest {
  type: PosOrderType;
  tableNumber: string | null;
  lines: OrderLineInput[];
  discountCode?: string | null;
}

export interface PlacedOrder {
  number: string;
  token: string;
  subtotal?: number;
  discountCode?: string | null;
  discountAmount?: number;
  total?: number;
}

export interface PosOrderResult {
  number: string;
  total: number;
  subtotal?: number;
  discountCode?: string | null;
  discountAmount?: number;
}

export interface PaymentResult {
  change: number;
}

export interface OrderRow {
  number: string;
  status: string;
  type?: string;
  createdAt?: string;
  subtotal?: number;
  discountCode?: string | null;
  discountAmount?: number;
  total: number;
  paid: boolean;
}

export interface TrackedOrder {
  status: string;
  subtotal?: number;
  discountCode?: string | null;
  discountAmount?: number;
  total: number;
}
