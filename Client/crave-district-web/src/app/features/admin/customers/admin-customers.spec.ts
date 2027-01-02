import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiUrl } from '../../../core/configuration/app-config';
import { ConfirmService } from '../../../shared/ui/modals/confirm.service';
import { AdminCustomers } from './admin-customers';

const URL = apiUrl('/api/v1/admin/customers');

interface Customer {
  id: number;
  name: string;
  phone: string;
  userId: string | null;
}

const customers: Customer[] = [
  { id: 1, name: 'Ayesha Khan', phone: '03001234567', userId: 'user-9' },
  { id: 2, name: 'Bilal Ahmed', phone: '03219876543', userId: null },
];

describe('AdminCustomers', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<AdminCustomers>;
  let confirm: ConfirmService;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AdminCustomers],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    confirm = TestBed.inject(ConfirmService);
    fixture = TestBed.createComponent(AdminCustomers);
  });

  afterEach(() => {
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

  function byAriaLabel(label: string): HTMLButtonElement | undefined {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'))
      .find(button => button.getAttribute('aria-label') === label);
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'))
      .find(button => button.textContent?.trim() === label);
  }

  function submit(): void {
    form().dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  async function load(data: Customer[] = customers): Promise<void> {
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

  it('lists customers with linked accounts and supports search with a clear action', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cd-skeleton')).not.toBeNull();
    http.expectOne(URL).flush(customers);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(text()).toContain('Ayesha Khan');
    expect(text()).toContain('03001234567');
    expect(text()).toContain('Linked account');
    expect(text()).toContain('Showing 2 of 2 customers');

    const search = input('customer-search');
    search.value = '0321';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(text()).toContain('Showing 1 of 2 customers');
    expect(text()).toContain('Bilal Ahmed');
    expect(text()).not.toContain('Ayesha Khan');

    search.value = 'nobody';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(text()).toContain('No customers match');

    findButton('Clear search')!.click();
    fixture.detectChanges();
    expect(text()).toContain('Showing 2 of 2 customers');
  });

  it('shows an empty state when there are no customers yet', async () => {
    await load([]);
    expect(text()).toContain('No customers yet');
    expect(input('customer-search')).toBe(null);
  });

  it('adds a customer, clears the form and shows duplicate-phone detail as an alert', async () => {
    await load();

    input('customer-name').value = 'Sara Ali';
    input('customer-phone').value = '03330001122';
    submit();

    const failed = http.expectOne(URL);
    expect(failed.request.method).toBe('POST');
    expect(failed.request.body).toEqual({ name: 'Sara Ali', phone: '03330001122', userId: null });
    failed.flush({ detail: 'A customer with this phone already exists.' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('A customer with this phone already exists.');
    expect(input('customer-name').value).toBe('Sara Ali');

    submit();
    const ok = http.expectOne(URL);
    ok.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(text()).toContain('Saved.');
    expect(input('customer-name').value).toBe('');
    expect(input('customer-phone').value).toBe('');
    http.expectOne(URL).flush(customers);
    await fixture.whenStable();
  });

  it('edits a customer, keeps the linked account on save and can cancel', async () => {
    await load();

    byAriaLabel('Edit Ayesha Khan')!.click();
    fixture.detectChanges();

    expect(text()).toContain('Edit customer');
    expect(input('customer-name').value).toBe('Ayesha Khan');
    expect(input('customer-phone').value).toBe('03001234567');

    input('customer-name').value = 'Ayesha Khan Malik';
    submit();

    const put = http.expectOne(apiUrl('/api/v1/admin/customers/1'));
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ name: 'Ayesha Khan Malik', phone: '03001234567', userId: 'user-9' });
    put.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(text()).toContain('Saved.');
    expect(text()).toContain('Add customer');
    expect(input('customer-name').value).toBe('');
    http.expectOne(URL).flush(customers);
    await fixture.whenStable();
    fixture.detectChanges();

    byAriaLabel('Edit Bilal Ahmed')!.click();
    fixture.detectChanges();
    expect(input('customer-name').value).toBe('Bilal Ahmed');
    findButton('Cancel')!.click();
    fixture.detectChanges();
    expect(input('customer-name').value).toBe('');
    expect(text()).toContain('Add customer');
  });

  it('deletes a customer only after the confirmation dialog is accepted', async () => {
    await load();

    byAriaLabel('Delete Bilal Ahmed')!.click();
    fixture.detectChanges();
    http.expectNone(apiUrl('/api/v1/admin/customers/2'));
    expect(confirm.request()?.title).toBe('Delete customer?');
    expect(confirm.request()?.message).toBe('Delete Bilal Ahmed (03219876543)? This cannot be undone.');

    confirm.respond(false);
    await settle();
    http.expectNone(apiUrl('/api/v1/admin/customers/2'));

    byAriaLabel('Delete Bilal Ahmed')!.click();
    await settle();
    confirm.respond(true);
    await settle();

    const request = http.expectOne(apiUrl('/api/v1/admin/customers/2'));
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(text()).toContain('Bilal Ahmed deleted.');
    http.expectOne(URL).flush(customers.filter(c => c.id !== 2));
    await fixture.whenStable();
  });

  it('shows a retryable error state when customers cannot be loaded', async () => {
    fixture.detectChanges();
    http.expectOne(URL).flush({}, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Could not load customers');
    (alert.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(URL).flush(customers);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('Ayesha Khan');
  });
});
