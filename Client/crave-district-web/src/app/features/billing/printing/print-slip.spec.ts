import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiUrl } from '../../../core/configuration/app-config';
import type { Slip } from '../billing.models';
import { PrintSlip } from './print-slip';

function slip(overrides: Partial<Slip> = {}): Slip {
  return {
    restaurant: 'Crave District', address: '12 Main Blvd', phone: '03001234567',
    number: 'CD-270102-0001', type: 'Takeaway', tableNumber: null, createdAt: '2027-01-02T10:30:00Z',
    items: [{ name: 'Zinger Burger', variant: 'Regular', addons: '', quantity: 1, unitPrice: 550, lineTotal: 550 }],
    subtotal: 550, tax: 0, deliveryFee: 0, total: 550,
    payment: { id: 7, method: 'Cash', tendered: 600, change: 50 },
    ...overrides,
  };
}

describe('PrintSlip', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<PrintSlip>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [PrintSlip],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PrintSlip);
    fixture.componentRef.setInput('kind', 'receipt');
    fixture.componentRef.setInput('number', 'CD-270102-0001');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fixture.destroy();
    http.verify();
  });

  function buttons(): HTMLButtonElement[] {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'));
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return buttons().find(button => button.textContent?.trim() === label);
  }

  it('shows a loading status with Print disabled, then the receipt slip', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading slip...');
    expect(findButton('Print')!.disabled).toBe(true);

    http.expectOne(apiUrl('/api/v1/print/receipt/CD-270102-0001')).flush(slip());
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
    expect(text).toContain('CD-270102-0001');
    expect(text).toContain('Cash received');
    expect(text).toContain('TOTAL Rs.');
    expect(text).not.toContain('Loading slip...');
    expect(findButton('Print')!.disabled).toBe(false);
  });

  it('switches paper width with pressed-state buttons and prints only the loaded slip', async () => {
    const print = vi.fn();
    vi.stubGlobal('print', print);
    fixture.detectChanges();
    http.expectOne(apiUrl('/api/v1/print/receipt/CD-270102-0001')).flush(slip());
    await fixture.whenStable();
    fixture.detectChanges();

    const wide = findButton('80mm')!;
    const narrow = findButton('58mm')!;
    expect(wide.getAttribute('aria-pressed')).toBe('true');
    expect(narrow.getAttribute('aria-pressed')).toBe('false');
    expect((fixture.nativeElement.querySelector('article') as HTMLElement).style.width).toBe('72mm');

    narrow.click();
    fixture.detectChanges();
    expect(narrow.getAttribute('aria-pressed')).toBe('true');
    expect(wide.getAttribute('aria-pressed')).toBe('false');
    expect((fixture.nativeElement.querySelector('article') as HTMLElement).style.width).toBe('48mm');

    findButton('Print')!.click();
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('renders a kitchen ticket when asked for a kot', async () => {
    fixture.componentRef.setInput('kind', 'kot');
    fixture.detectChanges();
    http.expectOne(apiUrl('/api/v1/print/kot/CD-270102-0001')).flush(slip({ payment: undefined }));
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
    expect(text).toContain('KITCHEN ORDER TICKET');
    expect(text).not.toContain('Cash received');
  });

  it('shows a retryable error state when the slip cannot be loaded and goes back on Back', async () => {
    const back = vi.spyOn(TestBed.inject(Location), 'back');
    fixture.detectChanges();
    http.expectOne(apiUrl('/api/v1/print/receipt/CD-270102-0001'))
      .flush({}, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Cannot load this slip');
    expect(findButton('Print')!.disabled).toBe(true);

    (alert.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(apiUrl('/api/v1/print/receipt/CD-270102-0001')).flush(slip());
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Cash received');

    findButton('Back')!.click();
    expect(back).toHaveBeenCalledTimes(1);
  });
});
