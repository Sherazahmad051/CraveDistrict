import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { APP_CONFIG } from '../../core/configuration/app-config';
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
  /** True when `message` reports a failed request, so the screen can announce it as an alert. */
  readonly failed = signal(false);
  readonly lastPaid = signal('');
  readonly locked = computed(() => this.busy() || !!this.order());

  private key = crypto.randomUUID();

  add(product: Product, variant: Option, addons: Option[]): void {
    if (this.locked()) return;
    this.lines.update(lines => [...lines, { product, variant, addons, quantity: 1 }]);
    this.touch();
  }

  remove(index: number): void {
    if (this.locked()) return;
    this.lines.update(lines => lines.filter((_, i) => i !== index));
    this.touch();
  }

  /** Sets a line's quantity, clamped to 1–50 like the server's line limit. */
  setQuantity(index: number, quantity: number): void {
    if (this.locked()) return;
    const line = this.lines()[index];
    if (!line || !Number.isFinite(quantity)) return;
    const next = Math.min(APP_CONFIG.maxLineQuantity, Math.max(1, Math.trunc(quantity)));
    if (next === line.quantity) return;
    this.lines.update(lines => lines.map((item, i) => (i === index ? { ...item, quantity: next } : item)));
    this.touch();
  }

  changeQuantity(index: number, delta: number): void {
    const line = this.lines()[index];
    if (line) this.setQuantity(index, line.quantity + delta);
  }

  setTable(table: string): void {
    if (this.locked() || table === this.tableNumber()) return;
    this.tableNumber.set(table);
    this.touch();
  }

  setDiscount(code: string): void {
    if (this.locked() || code === this.discountCode()) return;
    this.discountCode.set(code);
    this.touch();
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
        this.failed.set(false);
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
        this.message.set(method === 'Card'
          ? `${order.number} recorded as paid by card.`
          : `${order.number} paid. Change: Rs. ${result.change}`);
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
    this.failed.set(false);
  }

  /** Any change to the ticket content clears the last message and rotates the Idempotency-Key. */
  private touch(): void {
    this.key = crypto.randomUUID();
    this.message.set('');
    this.failed.set(false);
  }

  private fail(error: HttpErrorResponse): void {
    this.busy.set(false);
    this.failed.set(true);
    this.message.set(error.status === 401
      ? 'Session expired. Sign in again.'
      : error.error?.detail ?? 'Request failed. Try again.');
  }
}
