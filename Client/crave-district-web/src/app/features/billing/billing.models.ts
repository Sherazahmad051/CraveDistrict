export interface SlipItem {
  name: string;
  variant: string;
  addons: string;
  quantity: number;
  unitPrice?: number;
  lineTotal?: number;
}

export interface SlipPayment {
  id: number;
  method: string;
  tendered: number;
  change: number;
}

export interface Slip {
  restaurant?: string;
  address?: string;
  phone?: string;
  number: string;
  type: string;
  tableNumber: string | null;
  createdAt: string;
  items: SlipItem[];
  subtotal?: number;
  discountCode?: string | null;
  discountAmount?: number;
  tax?: number;
  deliveryFee?: number;
  total?: number;
  payment?: SlipPayment;
}
