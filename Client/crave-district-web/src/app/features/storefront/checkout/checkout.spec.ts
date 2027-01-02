import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Subject, of, throwError, type Observable } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DiscountApi } from '../../discounts/discount-api';
import type { DiscountValidation } from '../../discounts/discount.models';
import { OrderApi } from '../../orders/order-api';
import type { OrderQuote, OrderQuoteRequest, PlaceOrderRequest, PlacedOrder } from '../../orders/order.models';
import { CartStore } from '../cart/cart.store';
import { Checkout } from './checkout';

interface FakeLine {
  index: number;
  product: { id: string; name: string; slug: string };
  variant: { id: string; name: string };
  addons: { id: string; name: string; price: number }[];
  quantity: number;
  total: number;
}

type QuoteFn = (body: OrderQuoteRequest) => Observable<OrderQuote>;
type ValidateFn = (code: string, subtotal: number) => Observable<DiscountValidation>;
type PlaceFn = (body: PlaceOrderRequest, key: string) => Observable<PlacedOrder>;

function quote(overrides: Partial<OrderQuote> = {}): OrderQuote {
  return { subtotal: 900, discountCode: null, discountAmount: 0, tax: 0, deliveryFee: 0, total: 900, ...overrides };
}

describe('Checkout', () => {
  const lines = signal<FakeLine[]>([
    {
      index: 0,
      product: { id: '1', name: 'Zinger Burger', slug: 'zinger-burger' },
      variant: { id: '10', name: 'Regular' },
      addons: [{ id: '100', name: 'Extra Cheese', price: 80 }],
      quantity: 2,
      total: 1060,
    },
  ]);
  const clear = vi.fn(() => lines.set([]));
  const cart = {
    items: lines,
    count: () => lines().reduce((sum, line) => sum + line.quantity, 0),
    subtotal: () => lines().reduce((sum, line) => sum + line.total, 0),
    clear,
  };

  let quoteApi: ReturnType<typeof vi.fn<QuoteFn>>;
  let validateApi: ReturnType<typeof vi.fn<ValidateFn>>;
  let placeApi: ReturnType<typeof vi.fn<PlaceFn>>;
  let navigate: ReturnType<typeof vi.fn>;
  let fixture: ComponentFixture<Checkout>;

  beforeEach(() => {
    lines.set([{
      index: 0,
      product: { id: '1', name: 'Zinger Burger', slug: 'zinger-burger' },
      variant: { id: '10', name: 'Regular' },
      addons: [{ id: '100', name: 'Extra Cheese', price: 80 }],
      quantity: 2,
      total: 1060,
    }]);
    quoteApi = vi.fn<QuoteFn>(() => of(quote()));
    validateApi = vi.fn<ValidateFn>();
    placeApi = vi.fn<PlaceFn>();
    navigate = vi.fn(() => Promise.resolve(true));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [Checkout],
      providers: [
        provideRouter([]),
        { provide: OrderApi, useValue: { quote: quoteApi, place: placeApi } },
        { provide: DiscountApi, useValue: { validate: validateApi } },
        { provide: CartStore, useValue: cart },
        { provide: Router, useValue: { navigate } },
      ],
    });
    fixture = TestBed.createComponent(Checkout);
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
  });

  function form(): HTMLFormElement {
    return fixture.nativeElement.querySelector('form') as HTMLFormElement;
  }

  function input(id: string): HTMLInputElement {
    return fixture.nativeElement.querySelector(`#${id}`) as HTMLInputElement;
  }

  function submit(): void {
    form().dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  it('requests a server quote for the cart and shows the calculated totals', () => {
    expect(quoteApi).toHaveBeenCalledTimes(1);
    expect(quoteApi.mock.calls[0][0]).toEqual({
      type: 'takeaway',
      discountCode: null,
      lines: [{ productId: 1, variantId: 10, addonIds: [100], quantity: 2 }],
    });
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Zinger Burger');
    expect(text).toContain('Extra Cheese');
    expect(text).toContain('Rs. 900');
  });

  it('shows inline field errors on submit and does not place an incomplete order', () => {
    submit();

    const alerts = Array.from(fixture.nativeElement.querySelectorAll('[role="alert"]')) as HTMLElement[];
    expect(alerts.map(alert => alert.textContent?.trim())).toEqual(['Enter your name.', 'Enter your mobile number.']);
    expect(input('checkout-name').getAttribute('aria-invalid')).toBe('true');
    expect(input('checkout-name').getAttribute('aria-describedby')).toBe('checkout-name-error');
    expect(placeApi).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();

    // Typing clears the error once the field becomes valid.
    fixture.componentInstance['form'].controls.name.setValue('Ali');
    fixture.detectChanges();
    const remaining = Array.from(fixture.nativeElement.querySelectorAll('[role="alert"]')) as HTMLElement[];
    expect(remaining.map(alert => alert.textContent?.trim())).toEqual(['Enter your mobile number.']);
  });

  it('requires an address when Delivery is selected and re-quotes with the delivery type', () => {
    fixture.componentInstance['form'].controls.type.setValue('delivery');
    TestBed.tick();
    fixture.detectChanges();

    expect(quoteApi).toHaveBeenCalledTimes(2);
    expect(quoteApi.mock.calls[1][0].type).toBe('delivery');
    expect(fixture.nativeElement.querySelector('#checkout-address')).not.toBeNull();

    fixture.componentInstance['form'].controls.name.setValue('Ali');
    fixture.componentInstance['form'].controls.phone.setValue('03001234567');
    submit();

    const alerts = Array.from(fixture.nativeElement.querySelectorAll('[role="alert"]')) as HTMLElement[];
    expect(alerts.map(alert => alert.textContent?.trim())).toContain('Enter the delivery address.');
    expect(placeApi).not.toHaveBeenCalled();
  });

  it('places a valid order with the checkout details and disables the button while sending', () => {
    const pending = new Subject<PlacedOrder>();
    placeApi.mockReturnValue(pending);
    fixture.componentInstance['form'].patchValue({ name: ' Ali ', phone: '03001234567' });

    submit();

    expect(placeApi).toHaveBeenCalledTimes(1);
    expect(placeApi.mock.calls[0][0]).toEqual({
      name: 'Ali', phone: '03001234567', type: 'takeaway', address: '', discountCode: null,
      lines: [{ productId: 1, variantId: 10, addonIds: [100], quantity: 2 }],
    });
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.textContent?.trim()).toBe('Placing order...');
    expect(button.getAttribute('aria-busy')).toBe('true');

    // A second submit while sending is ignored.
    submit();
    expect(placeApi).toHaveBeenCalledTimes(1);

    pending.next({ number: 'CD-270102-0001', token: 'secret-token' });
    pending.complete();
    expect(clear).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/track', 'CD-270102-0001'], { queryParams: { token: 'secret-token' } });
  });

  it('applies a promo code, shows the discount and re-quotes with the code', () => {
    validateApi.mockReturnValue(of({ valid: true, code: 'SAVE10', discountAmount: 90, newTotal: 810, message: null }));
    const promotion = fixture.nativeElement.querySelector('#promo') as HTMLInputElement;
    promotion.value = 'save10';
    const apply = Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'))
      .find(button => button.textContent?.trim() === 'Apply')!;
    apply.click();
    TestBed.tick();
    fixture.detectChanges();

    expect(validateApi).toHaveBeenCalledWith('save10', 1060);
    expect(quoteApi).toHaveBeenLastCalledWith(expect.objectContaining({ discountCode: 'SAVE10' }));
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('SAVE10 applied — Rs. 90 off.');
  });

  it('shows a skeleton while the quote is loading and explains a failed preview without blocking the order', () => {
    const pending = new Subject<OrderQuote>();
    quoteApi.mockReturnValue(pending);
    fixture = TestBed.createComponent(Checkout);
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.cd-skeleton').length).toBeGreaterThan(0);
    expect(fixture.nativeElement.textContent).toContain('Calculating your total');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [Checkout],
      providers: [
        provideRouter([]),
        { provide: OrderApi, useValue: { quote: vi.fn(() => throwError(() => new Error('offline'))), place: placeApi } },
        { provide: DiscountApi, useValue: { validate: validateApi } },
        { provide: CartStore, useValue: cart },
        { provide: Router, useValue: { navigate } },
      ],
    });
    const failing = TestBed.createComponent(Checkout);
    failing.detectChanges();
    TestBed.tick();
    failing.detectChanges();

    expect(failing.nativeElement.textContent).toContain('We could not calculate your total right now');
    const button = failing.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(button.disabled).toBe(false);
  });
});
