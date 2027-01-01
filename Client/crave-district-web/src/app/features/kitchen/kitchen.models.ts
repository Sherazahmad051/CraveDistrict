export type KitchenStatus = 'Confirmed' | 'Preparing' | 'Ready';

export interface KitchenTicketItem {
  name: string;
  variant: string;
  addons: string;
  quantity: number;
}

export interface KitchenTicket {
  number: string;
  status: KitchenStatus;
  type: string;
  tableNumber: string | null;
  createdAt: string;
  items: KitchenTicketItem[];
}
