import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { OrderApi } from './order-api';
import type { PlaceOrderRequest, PublicOrderType } from './order.models';
import { CartStore } from '../storefront/cart/cart.store';

export interface CheckoutDetails {
  name: string;
  phone: string;
  type: PublicOrderType;
  address: string;
  discountCode?: string | null;
}

/**
 * Placement state for one public checkout. Provided by the Checkout component
 * so each visit starts clean, and reuses the same Idempotency-Key when the
 * same payload is retried after a failure.
 */
@Injectable()
export class OrderStore {
  private readonly api = inject(OrderApi);
  private readonly cart = inject(CartStore);
  private readonly router = inject(Router);

  private readonly sendingState = signal(false);
  private readonly messageState = signal('');
  readonly sending = this.sendingState.asReadonly();
  readonly message = this.messageState.asReadonly();

  private attempt = { body: '', key: '' };

  setMessage(message: string): void {
    this.messageState.set(message);
  }

  resetMessage(): void {
    this.messageState.set('');
  }

  place(details: CheckoutDetails): void {
    if (this.sendingState()) return;

    const body: PlaceOrderRequest = {
      ...details,
      lines: this.cart.items().map(item => ({
        productId: Number(item.product.id),
        variantId: Number(item.variant.id),
        addonIds: item.addons.map(addon => Number(addon.id)),
        quantity: item.quantity,
      })),
    };

    // Retrying the same order reuses the key, so it is not saved twice.
    const json = JSON.stringify(body);
    if (json !== this.attempt.body) this.attempt = { body: json, key: crypto.randomUUID() };

    this.sendingState.set(true);
    this.messageState.set('Sending...');
    this.api.place(body, this.attempt.key).subscribe({
      next: order => {
        this.cart.clear();
        this.sendingState.set(false);
        this.messageState.set('');
        void this.router.navigate(['/track', order.number], { queryParams: { token: order.token } });
      },
      error: (error: HttpErrorResponse) => {
        this.sendingState.set(false);
        this.messageState.set(error.error?.detail ?? 'The order was not confirmed. Please try again.');
      },
    });
  }
}
