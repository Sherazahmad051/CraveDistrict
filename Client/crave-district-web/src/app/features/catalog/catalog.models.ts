export interface Category {
  slug: string;
  name: string;
}

export interface Option {
  id: string;
  name: string;
  price: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  featured?: boolean;
  variants: Option[];
  addons: Option[];
}
