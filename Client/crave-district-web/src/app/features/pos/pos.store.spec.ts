import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError, type Observable } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../catalog/catalog.models';
import { OrderApi } from '../orders/order-api';
import type {
  PaymentMethod, PaymentResult, PosOrderRequest, PosOrderResult,
} from '../orders/order.models';
import { PosStore } from './pos.store';

const burger: Product = {
  id: '1', slug: 'zinger-burger', name: 'Zinger Burger', description: '', category: 'burgers',
  variants: [{ id: '10', name: 'Regular', price: 450 }, { id: '11', name: 'Large', price: 550 }],
  addons: [{ id: '20', name: 'Extra Cheese', price: 80 }],
};
const regular = burger.variants[0];
const cheese = burger.addons[0];

const placed: PosOrderResult = {
  number: 'CD-270101-ABC', total: 495, subtotal: 550, discountCode: 'SAVE10', discountAmount: 55,
};

type PlacePosFn = (body: PosOrderRequest, key: string) => Observable<PosOrderResult>;
type PayFn = (orderNumber: string, method: PaymentMethod, tendered: number) => Observable<PaymentResult>;

function httpError(status: number, detail?: string): HttpErrorResponse {
  return new HttpErrorResponse({ status, error: detail ? { detail } : null });
}

function setup() {
  const api = {
    placePosOrder: vi.fn<PlacePosFn>(),
    takePayment: vi.fn<PayFn>(),
  };
  TestBed.configureTestingModule({ providers: [{ provide: OrderApi, useValue: api }] });
  const store = TestBed.inject(PosStore);
  return { api, store };
}

describe('PosStore', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('adds counter lines one at a time and clears the message', () => {
    const { store } = setup();
    store.message.set('Request failed. Try again.');

    store.add(burger, regular, [cheese]);

    expect(store.lines()).toHaveLength(1);
    expect(store.lines()[0]).toMatchObject({ product: burger, variant: regular, quantity: 1 });
    expect(store.lines()[0].addons).toEqual([cheese]);
    expect(store.message()).toBe('');

    store.remove(0);
    expect(store.lines()).toEqual([]);
  });

  it('does not create an order for an empty ticket', () => {
    const { api, store } = setup();

    store.create();

    expect(api.placePosOrder).not.toHaveBeenCalled();
    expect(store.busy()).toBe(false);
  });

  it('creates a dine-in order with the ticket, promo code and a fresh key, then locks the ticket', () => {
    const { api, store } = setup();
    api.placePosOrder.mockReturnValue(of(placed));
    store.add(burger, regular, [cheese]);
    store.setDiscount('SAVE10');
    store.tableNumber.set('7');

    store.create();

    expect(api.placePosOrder).toHaveBeenCalledTimes(1);
    const [body, key] = api.placePosOrder.mock.calls[0];
    expect(body).toEqual({
      type: 'DineIn', tableNumber: '7',
      lines: [{ productId: 1, variantId: 10, addonIds: [20], quantity: 1 }],
      discountCode: 'SAVE10',
    });
    expect(key.length).toBeGreaterThanOrEqual(16);
    expect(store.order()).toEqual(placed);
    expect(store.busy()).toBe(false);
    expect(store.locked()).toBe(true);

    store.create();
    expect(api.placePosOrder).toHaveBeenCalledTimes(1);
  });

  it('sends a takeaway order with null table and blank promo when they are not set', () => {
    const { api, store } = setup();
    api.placePosOrder.mockReturnValue(of(placed));
    store.add(burger, regular, []);
    store.setDiscount('   ');

    store.create();

    const [body] = api.placePosOrder.mock.calls[0];
    expect(body).toEqual({
      type: 'Takeaway', tableNumber: null,
      lines: [{ productId: 1, variantId: 10, addonIds: [], quantity: 1 }],
      discountCode: null,
    });
  });

  it('is busy and ignores repeated create calls while the request is in flight', () => {
    const { api, store } = setup();
    const pending = new Subject<PosOrderResult>();
    api.placePosOrder.mockReturnValue(pending);
    store.add(burger, regular, []);

    store.create();
    expect(store.busy()).toBe(true);
    expect(store.locked()).toBe(true);

    store.create();
    expect(api.placePosOrder).toHaveBeenCalledTimes(1);

    pending.next(placed);
    pending.complete();
    expect(store.order()).toEqual(placed);
    expect(store.busy()).toBe(false);
  });

  it('reuses the same key for a retry until the ticket or promo changes', () => {
    const { api, store } = setup();
    api.placePosOrder.mockReturnValue(throwError(() => httpError(500, 'Server busy.')));
    store.add(burger, regular, []);

    store.create();
    const firstKey = api.placePosOrder.mock.calls[0][1];
    expect(store.message()).toBe('Server busy.');
    expect(store.order()).toBeNull();
    expect(store.busy()).toBe(false);

    store.create();
    expect(api.placePosOrder.mock.calls[1][1]).toBe(firstKey);

    store.setDiscount('SAVE10');
    store.setDiscount('SAVE10');
    store.create();
    const promoKey = api.placePosOrder.mock.calls[2][1];
    expect(promoKey).not.toBe(firstKey);
    expect(api.placePosOrder.mock.calls[2][0].discountCode).toBe('SAVE10');

    store.create();
    expect(api.placePosOrder.mock.calls[3][1]).toBe(promoKey);

    store.add(burger, regular, []);
    store.create();
    const addedKey = api.placePosOrder.mock.calls[4][1];
    expect(addedKey).not.toBe(promoKey);

    store.remove(1);
    store.create();
    expect(api.placePosOrder.mock.calls[5][1]).not.toBe(addedKey);
  });

  it('reports 401 as an expired session and falls back when no detail is provided', () => {
    const { api, store } = setup();
    store.add(burger, regular, []);

    api.placePosOrder.mockReturnValue(throwError(() => httpError(401)));
    store.create();
    expect(store.message()).toBe('Session expired. Sign in again.');

    api.placePosOrder.mockReturnValue(throwError(() => httpError(500)));
    store.create();
    expect(store.message()).toBe('Request failed. Try again.');
  });

  it('pays the open order, resets the ticket and remembers the paid order number', () => {
    const { api, store } = setup();
    api.placePosOrder.mockReturnValue(of(placed));
    api.takePayment.mockReturnValue(of({ change: 505 }));
    store.add(burger, regular, []);
    store.setDiscount('SAVE10');
    store.tableNumber.set('3');
    store.create();

    store.pay('Cash', 1000);

    expect(api.takePayment).toHaveBeenCalledWith(placed.number, 'Cash', 1000);
    expect(store.lines()).toEqual([]);
    expect(store.order()).toBeNull();
    expect(store.tableNumber()).toBe('');
    expect(store.discountCode()).toBe('');
    expect(store.busy()).toBe(false);
    expect(store.lastPaid()).toBe(placed.number);
    expect(store.message()).toBe(`${placed.number} paid. Change: Rs. 505`);
  });

  it('keeps the open order and explains a failed payment', () => {
    const { api, store } = setup();
    api.placePosOrder.mockReturnValue(of(placed));
    api.takePayment.mockReturnValue(throwError(() => httpError(409, 'The order is already paid.')));
    store.add(burger, regular, []);
    store.create();

    store.pay('Card', 495);

    expect(store.order()).toEqual(placed);
    expect(store.busy()).toBe(false);
    expect(store.message()).toBe('The order is already paid.');
  });

  it('ignores payment when no order is open and while a payment is in flight', () => {
    const { api, store } = setup();
    store.pay('Cash', 500);
    expect(api.takePayment).not.toHaveBeenCalled();

    api.placePosOrder.mockReturnValue(of(placed));
    store.add(burger, regular, []);
    store.create();

    const pending = new Subject<PaymentResult>();
    api.takePayment.mockReturnValue(pending);
    store.pay('Cash', 495);
    store.pay('Cash', 495);

    expect(api.takePayment).toHaveBeenCalledTimes(1);
    expect(store.busy()).toBe(true);
    pending.next({ change: 0 });
    pending.complete();
    expect(store.order()).toBeNull();
    expect(store.lastPaid()).toBe(placed.number);
  });

  it('reset clears the ticket, table and promo and rotates the key', () => {
    const { api, store } = setup();
    api.placePosOrder.mockReturnValue(throwError(() => httpError(500, 'Server busy.')));
    store.add(burger, regular, []);
    store.setDiscount('SAVE10');
    store.tableNumber.set('5');
    store.create();
    const keyBefore = api.placePosOrder.mock.calls[0][1];

    store.reset();

    expect(store.lines()).toEqual([]);
    expect(store.order()).toBeNull();
    expect(store.tableNumber()).toBe('');
    expect(store.discountCode()).toBe('');
    expect(store.busy()).toBe(false);

    api.placePosOrder.mockReturnValue(of(placed));
    store.add(burger, regular, []);
    store.create();
    expect(api.placePosOrder.mock.calls[1][1]).not.toBe(keyBefore);
  });

  it('edits line quantities within 1-50 and rotates the key on every real change', () => {
    const { api, store } = setup();
    api.placePosOrder.mockReturnValue(throwError(() => httpError(500, 'Server busy.')));
    store.add(burger, regular, []);
    store.create();
    const firstKey = api.placePosOrder.mock.calls[0][1];

    store.setQuantity(0, 3);
    expect(store.lines()[0].quantity).toBe(3);
    expect(store.message()).toBe('');
    store.create();
    expect(api.placePosOrder.mock.calls[1][1]).not.toBe(firstKey);

    // No-op edits keep the key so a retry of the same ticket stays idempotent.
    const key = api.placePosOrder.mock.calls[1][1];
    store.setQuantity(0, 3);
    store.setQuantity(1, 5);
    store.changeQuantity(0, 0);
    store.create();
    expect(api.placePosOrder.mock.calls[2][1]).toBe(key);

    store.changeQuantity(0, 60);
    expect(store.lines()[0].quantity).toBe(50);
    store.changeQuantity(0, -100);
    expect(store.lines()[0].quantity).toBe(1);
  });

  it('changes the table number through the store and rotates the key', () => {
    const { api, store } = setup();
    api.placePosOrder.mockReturnValue(throwError(() => httpError(500, 'Server busy.')));
    store.add(burger, regular, []);
    store.create();
    const firstKey = api.placePosOrder.mock.calls[0][1];

    store.setTable('7');
    store.setTable('7');
    expect(store.tableNumber()).toBe('7');
    store.create();
    expect(api.placePosOrder.mock.calls[1][1]).not.toBe(firstKey);
    expect(api.placePosOrder.mock.calls[1][0]).toMatchObject({ type: 'DineIn', tableNumber: '7' });
  });

  it('ignores ticket edits while an order is open or a request is in flight', () => {
    const { api, store } = setup();
    const pending = new Subject<PosOrderResult>();
    api.placePosOrder.mockReturnValue(pending);
    store.add(burger, regular, []);
    store.create();

    store.add(burger, regular, []);
    store.setQuantity(0, 4);
    store.remove(0);
    store.setTable('9');
    store.setDiscount('SAVE10');
    expect(store.lines()).toHaveLength(1);
    expect(store.lines()[0].quantity).toBe(1);
    expect(store.tableNumber()).toBe('');
    expect(store.discountCode()).toBe('');

    pending.next(placed);
    pending.complete();
    store.setQuantity(0, 4);
    store.remove(0);
    expect(store.lines()[0].quantity).toBe(1);
  });

  it('marks failures and clears the failure flag on the next ticket change', () => {
    const { api, store } = setup();
    api.placePosOrder.mockReturnValue(throwError(() => httpError(500, 'Server busy.')));
    store.add(burger, regular, []);
    store.create();
    expect(store.failed()).toBe(true);

    store.setTable('2');
    expect(store.failed()).toBe(false);
    expect(store.message()).toBe('');
  });

  it('records a card payment without cash change and says so', () => {
    const { api, store } = setup();
    api.placePosOrder.mockReturnValue(of(placed));
    api.takePayment.mockReturnValue(of({ change: 0 }));
    store.add(burger, regular, []);
    store.create();

    store.pay('Card', 0);

    expect(api.takePayment).toHaveBeenCalledWith(placed.number, 'Card', 0);
    expect(store.message()).toBe(`${placed.number} recorded as paid by card.`);
    expect(store.failed()).toBe(false);
    expect(store.lastPaid()).toBe(placed.number);
  });
});
