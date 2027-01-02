import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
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

export type CatalogStatus = 'idle' | 'loading' | 'ready' | 'error';

const toOption = (option: RawOption): Option => ({ ...option, id: String(option.id) });

const toProduct = (product: RawProduct): Product => ({
  ...product,
  id: String(product.id),
  variants: product.variants.map(toOption),
  addons: product.addons.map(toOption),
});

/**
 * Public catalogue read model. Loaded once during app initialization (with loading / error /
 * retry state) and injected by the website, POS terminal and admin category picker. Extra pages
 * are fetched on demand through `loadMore()`.
 */
@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly http = inject(HttpClient);
  private readonly pageSize = APP_CONFIG.catalogPageSize;

  private readonly categoryState = signal<Category[]>([]);
  private readonly productState = signal<Product[]>([]);
  private readonly statusState = signal<CatalogStatus>('idle');
  private readonly errorState = signal('');
  private readonly loadMoreState = signal(false);
  private readonly loadMoreErrorState = signal('');
  private readonly hasMoreState = signal(false);
  private page = 1;
  private requestToken = 0;

  readonly categories = this.categoryState.asReadonly();
  readonly products = this.productState.asReadonly();
  readonly status = this.statusState.asReadonly();
  readonly error = this.errorState.asReadonly();
  readonly loadingMore = this.loadMoreState.asReadonly();
  readonly loadMoreError = this.loadMoreErrorState.asReadonly();
  readonly hasMore = this.hasMoreState.asReadonly();

  /** Loads (or reloads) the first page of categories and products. Never throws; inspect `status()`. */
  async load(): Promise<void> {
    const token = ++this.requestToken;
    this.statusState.set('loading');
    this.errorState.set('');
    this.loadMoreErrorState.set('');
    try {
      const [categories, data] = await Promise.all([
        firstValueFrom(this.http.get<Category[]>(apiUrl('/api/v1/categories'))),
        firstValueFrom(this.http.get<RawProduct[]>(apiUrl(`/api/v1/products?pageSize=${this.pageSize}`))),
      ]);
      if (token !== this.requestToken) return;
      this.categoryState.set(categories);
      this.productState.set(data.map(toProduct));
      this.page = 1;
      this.hasMoreState.set(data.length >= this.pageSize);
      this.statusState.set('ready');
    } catch {
      if (token !== this.requestToken) return;
      this.statusState.set('error');
      this.errorState.set('The menu could not be loaded. Check your connection and try again.');
    }
  }

  /** Retries the initial load after a failure. */
  retry(): Promise<void> {
    return this.load();
  }

  /** Fetches the next page of products and appends it. Does nothing when there is nothing more to load. */
  async loadMore(): Promise<void> {
    if (this.statusState() !== 'ready' || this.loadMoreState() || !this.hasMoreState()) return;
    const nextPage = this.page + 1;
    this.loadMoreState.set(true);
    this.loadMoreErrorState.set('');
    try {
      const data = await firstValueFrom(
        this.http.get<RawProduct[]>(apiUrl(`/api/v1/products?page=${nextPage}&pageSize=${this.pageSize}`)),
      );
      const incoming = data.map(toProduct);
      this.productState.update(current => {
        const seen = new Set(current.map(product => product.id));
        return [...current, ...incoming.filter(product => !seen.has(product.id))];
      });
      this.page = nextPage;
      this.hasMoreState.set(data.length >= this.pageSize);
    } catch {
      this.loadMoreErrorState.set('More dishes could not be loaded. Try again.');
    } finally {
      this.loadMoreState.set(false);
    }
  }

  bySlug(slug: string): Product | undefined {
    return this.productState().find(product => product.slug === slug);
  }

  byId(id: string): Product | undefined {
    return this.productState().find(product => product.id === id);
  }

  categoryName(slug: string): string {
    return this.categoryState().find(category => category.slug === slug)?.name ?? slug;
  }
}
