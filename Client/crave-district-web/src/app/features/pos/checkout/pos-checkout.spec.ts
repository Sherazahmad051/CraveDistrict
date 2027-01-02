import { HttpErrorResponse } from '@angular/common/http';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { Subject, of, throwError, type Observable } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../catalog/catalog.models';
import { OrderApi } from '../../orders/order-api';
import type {
  OrderQuote, OrderQuoteRequest, PosOrderRequest, PosOrderResult,
} from '../../orders/order.models';
import { PosStore } from '../pos.store';
import { PosCheckout } from './pos-checkout';

const burger: Product = {
  id: '1', slug: 'zinger-burger', name: 'Zinger Burger', description: '', category: 'burgers',
  variants: [{ id: '10', name: 'Regular', price: 450 }, { id: '11', name: 'Large', price: 550 }],
  addons: [{ id: '20', name: 'Extra Cheese', price: 80 }],
};

type QuoteFn = (body: OrderQuoteRequest) => Observable<OrderQuote>;
type PlaceFn = (body: PosOrderRequest, key: string) => Observable<PosOrderResult>;

function quote(overrides: Partial<OrderQuote> = {}): OrderQuote {
  return { subtotal: 450, discountCode: null, discountAmount: 0, tax: 72, deliveryFee: 0, total: 522, ...overrides };
}

/** Longer than the 250 ms quote debounce. */
const waitForQuote = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 320));

describe('PosCheckout', () => {
  let store: PosStore;
  let fixture: ComponentFixture<PosCheckout>;
  let quoteApi: ReturnType<typeof vi.fn<QuoteFn>>;
  let placeApi: ReturnType<typeof vi.fn<PlaceFn>>;

  beforeEach(() => {
    quoteApi = vi.fn<QuoteFn>(() => of(quote()));
    placeApi = vi.fn<PlaceFn>();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [PosCheckout],
      providers: [{
        provide: OrderApi,
        useValue: { quote: quoteApi, placePosOrder: placeApi, takePayment: vi.fn() },
      }],
    });
    store = TestBed.inject(PosStore);
    fixture = TestBed.createComponent(PosCheckout);
  });

  function render(): void {
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
  }

  function input(id: string): HTMLInputElement {
    return fixture.nativeElement.querySelector(`#${id}`) as HTMLInputElement;
  }

  function type(id: string, value: string): void {
    const field = input(id);
    field.value = value;
    field.dispatchEvent(new Event('input'));
    render();
  }

  /** The create button is the only button in this component. */
  function createButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('button') as HTMLButtonElement;
  }

  it('shows a skeleton, then the server-calculated totals for the ticket', async () => {
    store.add(burger, burger.variants[0], []);
    render();

    expect(fixture.nativeElement.querySelector('.cd-skeleton')).not.toBeNull();
    expect(text()).toContain('Calculating total');

    await waitForQuote();
    render();

    expect(quoteApi).toHaveBeenCalledTimes(1);
    expect(quoteApi.mock.calls[0][0]).toEqual({
      type: 'Takeaway',
      discountCode: null,
      lines: [{ productId: 1, variantId: 10, addonIds: [], quantity: 1 }],
    });
    expect(text()).toContain('SubtotalRs. 450');
    expect(text()).toContain('TaxRs. 72');
    expect(text()).toContain('TotalRs. 522');
  });

  it('re-quotes with DineIn when a table number is entered, but not on every keystroke', async () => {
    store.add(burger, burger.variants[0], []);
    render();
    await waitForQuote();
    render();
    expect(quoteApi).toHaveBeenCalledTimes(1);

    type('pos-table', '7');
    await waitForQuote();
    render();
    expect(quoteApi).toHaveBeenCalledTimes(2);
    expect(quoteApi.mock.calls[1][0].type).toBe('DineIn');

    type('pos-table', '70');
    await waitForQuote();
    render();
    expect(quoteApi).toHaveBeenCalledTimes(2);

    store.setQuantity(0, 2);
    render();
    await waitForQuote();
    render();
    expect(quoteApi).toHaveBeenCalledTimes(3);
    expect(quoteApi.mock.calls[2][0].lines[0].quantity).toBe(2);
  });

  it('sends one debounced quote for a typed promo code and shows the discount or the server reason', async () => {
    quoteApi.mockReturnValue(of(quote({ discountCode: 'SAVE10', discountAmount: 45, total: 477 })));
    store.add(burger, burger.variants[0], []);
    render();
    await waitForQuote();
    render();

    type('pos-promo', 'S');
    type('pos-promo', 'SA');
    type('pos-promo', 'SAVE10');
    await waitForQuote();
    render();

    expect(quoteApi).toHaveBeenCalledTimes(2);
    expect(quoteApi.mock.calls[1][0].discountCode).toBe('SAVE10');
    expect(text()).toContain('Discount (SAVE10)');
    expect(text()).toContain('− Rs. 45');
    expect(text()).toContain('TotalRs. 477');

    quoteApi.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 400, error: { detail: 'This promo code is not valid.' },
    })));
    type('pos-promo', 'NOPE');
    await waitForQuote();
    render();

    expect(text()).toContain('This promo code is not valid.');
    expect(text()).toContain('The final total is calculated when the order is created.');
    expect(createButton().disabled).toBe(false);
  });

  it('disables Create order for an empty ticket and shows a busy label while the order is saved', async () => {
    render();
    expect(createButton().disabled).toBe(true);

    const pending = new Subject<PosOrderResult>();
    placeApi.mockReturnValue(pending);
    store.add(burger, burger.variants[0], [burger.addons[0]]);
    render();
    expect(createButton().disabled).toBe(false);

    createButton().click();
    render();

    expect(placeApi).toHaveBeenCalledTimes(1);
    expect(placeApi.mock.calls[0][0]).toEqual({
      type: 'Takeaway', tableNumber: null, discountCode: null,
      lines: [{ productId: 1, variantId: 10, addonIds: [20], quantity: 1 }],
    });
    expect(placeApi.mock.calls[0][1].length).toBeGreaterThanOrEqual(16);
    const busy = createButton();
    expect(busy.disabled).toBe(true);
    expect(busy.textContent?.trim()).toBe('Creating order...');
    expect(busy.getAttribute('aria-busy')).toBe('true');

    busy.click();
    expect(placeApi).toHaveBeenCalledTimes(1);
    pending.next({ number: 'CD-270102-0001', total: 530 });
    pending.complete();
    expect(store.order()).toEqual({ number: 'CD-270102-0001', total: 530 });
  });
});
