import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiUrl } from '../../../core/configuration/app-config';
import type { OrderRow } from '../../orders/order.models';
import { PosOrders } from './pos-orders';

const LIST_URL = apiUrl('/api/v1/orders');

const orders: OrderRow[] = [
  {
    number: 'CD-270102-0001', status: 'Pending', type: 'Takeaway', createdAt: '2027-01-02T12:00:00Z',
    subtotal: 550, discountCode: 'SAVE10', discountAmount: 55, total: 495, paid: false,
  },
  {
    number: 'CD-270102-0002', status: 'Ready', type: 'DineIn', createdAt: '2027-01-02T12:05:00Z',
    subtotal: 900, discountCode: null, discountAmount: 0, total: 900, paid: true,
  },
];

describe('PosOrders', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<PosOrders>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [PosOrders],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PosOrders);
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  function text(): string {
    return (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
  }

  function buttons(): HTMLButtonElement[] {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'));
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return buttons().find(button => button.textContent?.trim() === label);
  }

  async function load(data: OrderRow[] = orders): Promise<void> {
    fixture.detectChanges();
    http.expectOne(LIST_URL).flush(data);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('shows loading skeletons, then each order with status, payment, type and discount', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cd-skeleton')).not.toBeNull();

    http.expectOne(LIST_URL).flush(orders);
    await fixture.whenStable();
    fixture.detectChanges();

    const content = text();
    expect(content).toContain('CD-270102-0001');
    expect(content).toContain('Pending');
    expect(content).toContain('Unpaid');
    expect(content).toContain('Takeaway');
    expect(content).toContain('SAVE10 − Rs. 55');
    expect(content).toContain('CD-270102-0002');
    expect(content).toContain('Ready');
    expect(content).toContain('Paid');
    expect(content).toContain('Dine-in');
    expect(content).toContain('Showing 2 of 2 orders');

    const cards = Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('li.cd-card'));
    const pendingLabels = Array.from(cards[0].querySelectorAll('button')).map(button => button.textContent?.trim());
    expect(pendingLabels).toEqual(['Confirm', 'Exact cash', 'Card received']);
    const readyLabels = Array.from(cards[1].querySelectorAll('button')).map(button => button.textContent?.trim());
    expect(readyLabels).toEqual(['Complete']);
    const readyLinks = Array.from(cards[1].querySelectorAll('a')).map(link => link.textContent?.trim());
    expect(readyLinks).toEqual(['Kitchen ticket', 'Receipt']);
    expect(cards[0].querySelector('a[href="/print/kot/CD-270102-0001"]')).not.toBeNull();
    expect(cards[0].querySelector('a[href="/print/receipt/CD-270102-0001"]')).toBeNull();
  });

  it('filters by status and order number and can clear the filters', async () => {
    await load();

    findButton('Ready')!.click();
    fixture.detectChanges();
    expect(text()).toContain('Showing 1 of 2 orders');
    expect(text()).toContain('CD-270102-0002');
    expect(text()).not.toContain('CD-270102-0001');

    const search = fixture.nativeElement.querySelector('#pos-orders-search') as HTMLInputElement;
    search.value = 'zzz';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(text()).toContain('No orders match');
    expect(text()).not.toContain('Showing');

    findButton('Clear filters')!.click();
    fixture.detectChanges();
    expect(text()).toContain('Showing 2 of 2 orders');
    expect(text()).toContain('CD-270102-0001');
    expect(text()).toContain('CD-270102-0002');

    search.value = '0002';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(text()).toContain('Showing 1 of 2 orders');
    expect(text()).not.toContain('CD-270102-0001');
  });

  it('shows an empty state when there are no orders yet', async () => {
    await load([]);
    expect(text()).toContain('No orders yet');
    expect(fixture.nativeElement.querySelector('li.cd-card')).toBeNull();
  });

  it('shows a retryable error state when the list fails to load', async () => {
    fixture.detectChanges();
    http.expectOne(LIST_URL).flush({}, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Could not load orders');
    (alert.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(LIST_URL).flush(orders);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('CD-270102-0001');
  });

  it('confirms an order with a busy guard, then reloads the list', async () => {
    await load();

    findButton('Confirm')!.click();
    fixture.detectChanges();

    const confirmRequest = http.expectOne(apiUrl('/api/v1/orders/CD-270102-0001/status/Confirmed'));
    expect(confirmRequest.request.method).toBe('POST');

    const saving = findButton('Saving...')!;
    expect(saving.disabled).toBe(true);
    expect(findButton('Exact cash')!.disabled).toBe(true);
    expect(findButton('Complete')!.disabled).toBe(true);
    saving.click();
    http.expectNone(apiUrl('/api/v1/orders/CD-270102-0001/status/Confirmed'));

    confirmRequest.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    http.expectOne(LIST_URL).flush(orders);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(findButton('Saving...')).toBeUndefined();
    expect(findButton('Confirm')!.disabled).toBe(false);
  });

  it('takes an exact cash payment and shows the server detail when an action fails', async () => {
    await load();

    findButton('Exact cash')!.click();
    fixture.detectChanges();
    const payment = http.expectOne(apiUrl('/api/v1/pos/orders/CD-270102-0001/payment'));
    expect(payment.request.method).toBe('POST');
    expect(payment.request.body).toEqual({ method: 'Cash', tendered: 495 });

    payment.flush({ detail: 'Amount received is less than the total.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Amount received is less than the total.');
    expect(findButton('Exact cash')!.disabled).toBe(false);
  });
});
