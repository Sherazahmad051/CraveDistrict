import type { Option, Product } from '../catalog/catalog.models';

export interface PosLine {
  product: Product;
  variant: Option;
  addons: Option[];
  quantity: number;
}
