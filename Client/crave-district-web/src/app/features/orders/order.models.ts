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

/** Price preview request. `type` accepts the website (`takeaway`/`delivery`) and POS (`DineIn`/`Takeaway`) order types. */
export interface OrderQuoteRequest {
  type: PublicOrderType | PosOrderType;
  lines: OrderLineInput[];
  discountCode?: string | null;
}

/** Server-calculated totals. Charges nothing; placing the order recalculates the same figures. */
export interface OrderQuote {
  subtotal: number;
  discountCode?: string | null;
  discountAmount: number;
  tax: number;
  deliveryFee: number;
  total: number;
}

export interface OrderRowItem {
  name: string;
  variant: string;
  addons: string;
  quantity: number;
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
  /** Line snapshots; the staff order list endpoint includes them. */
  items?: OrderRowItem[];
}

export interface TrackedOrderItem {
  name: string;
  variant: string;
  addons: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface TrackedOrderStatus {
  status: string;
  at: string;
}

export interface TrackedOrder {
  number: string;
  status: string;
  type: string;
  createdAt: string;
  subtotal: number;
  discountCode?: string | null;
  discountAmount: number;
  tax: number;
  deliveryFee: number;
  total: number;
  items: TrackedOrderItem[];
  statusHistory: TrackedOrderStatus[];
}
