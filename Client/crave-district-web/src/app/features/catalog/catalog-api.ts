import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { APP_CONFIG, apiUrl } from '../../core/configuration/app-config';
import type { Category, Option, Product } from './catalog.models';

interface RawOption extends Omit<Option, 'id'> {
  id: string | number;
}

interface RawProduct extends Omit<Product, 'id' | 'variants' | 'addons'> {
  id: string | number;
  variants: RawOption[];
  addons: RawOption[];
}

export const CATEGORIES: Category[] = [
  ['burgers', 'Burgers'], ['pizza', 'Pizza'], ['wraps', 'Shawarma & Wraps'], ['sandwiches', 'Sandwiches'],
  ['chicken', 'Fried Chicken'], ['sides', 'Fries & Sides'], ['snacks', 'Snacks'], ['drinks', 'Drinks'],
  ['shakes', 'Milkshakes'], ['desserts', 'Desserts'], ['deals', 'Deals & Combos'],
].map(([slug, name]) => ({ slug, name }));

/**
 * Public catalogue read model. Loaded once during app initialization and
 * injected by the website, POS terminal and admin category picker.
 */
@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly http = inject(HttpClient);
  categories: Category[] = CATEGORIES;
  products: Product[] = [];

  async load(): Promise<void> {
    try {
      this.categories = await firstValueFrom(this.http.get<Category[]>(apiUrl('/api/v1/categories')));
      const data = await firstValueFrom(
        this.http.get<RawProduct[]>(apiUrl(`/api/v1/products?pageSize=${APP_CONFIG.catalogPageSize}`)),
      );
      const text = (option: RawOption): Option => ({ ...option, id: String(option.id) });
      this.products = data.map(product => ({
        ...product,
        id: String(product.id),
        variants: product.variants.map(text),
        addons: product.addons.map(text),
      }));
    } catch {
      console.error('Menu could not be loaded. Is the API running?');
    }
  }

  bySlug(slug: string): Product | undefined {
    return this.products.find(product => product.slug === slug);
  }

  byId(id: string): Product | undefined {
    return this.products.find(product => product.id === id);
  }
}
