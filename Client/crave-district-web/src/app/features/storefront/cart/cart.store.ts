import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { APP_CONFIG } from '../../../core/configuration/app-config';
import { CatalogApi } from '../../catalog/catalog-api';

export interface CartLine {
  productId: string;
  variantId: string;
  addonIds: string[];
  quantity: number;
}

const STORAGE_KEY = APP_CONFIG.cartStorageKey;
const MAX_QUANTITY = APP_CONFIG.maxLineQuantity;

/** Client-side basket for the public website. Only ids and quantities are stored. */
@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly catalogue = inject(CatalogApi);
  private readonly lines = signal<CartLine[]>(this.load());

  // Prices are looked up, never stored. The server recalculates them when the order is placed.
  readonly items = computed(() => this.lines().flatMap((line, index) => {
    const product = this.catalogue.byId(line.productId);
    const variant = product?.variants.find(v => v.id === line.variantId);
    if (!product || !variant) return [];
    const addons = product.addons.filter(a => line.addonIds.includes(a.id));
    const unit = variant.price + addons.reduce((sum, addon) => sum + addon.price, 0);
    return [{ index, product, variant, addons, quantity: line.quantity, total: unit * line.quantity }];
  }));

  readonly subtotal = computed(() => this.items().reduce((sum, item) => sum + item.total, 0));
  readonly count = computed(() => this.items().reduce((sum, item) => sum + item.quantity, 0));

  constructor() {
    effect(() => {
      const value = JSON.stringify(this.lines());
      try { localStorage.setItem(STORAGE_KEY, value); } catch { /* storage unavailable */ }
    });
  }

  add(line: CartLine): void {
    const id = (candidate: CartLine) => [candidate.productId, candidate.variantId, ...[...candidate.addonIds].sort()].join('|');
    this.lines.update(lines => lines.some(existing => id(existing) === id(line))
      ? lines.map(existing => id(existing) === id(line)
        ? { ...existing, quantity: Math.min(MAX_QUANTITY, existing.quantity + line.quantity) }
        : existing)
      : [...lines, line]);
  }

  clear(): void {
    this.lines.set([]);
  }

  change(index: number, delta: number): void {
    this.lines.update(lines => lines
      .map((line, i) => i === index ? { ...line, quantity: Math.min(MAX_QUANTITY, line.quantity + delta) } : line)
      .filter(line => line.quantity > 0));
  }

  private load(): CartLine[] {
    try {
      const data: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      return Array.isArray(data)
        ? data.filter(line =>
          line && Array.isArray(line.addonIds) &&
          Number.isInteger(line.quantity) && line.quantity > 0 && line.quantity <= MAX_QUANTITY)
        : [];
    } catch {
      return [];
    }
  }
}
