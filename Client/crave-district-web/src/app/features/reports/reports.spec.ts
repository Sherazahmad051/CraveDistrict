import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiUrl } from '../../core/configuration/app-config';
import { Reports } from './reports';

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());
const summaryUrl = (from: string, to: string) => apiUrl(`/api/v1/reports/summary?from=${from}&to=${to}`);

const report = {
  sales: 12345,
  orders: 12,
  averageOrder: 1028.75,
  daily: [{ label: '2027-01-02', value: 12345 }],
  products: [{ label: 'Zinger Burger', value: 20 }],
  categories: [{ label: 'Burgers', value: 12345 }],
  payments: [],
};

describe('Reports', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<Reports>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [Reports],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Reports);
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  function text(): string {
    return (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'))
      .find(button => button.textContent?.trim() === label);
  }

  async function load(data: typeof report = report, from = today(), to = today()): Promise<void> {
    fixture.detectChanges();
    http.expectOne(summaryUrl(from, to)).flush(data);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('requests today in Pakistan time, then shows the summary cards, charts and empty-chart notes', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cd-skeleton')).not.toBeNull();
    expect(text()).toContain('Loading report...');

    http.expectOne(summaryUrl(today(), today())).flush(report);
    await fixture.whenStable();
    fixture.detectChanges();

    const content = text();
    expect(content).toContain('Reports');
    expect(content).toContain('Rs. 12,345');
    expect(content).toContain('Paid orders');
    expect(content).toContain('12');
    expect(content).toContain('Rs. 1,028.75');
    expect(content).toContain('Daily sales (Rs.)');
    expect(content).toContain('2027-01-02');
    expect(content).toContain('Best sellers (quantity)');
    expect(content).toContain('Zinger Burger');
    expect(content).toContain('Categories (Rs.)');
    expect(content).toContain('Payment methods (Rs.)');
    expect(content).toContain('No payments in this range.');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('uses the heading passed in, so Dashboard and Reports share the same screen', async () => {
    fixture.componentRef.setInput('heading', 'Dashboard');
    await load();
    expect((fixture.nativeElement.querySelector('h1') as HTMLElement).textContent).toBe('Dashboard');
  });

  it('reloads for a new date range, reloads the same range, and rejects a half-filled range', async () => {
    await load();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    const from = fixture.nativeElement.querySelector('#report-from') as HTMLInputElement;
    const to = fixture.nativeElement.querySelector('#report-to') as HTMLInputElement;
    expect(from.value).toBe(today());
    expect(to.value).toBe(today());

    from.value = '2027-01-01';
    to.value = '2027-01-02';
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    http.expectOne(summaryUrl('2027-01-01', '2027-01-02')).flush({ ...report, sales: 500, orders: 1, averageOrder: 500 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('Rs. 500');

    // Pressing Show again for the same dates retries the request instead of doing nothing.
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    http.expectOne(summaryUrl('2027-01-01', '2027-01-02')).flush(report);
    await fixture.whenStable();
    fixture.detectChanges();

    to.value = '';
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')!.textContent)
      .toContain('Choose both a From and a To date.');
    http.expectNone(() => true);
  });

  it('shows the server reason when the report fails and retries', async () => {
    fixture.detectChanges();
    http.expectOne(summaryUrl(today(), today()))
      .flush({ detail: 'Choose a range of up to 93 days.' }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Could not load the report');
    expect(alert.textContent).toContain('Choose a range of up to 93 days.');
    expect(fixture.nativeElement.querySelector('.cd-card')).not.toBeNull();

    (alert.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(summaryUrl(today(), today())).flush(report);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('Rs. 12,345');
    expect(findButton('Show')!.disabled).toBe(false);
  });
});
