import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type { Option, Product } from '../catalog/catalog.models';
import { OrderApi } from '../orders/order-api';
import type { PaymentMethod, PosOrderResult } from '../orders/order.models';
import type { PosLine } from './pos.models';

/**
 * Counter ticket state. Root-provided so an unfinished ticket survives staff
 * navigating between Billing and Orders, and repeats the same Idempotency-Key
 * until the ticket changes.
 */
@Injectable({ providedIn: 'root' })
export class PosStore {
  private readonly api = inject(OrderApi);

  readonly lines = signal<PosLine[]>([]);
  readonly order = signal<PosOrderResult | null>(null);
  readonly tableNumber = signal('');
  readonly discountCode = signal('');
  readonly busy = signal(false);
  readonly message = signal('');
  readonly lastPaid = signal('');
  readonly locked = computed(() => this.busy() || !!this.order());

  private key = crypto.randomUUID();

  add(product: Product, variant: Option, addons: Option[]): void {
    this.lines.update(lines => [...lines, { product, variant, addons, quantity: 1 }]);
    this.key = crypto.randomUUID();
    this.message.set('');
  }

  remove(index: number): void {
    this.lines.update(lines => lines.filter((_, i) => i !== index));
    this.key = crypto.randomUUID();
  }

  setDiscount(code: string): void {
    if (code === this.discountCode()) return;
    this.discountCode.set(code);
    this.key = crypto.randomUUID();
  }

  create(): void {
    if (this.locked() || !this.lines().length) return;
    this.busy.set(true);
    const table = this.tableNumber().trim();
    const discount = this.discountCode().trim();
    this.api.placePosOrder({
      type: table ? 'DineIn' : 'Takeaway',
      tableNumber: table || null,
      lines: this.lines().map(line => ({
        productId: Number(line.product.id),
        variantId: Number(line.variant.id),
        addonIds: line.addons.map(addon => Number(addon.id)),
        quantity: line.quantity,
      })),
      discountCode: discount || null,
    }, this.key).subscribe({
      next: order => {
        this.order.set(order);
        this.busy.set(false);
        this.message.set('');
      },
      error: error => this.fail(error),
    });
  }

  pay(method: PaymentMethod, tendered: number): void {
    const order = this.order();
    if (!order || this.busy()) return;
    this.busy.set(true);
    this.api.takePayment(order.number, method, tendered).subscribe({
      next: result => {
        this.reset();
        this.lastPaid.set(order.number);
        this.message.set(`${order.number} paid. Change: Rs. ${result.change}`);
      },
      error: error => this.fail(error),
    });
  }

  reset(): void {
    this.lines.set([]);
    this.order.set(null);
    this.key = crypto.randomUUID();
    this.tableNumber.set('');
    this.discountCode.set('');
    this.busy.set(false);
  }

  private fail(error: HttpErrorResponse): void {
    this.busy.set(false);
    this.message.set(error.status === 401
      ? 'Session expired. Sign in again.'
      : error.error?.detail ?? 'Request failed. Try again.');
  }
}
