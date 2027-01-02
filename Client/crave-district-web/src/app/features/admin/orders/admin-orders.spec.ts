import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiUrl } from '../../../core/configuration/app-config';
import { ConfirmService } from '../../../shared/ui/modals/confirm.service';
import type { OrderRow } from '../../orders/order.models';
import { AdminOrders } from './admin-orders';

const pageUrl = (page: number) => apiUrl(`/api/v1/orders?page=${page}`);

function order(overrides: Partial<OrderRow> & { number: string }): OrderRow {
  return {
    status: 'Pending', type: 'Takeaway', createdAt: '2027-01-02T12:00:00Z', subtotal: 550,
    discountCode: null, discountAmount: 0, total: 550, paid: false,
    items: [{ name: 'Zinger Burger', variant: 'Regular', addons: '', quantity: 2 }],
    ...overrides,
  };
}

const rows: OrderRow[] = [
  order({
    number: 'CD-270102-0001', status: 'Pending', subtotal: 550, discountCode: 'SAVE10',
    discountAmount: 55, total: 495,
  }),
  order({ number: 'CD-270102-0002', status: 'Ready', type: 'DineIn', paid: true, total: 900, items: [] }),
  order({ number: 'CD-270102-0003', status: 'Preparing', type: 'Delivery', total: 600 }),
];

describe('AdminOrders', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<AdminOrders>;
  let confirm: ConfirmService;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AdminOrders],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    confirm = TestBed.inject(ConfirmService);
    fixture = TestBed.createComponent(AdminOrders);
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  function text(): string {
    return (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
  }

  function buttons(root: ParentNode = fixture.nativeElement): HTMLButtonElement[] {
    return Array.from<HTMLButtonElement>(root.querySelectorAll('button'));
  }

  function findButton(label: string, root: ParentNode = fixture.nativeElement): HTMLButtonElement | undefined {
    return buttons(root).find(button => button.textContent?.replace(/\s+/g, ' ').trim() === label);
  }

  function rowFor(number: string): HTMLElement {
    return Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('tbody tr'))
      .find(row => row.textContent?.includes(number))!;
  }

  function actionLabels(number: string): string[] {
    const row = rowFor(number);
    return [
      ...Array.from(row.querySelectorAll('button')).map(button => button.textContent!.trim()),
      ...Array.from(row.querySelectorAll('a')).map(link => link.textContent!.trim()),
    ];
  }

  async function load(data: OrderRow[] = rows): Promise<void> {
    fixture.detectChanges();
    http.expectOne(pageUrl(1)).flush(data);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function settle(): Promise<void> {
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();
  }

  it('shows loading skeletons, then each order with items, discount, status and payment', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cd-skeleton')).not.toBeNull();

    http.expectOne(pageUrl(1)).flush(rows);
    await fixture.whenStable();
    fixture.detectChanges();

    const content = text();
    expect(content).toContain('CD-270102-0001');
    expect(content).toContain('Takeaway');
    expect(content).toContain('SAVE10 − Rs. 55');
    expect(content).toContain('Rs. 495');
    expect(content).toContain('Pending');
    expect(content).toContain('Unpaid');
    expect(content).toContain('Dine-in');
    expect(content).toContain('Delivery');
    expect(content).toContain('Paid');
    expect(content).toContain('Showing 3 of 3 orders on this page');

    expect(actionLabels('CD-270102-0001')).toEqual(['Confirm', 'Cancel order', 'Kitchen ticket']);
    expect(actionLabels('CD-270102-0002')).toEqual(['Complete', 'Kitchen ticket', 'Receipt']);
    expect(actionLabels('CD-270102-0003')).toEqual(['Mark ready', 'Cancel order', 'Kitchen ticket']);
    expect(rowFor('CD-270102-0001').textContent).toContain('2');
    expect(rowFor('CD-270102-0002').textContent).not.toContain('Receipt for');
    expect(fixture.nativeElement.querySelector('a[href="/print/receipt/CD-270102-0001"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/print/receipt/CD-270102-0002"]')).not.toBeNull();
  });

  it('filters by status and order number and can clear the filters', async () => {
    await load();

    findButton('Ready')!.click();
    fixture.detectChanges();
    expect(text()).toContain('Showing 1 of 3 orders');
    expect(text()).not.toContain('CD-270102-0001');
    expect(text()).toContain('CD-270102-0002');

    const search = fixture.nativeElement.querySelector('#admin-orders-search') as HTMLInputElement;
    search.value = 'zzz';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(text()).toContain('No orders match');

    findButton('Clear filters')!.click();
    fixture.detectChanges();
    expect(text()).toContain('Showing 3 of 3 orders');

    search.value = '0003';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(text()).toContain('Showing 1 of 3 orders');
    expect(text()).toContain('CD-270102-0003');
  });

  it('shows an empty state when there are no orders yet', async () => {
    await load([]);
    expect(text()).toContain('No orders yet');
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
  });

  it('shows a retryable error state when the list fails to load', async () => {
    fixture.detectChanges();
    http.expectOne(pageUrl(1)).flush({}, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Could not load orders');
    (alert.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(pageUrl(1)).flush(rows);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('CD-270102-0001');
  });

  it('pages through orders 20 at a time', async () => {
    const twenty = Array.from({ length: 20 }, (_, index) =>
      order({ number: `CD-270102-${String(index + 1).padStart(4, '0')}` }));
    await load(twenty);

    expect(findButton('Previous')!.disabled).toBe(true);
    expect(findButton('Next')!.disabled).toBe(false);
    expect(text()).toContain('Page 1');
    expect(text()).toContain('more orders available');

    findButton('Next')!.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cd-skeleton')).not.toBeNull();
    http.expectOne(pageUrl(2)).flush([order({ number: 'CD-270101-0099' })]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(text()).toContain('Page 2');
    expect(text()).toContain('Showing 1 of 1 orders on this page');
    expect(text()).not.toContain('more orders available');
    expect(findButton('Next')!.disabled).toBe(true);
    expect(findButton('Previous')!.disabled).toBe(false);

    findButton('Previous')!.click();
    fixture.detectChanges();
    http.expectOne(pageUrl(1)).flush(twenty);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('Page 1');
  });

  it('confirms an order with a one-at-a-time guard, then reloads and reports the new status', async () => {
    await load();

    findButton('Confirm')!.click();
    fixture.detectChanges();

    const request = http.expectOne(apiUrl('/api/v1/orders/CD-270102-0001/status/Confirmed'));
    expect(request.request.method).toBe('POST');

    const tableButtons = buttons(fixture.nativeElement.querySelector('table'));
    expect(tableButtons.every(button => button.disabled)).toBe(true);
    const saving = findButton('Saving...', fixture.nativeElement.querySelector('table'))!;
    expect(saving.getAttribute('aria-busy')).toBe('true');

    // A second tap while saving is ignored.
    saving.click();
    findButton('Cancel order', rowFor('CD-270102-0003'))!.click();
    expect(confirm.request()).toBeNull();
    http.expectNone(apiUrl('/api/v1/orders/CD-270102-0001/status/Confirmed'));

    request.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(text()).toContain('CD-270102-0001 is now Confirmed.');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();

    http.expectOne(pageUrl(1)).flush(rows.map(o => (o.number === 'CD-270102-0001' ? { ...o, status: 'Confirmed' } : o)));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(findButton('Saving...')).toBeUndefined();
    expect(actionLabels('CD-270102-0001')).toEqual(['Start preparing', 'Cancel order', 'Kitchen ticket']);
    expect(findButton('Start preparing')!.disabled).toBe(false);
  });

  it('asks before cancelling an order and does nothing when the dialog is dismissed', async () => {
    await load();

    findButton('Cancel order', rowFor('CD-270102-0001'))!.click();
    fixture.detectChanges();
    expect(confirm.request()?.title).toBe('Cancel order?');
    expect(confirm.request()?.confirmLabel).toBe('Cancel order');
    expect(confirm.request()?.cancelLabel).toBe('Keep order');
    expect(confirm.request()?.tone).toBe('danger');
    expect(confirm.request()?.message).toBe('Cancel CD-270102-0001? This cannot be undone.');

    confirm.respond(false);
    await settle();
    http.expectNone(apiUrl('/api/v1/orders/CD-270102-0001/status/Cancelled'));

    findButton('Cancel order', rowFor('CD-270102-0001'))!.click();
    await settle();
    confirm.respond(true);
    await settle();

    const request = http.expectOne(apiUrl('/api/v1/orders/CD-270102-0001/status/Cancelled'));
    request.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(text()).toContain('CD-270102-0001 is now Cancelled.');
    http.expectOne(pageUrl(1)).flush(rows);
    await fixture.whenStable();
  });

  it('shows the server detail as an alert when an action fails and unlocks the row', async () => {
    await load();

    findButton('Complete', rowFor('CD-270102-0002'))!.click();
    fixture.detectChanges();
    http.expectOne(apiUrl('/api/v1/orders/CD-270102-0002/status/Completed'))
      .flush({ detail: 'Cannot change Ready to Completed.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Cannot change Ready to Completed.');
    expect(findButton('Complete')!.disabled).toBe(false);
    expect(findButton('Saving...')).toBeUndefined();
  });
});
