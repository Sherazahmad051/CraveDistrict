import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiUrl } from '../../../core/configuration/app-config';
import { ConfirmService } from '../../../shared/ui/modals/confirm.service';
import { AdminDiscounts } from './admin-discounts';

const URL = apiUrl('/api/v1/admin/discounts');

interface DiscountRow {
  id: number;
  code: string;
  type: 'Percentage' | 'FixedAmount';
  value: number;
  validFrom: string | null;
  validTo: string | null;
  minOrder: number;
  usageLimit: number | null;
  timesUsed: number;
}

const discounts: DiscountRow[] = [
  { id: 3, code: 'SAVE10', type: 'Percentage', value: 10, validFrom: null, validTo: null, minOrder: 500, usageLimit: 100, timesUsed: 4 },
  { id: 4, code: 'FLAT50', type: 'FixedAmount', value: 50, validFrom: '2027-01-01T10:00:00Z', validTo: null, minOrder: 0, usageLimit: null, timesUsed: 2 },
];

describe('AdminDiscounts', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<AdminDiscounts>;
  let confirm: ConfirmService;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AdminDiscounts],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    confirm = TestBed.inject(ConfirmService);
    fixture = TestBed.createComponent(AdminDiscounts);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fixture.destroy();
    http.verify();
  });

  function text(): string {
    return (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
  }

  function form(): HTMLFormElement {
    return fixture.nativeElement.querySelector('form') as HTMLFormElement;
  }

  function input(id: string): HTMLInputElement {
    return fixture.nativeElement.querySelector(`#${id}`) as HTMLInputElement;
  }

  function select(id: string): HTMLSelectElement {
    return fixture.nativeElement.querySelector(`#${id}`) as HTMLSelectElement;
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'))
      .find(button => button.textContent?.trim() === label);
  }

  function byAriaLabel(label: string): HTMLButtonElement | undefined {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'))
      .find(button => button.getAttribute('aria-label') === label);
  }

  function submit(): void {
    form().dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  async function load(data: DiscountRow[] = discounts): Promise<void> {
    fixture.detectChanges();
    http.expectOne(URL).flush(data);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function settle(): Promise<void> {
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();
  }

  it('lists promo codes with discount, minimum order, usage and validity', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cd-skeleton')).not.toBeNull();
    http.expectOne(URL).flush(discounts);
    await fixture.whenStable();
    fixture.detectChanges();

    const content = text();
    expect(content).toContain('SAVE10');
    expect(content).toContain('10% off');
    expect(content).toContain('Rs. 500');
    expect(content).toContain('4 / 100');
    expect(content).toContain('Anytime');
    expect(content).toContain('FLAT50');
    expect(content).toContain('Rs. 50 off');
    expect(content).toContain('2 (no limit)');
    expect(content).toContain('From ');
  });

  it('shows an empty state and a retryable error state', async () => {
    fixture.detectChanges();
    http.expectOne(URL).flush({}, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    fixture.detectChanges();
    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Could not load promo codes');
    (alert.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(URL).flush([]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('No promo codes yet');
  });

  it('adds a promo code with the expected body and shows server validation detail', async () => {
    await load();

    input('discount-code').value = 'save20';
    select('discount-type').value = 'FixedAmount';
    input('discount-value').value = '150';
    input('discount-min').value = '1000';
    input('discount-usage').value = '';
    submit();

    const failed = http.expectOne(URL);
    expect(failed.request.method).toBe('POST');
    expect(failed.request.body).toEqual({
      code: 'save20', type: 'FixedAmount', value: 150, minOrder: 1000, usageLimit: null,
      validFrom: null, validTo: null,
    });
    failed.flush({ detail: 'Percentage must be between 1 and 100.' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')!.textContent).toContain('Percentage must be between 1 and 100.');

    input('discount-usage').value = '25';
    submit();
    const ok = http.expectOne(URL);
    expect(ok.request.body.usageLimit).toBe(25);
    ok.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(text()).toContain('Saved.');
    expect(input('discount-code').value).toBe('');
    http.expectOne(URL).flush(discounts);
    await fixture.whenStable();
  });

  it('loads a row into the form for editing and sends a PUT with the code, then can cancel', async () => {
    await load();

    byAriaLabel('Edit SAVE10')!.click();
    fixture.detectChanges();
    expect(text()).toContain('Edit SAVE10');
    expect(input('discount-code').value).toBe('SAVE10');
    expect(select('discount-type').value).toBe('Percentage');
    expect(input('discount-value').value).toBe('10');
    expect(input('discount-min').value).toBe('500');
    expect(input('discount-usage').value).toBe('100');

    input('discount-value').value = '15';
    submit();
    const put = http.expectOne(apiUrl('/api/v1/admin/discounts/3'));
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({
      code: 'SAVE10', type: 'Percentage', value: 15, minOrder: 500, usageLimit: 100,
      validFrom: null, validTo: null,
    });
    put.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(text()).toContain('Saved.');
    expect(text()).toContain('Add promo code');
    http.expectOne(URL).flush(discounts);
    await fixture.whenStable();
    fixture.detectChanges();

    byAriaLabel('Edit FLAT50')!.click();
    fixture.detectChanges();
    expect(input('discount-value').value).toBe('50');
    findButton('Cancel')!.click();
    fixture.detectChanges();
    expect(input('discount-code').value).toBe('');
    expect(text()).toContain('Add promo code');
  });

  it('deletes a code through the shared confirm dialog rather than window.confirm', async () => {
    const nativeConfirm = vi.fn(() => true);
    vi.stubGlobal('confirm', nativeConfirm);
    await load();

    byAriaLabel('Delete SAVE10')!.click();
    fixture.detectChanges();

    expect(nativeConfirm).not.toHaveBeenCalled();
    expect(confirm.request()?.title).toBe('Delete promo code?');
    expect(confirm.request()?.tone).toBe('danger');
    http.expectNone(apiUrl('/api/v1/admin/discounts/3'));

    confirm.respond(false);
    await settle();
    http.expectNone(apiUrl('/api/v1/admin/discounts/3'));

    byAriaLabel('Delete SAVE10')!.click();
    await settle();
    confirm.respond(true);
    await settle();

    const request = http.expectOne(apiUrl('/api/v1/admin/discounts/3'));
    expect(request.request.method).toBe('DELETE');
    request.flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')!.textContent)
      .toContain('Not saved. Check the fields and your permission.');
    expect(nativeConfirm).not.toHaveBeenCalled();
  });
});
