import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject, of, throwError, type Observable } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrderApi } from './order-api';
import type { PlaceOrderRequest, PlacedOrder } from './order.models';
import { OrderStore, type CheckoutDetails } from './order.store';
import { CartStore } from '../storefront/cart/cart.store';

interface FakeCartLine {
  product: { id: string };
  variant: { id: string };
  addons: { id: string }[];
  quantity: number;
}

const details: CheckoutDetails = {
  name: 'Ali', phone: '03001234567', type: 'takeaway', address: '', discountCode: 'SAVE10',
};
const placed: PlacedOrder = { number: 'CD-270101-0001', token: 'secret-token', total: 954 };

type PlaceFn = (body: PlaceOrderRequest, key: string) => Observable<PlacedOrder>;
type NavigateFn = (commands: unknown[], extras?: unknown) => Promise<boolean>;

function failure(status: number, detail?: string): HttpErrorResponse {
  return new HttpErrorResponse({ status, error: detail ? { detail } : null });
}

function setup() {
  const lines = signal<FakeCartLine[]>([
    { product: { id: '1' }, variant: { id: '10' }, addons: [{ id: '20' }, { id: '21' }], quantity: 2 },
  ]);
  const clear = vi.fn(() => lines.set([]));
  const cart = { items: lines, clear };
  const place = vi.fn<PlaceFn>();
  const navigate = vi.fn<NavigateFn>(() => Promise.resolve(true));

  TestBed.configureTestingModule({
    providers: [
      OrderStore,
      { provide: OrderApi, useValue: { place } },
      { provide: CartStore, useValue: cart },
      { provide: Router, useValue: { navigate } },
    ],
  });

  return { store: TestBed.inject(OrderStore), place, navigate, clear, lines };
}

describe('OrderStore', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('places the cart lines with numeric ids and the checkout details', () => {
    const { store, place, navigate, clear } = setup();
    place.mockReturnValue(of(placed));

    store.place(details);

    expect(place).toHaveBeenCalledTimes(1);
    const [body, key] = place.mock.calls[0];
    expect(body).toEqual({
      name: 'Ali', phone: '03001234567', type: 'takeaway', address: '', discountCode: 'SAVE10',
      lines: [{ productId: 1, variantId: 10, addonIds: [20, 21], quantity: 2 }],
    });
    expect(key.length).toBeGreaterThanOrEqual(16);
    expect(clear).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/track', 'CD-270101-0001'], { queryParams: { token: 'secret-token' } });
    expect(store.sending()).toBe(false);
    expect(store.message()).toBe('');
  });

  it('shows Sending while the request is in flight and ignores a second submit', () => {
    const { store, place, navigate, clear } = setup();
    const pending = new Subject<PlacedOrder>();
    place.mockReturnValue(pending);

    store.place(details);

    expect(store.sending()).toBe(true);
    expect(store.message()).toBe('Sending...');

    store.place(details);
    expect(place).toHaveBeenCalledTimes(1);

    pending.next(placed);
    pending.complete();
    expect(store.sending()).toBe(false);
    expect(store.message()).toBe('');
    expect(clear).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('reuses the idempotency key for an identical retry and keeps the cart on failure', () => {
    const { store, place, navigate, clear } = setup();
    place.mockReturnValueOnce(throwError(() => failure(503)));
    place.mockReturnValueOnce(of(placed));

    store.place(details);

    const firstKey = place.mock.calls[0][1];
    expect(store.sending()).toBe(false);
    expect(store.message()).toBe('The order was not confirmed. Please try again.');
    expect(clear).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();

    store.place(details);

    expect(place.mock.calls[1][1]).toBe(firstKey);
    expect(clear).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('shows the API detail when placement fails validation', () => {
    const { store, place, clear } = setup();
    place.mockReturnValue(throwError(() => failure(400, 'Promo code not found.')));

    store.place(details);

    expect(store.message()).toBe('Promo code not found.');
    expect(store.sending()).toBe(false);
    expect(clear).not.toHaveBeenCalled();
  });

  it('rotates the key when the details or cart lines change', () => {
    const { store, place, lines } = setup();
    place.mockReturnValue(throwError(() => failure(503)));

    store.place(details);
    const firstKey = place.mock.calls[0][1];

    store.place({ ...details, discountCode: 'SAVE20' });
    const promoKey = place.mock.calls[1][1];
    expect(promoKey).not.toBe(firstKey);

    store.place({ ...details, discountCode: 'SAVE20' });
    expect(place.mock.calls[2][1]).toBe(promoKey);

    lines.update(items => items.map(item => ({ ...item, quantity: 3 })));
    store.place({ ...details, discountCode: 'SAVE20' });
    expect(place.mock.calls[3][1]).not.toBe(promoKey);

    store.place({ ...details, phone: '03112345678', discountCode: 'SAVE20' });
    expect(place.mock.calls[4][1]).not.toBe(place.mock.calls[3][1]);
  });

  it('sets and clears an inline message', () => {
    const { store } = setup();

    store.setMessage('Check the phone number.');
    expect(store.message()).toBe('Check the phone number.');

    store.resetMessage();
    expect(store.message()).toBe('');
  });
});
