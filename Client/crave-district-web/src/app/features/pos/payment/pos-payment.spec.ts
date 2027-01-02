import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { Subject, of, type Observable } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../catalog/catalog.models';
import { OrderApi } from '../../orders/order-api';
import type { PaymentMethod, PaymentResult, PosOrderResult } from '../../orders/order.models';
import { PosStore } from '../pos.store';
import { PosPayment } from './pos-payment';

const burger: Product = {
  id: '1', slug: 'zinger-burger', name: 'Zinger Burger', description: '', category: 'burgers',
  variants: [{ id: '10', name: 'Regular', price: 450 }],
  addons: [{ id: '20', name: 'Extra Cheese', price: 80 }],
};

const placed: PosOrderResult = {
  number: 'CD-270102-0001', total: 495, subtotal: 550, discountCode: 'SAVE10', discountAmount: 55,
};

type PayFn = (orderNumber: string, method: PaymentMethod, tendered: number) => Observable<PaymentResult>;

describe('PosPayment', () => {
  let store: PosStore;
  let fixture: ComponentFixture<PosPayment>;
  let api: { placePosOrder: ReturnType<typeof vi.fn>; takePayment: ReturnType<typeof vi.fn<PayFn>>; quote: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    api = {
      placePosOrder: vi.fn(() => of(placed)),
      takePayment: vi.fn<PayFn>(() => of({ change: 505 })),
      quote: vi.fn(),
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [PosPayment],
      providers: [{ provide: OrderApi, useValue: api }],
    });
    store = TestBed.inject(PosStore);
    store.add(burger, burger.variants[0], []);
    store.create();
    fixture = TestBed.createComponent(PosPayment);
    fixture.detectChanges();
  });

  function render(): void {
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'))
      .find(button => button.textContent?.replace(/\s+/g, ' ').trim().startsWith(label));
  }

  function cashInput(): HTMLInputElement {
    return fixture.nativeElement.querySelector('#pos-cash') as HTMLInputElement;
  }

  function typeCash(value: string): void {
    const input = cashInput();
    input.value = value;
    input.dispatchEvent(new Event('input'));
    render();
  }

  it('shows the amount due, order number and discount summary', () => {
    const content = text();
    expect(content).toContain('Rs. 495');
    expect(content).toContain('CD-270102-0001');
    expect(content).toContain('Subtotal Rs. 550');
    expect(content).toContain('SAVE10 saves Rs. 55');
  });

  it('takes cash only when the amount covers the total and previews the change', () => {
    expect(findButton('Take cash')!.disabled).toBe(true);
    expect(text()).toContain('Enter the cash received.');

    typeCash('400');
    expect(findButton('Take cash')!.disabled).toBe(true);
    expect(text()).toContain('Short by Rs. 95');

    typeCash('1000');
    expect(findButton('Take cash')!.disabled).toBe(false);
    expect(text()).toContain('Change: Rs. 505');

    findButton('Take cash')!.click();
    expect(api.takePayment).toHaveBeenCalledWith('CD-270102-0001', 'Cash', 1000);
    render();
    expect(store.order()).toBeNull();
    expect(store.message()).toBe('CD-270102-0001 paid. Change: Rs. 505');
  });

  it('fills the exact amount and labels card payments honestly as a recorded payment', () => {
    findButton('Exact')!.click();
    render();
    expect(cashInput().value).toBe('495');
    expect(text()).toContain('Change: Rs. 0');

    expect(text()).toContain('This screen does not charge the card.');
    const card = findButton('Card payment received')!;
    expect(card.textContent?.replace(/\s+/g, ' ').trim()).toBe('Card payment received · Rs. 495');
    card.click();

    expect(api.takePayment).toHaveBeenCalledWith('CD-270102-0001', 'Card', 0);
    render();
    expect(store.order()).toBeNull();
    expect(store.lastPaid()).toBe('CD-270102-0001');
    expect(store.message()).toBe('CD-270102-0001 recorded as paid by card.');
  });

  it('disables every action and ignores a second tap while a payment is being saved', () => {
    const pending = new Subject<PaymentResult>();
    api.takePayment.mockReturnValue(pending);

    findButton('Card payment received')!.click();
    render();

    expect(api.takePayment).toHaveBeenCalledTimes(1);
    const saving = findButton('Saving...')!;
    expect(saving.disabled).toBe(true);
    expect(findButton('Take cash')!.disabled).toBe(true);
    expect(findButton('Exact')!.disabled).toBe(true);
    expect(findButton('Leave unpaid')!.disabled).toBe(true);

    saving.click();
    findButton('Leave unpaid')!.click();
    expect(api.takePayment).toHaveBeenCalledTimes(1);
    expect(store.order()).not.toBeNull();

    pending.next({ change: 0 });
    pending.complete();
    render();
    expect(store.order()).toBeNull();
    expect(store.lastPaid()).toBe('CD-270102-0001');
  });
});
