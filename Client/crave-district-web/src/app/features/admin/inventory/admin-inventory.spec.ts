import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiUrl } from '../../../core/configuration/app-config';
import { AdminInventory } from './admin-inventory';

const URL = apiUrl('/api/v1/admin/inventory');

const items = [
  {
    id: 7, name: 'Chicken fillet', unit: 'kg', quantity: 4.5, low: true,
    history: [{ at: '2027-01-02T08:00:00Z', type: 'Out', change: -2, reason: 'Lunch prep' }],
  },
  { id: 8, name: 'Burger buns', unit: 'pcs', quantity: 120, low: false, history: [] },
];

describe('AdminInventory', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<AdminInventory>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AdminInventory],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminInventory);
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  function text(): string {
    return (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
  }

  function cards(): HTMLElement[] {
    return Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('article'));
  }

  async function load(data: typeof items = items): Promise<void> {
    fixture.detectChanges();
    http.expectOne(URL).flush(data);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('shows stock cards with low-stock warning, recent movements and empty-history text', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cd-skeleton')).not.toBeNull();
    http.expectOne(URL).flush(items);
    await fixture.whenStable();
    fixture.detectChanges();

    const [chicken, buns] = cards();
    expect(chicken.textContent).toContain('Chicken fillet');
    expect(chicken.textContent).toContain('4.5');
    expect(chicken.textContent).toContain('kg');
    expect(chicken.textContent).toContain('Low stock');
    expect(chicken.textContent).toContain('-2');
    expect(chicken.textContent).toContain('Stock out · Lunch prep');
    expect(buns.textContent).toContain('Burger buns');
    expect(buns.textContent).toContain('120');
    expect(buns.textContent).not.toContain('Low stock');
    expect(buns.textContent).toContain('No movements recorded yet.');
  });

  it('shows empty and retryable error states', async () => {
    fixture.detectChanges();
    http.expectOne(URL).flush({}, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    fixture.detectChanges();
    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Could not load stock');
    (alert.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(URL).flush([]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('No stock items yet');
  });

  it('adds a stock item, defaulting a blank low-stock level to zero', async () => {
    await load();
    const addForm = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    (fixture.nativeElement.querySelector('#stock-name') as HTMLInputElement).value = 'Cooking oil';
    (fixture.nativeElement.querySelector('#stock-unit') as HTMLInputElement).value = 'ltr';
    (fixture.nativeElement.querySelector('#stock-level') as HTMLInputElement).value = '';
    addForm.dispatchEvent(new Event('submit'));

    const request = http.expectOne(URL);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Cooking oil', unit: 'ltr', reorderLevel: 0 });
    request.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(text()).toContain('Saved.');
    expect((fixture.nativeElement.querySelector('#stock-name') as HTMLInputElement).value).toBe('');
    http.expectOne(URL).flush(items);
    await fixture.whenStable();
  });

  it('validates a movement locally, then posts type, quantity and reason', async () => {
    await load();
    const form = cards()[0].querySelector('form') as HTMLFormElement;
    const movement = form.querySelector('select') as HTMLSelectElement;
    const [amount, reason] = Array.from<HTMLInputElement>(form.querySelectorAll('input'));

    movement.value = 'Out';
    amount.value = '';
    reason.value = 'Waste';
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')!.textContent).toContain('Enter a quantity.');
    http.expectNone(() => true);

    amount.value = '2';
    reason.value = '  ';
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')!.textContent)
      .toContain('Enter a reason for the movement.');

    reason.value = ' Waste ';
    form.dispatchEvent(new Event('submit'));
    const request = http.expectOne(apiUrl('/api/v1/admin/inventory/7/stock'));
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ type: 'Out', amount: 2, reason: 'Waste' });
    request.flush({ detail: 'Stock cannot go below zero.' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')!.textContent).toContain('Stock cannot go below zero.');

    form.dispatchEvent(new Event('submit'));
    const ok = http.expectOne(apiUrl('/api/v1/admin/inventory/7/stock'));
    ok.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(text()).toContain('Saved.');
    http.expectOne(URL).flush(items);
    await fixture.whenStable();
  });
});
