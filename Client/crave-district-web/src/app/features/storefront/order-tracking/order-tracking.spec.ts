import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiUrl } from '../../../core/configuration/app-config';
import type { TrackedOrder } from '../../orders/order.models';
import { Track } from './order-tracking';

const NUMBER = 'CD-270102-0001';
const TOKEN = 'secret-token';
const URL = apiUrl(`/api/v1/tracking/${NUMBER}?token=${TOKEN}`);

const order: TrackedOrder = {
  number: NUMBER,
  status: 'Preparing',
  type: 'delivery',
  createdAt: '2027-01-02T12:00:00Z',
  subtotal: 900,
  discountCode: 'SAVE10',
  discountAmount: 90,
  tax: 81,
  deliveryFee: 150,
  total: 1041,
  items: [{ name: 'Zinger Burger', variant: 'Regular', addons: 'Extra Cheese', quantity: 2, unitPrice: 530, lineTotal: 1060 }],
  statusHistory: [
    { status: 'Confirmed', at: '2027-01-02T12:01:00Z' },
    { status: 'Preparing', at: '2027-01-02T12:03:00Z' },
  ],
};

describe('Track (order tracking)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<Track>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [Track],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Track);
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  function setLink(orderNumber = NUMBER, token = TOKEN): void {
    fixture.componentRef.setInput('orderNumber', orderNumber);
    fixture.componentRef.setInput('token', token);
    fixture.detectChanges();
  }

  it('shows the status timeline, items and server totals', async () => {
    setLink();
    http.expectOne(URL).flush(order);
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain(`Order ${NUMBER}`);
    expect(text).toContain('Preparing');
    expect(text).toContain('Delivery');
    expect(text).toContain('2× Zinger Burger');
    expect(text).toContain('Extra Cheese');
    expect(text).toContain('Discount (SAVE10)');
    expect(text).toContain('Delivery fee');
    expect(text).toContain('Rs. 1,041');
    expect(text).toContain('Updates automatically while your order is in progress.');

    // Earlier steps are announced as completed, the current step as current.
    expect(text).toContain('Completed: Order received');
    expect(text).toContain('Completed: Confirmed');
    expect(text).toContain('Current step: In the kitchen');
  });

  it('shows a cancelled banner with the cancellation time instead of the timeline', async () => {
    setLink();
    http.expectOne(URL).flush({
      ...order,
      status: 'Cancelled',
      statusHistory: [...order.statusHistory, { status: 'Cancelled', at: '2027-01-02T12:05:00Z' }],
    });
    await fixture.whenStable();
    fixture.detectChanges();

    const alerts = Array.from(fixture.nativeElement.querySelectorAll('[role="alert"]')) as HTMLElement[];
    expect(alerts.some(alert => alert.textContent?.includes('This order was cancelled'))).toBe(true);
    expect(fixture.nativeElement.querySelector('ol')).toBeNull();
  });

  it('explains a missing or incomplete link without calling the API', () => {
    setLink(NUMBER, '');

    expect(fixture.nativeElement.textContent).toContain('This tracking link is incomplete');
    http.expectNone(() => true);
  });

  it('shows a dedicated not-found state for an unknown order or wrong token', async () => {
    setLink();
    http.expectOne(URL).flush({}, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain("We couldn't find that order");
    expect(text).not.toContain('Refresh');
    // No retry button for a missing order; a link back to the menu is offered instead.
    expect(Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button')).length).toBe(0);
  });
});
