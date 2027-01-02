import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiUrl } from '../../../core/configuration/app-config';
import { AdminSettings } from './admin-settings';

const GET_URL = apiUrl('/api/v1/settings');
const PUT_URL = apiUrl('/api/v1/admin/settings');

const settings = {
  name: 'Crave District', address: '12 Mall Road', phone: '03001234567',
  taxRate: 0.16, deliveryFee: 120, receiptWidthMm: 80,
};

describe('AdminSettings', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<AdminSettings>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AdminSettings],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminSettings);
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  function text(): string {
    return (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
  }

  function input(id: string): HTMLInputElement {
    return fixture.nativeElement.querySelector(`#${id}`) as HTMLInputElement;
  }

  async function load(data = settings): Promise<void> {
    fixture.detectChanges();
    http.expectOne(GET_URL).flush(data);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('loads the stored settings into labelled fields and saves the edited values', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cd-skeleton')).not.toBeNull();
    http.expectOne(GET_URL).flush(settings);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(input('settings-name').value).toBe('Crave District');
    expect(input('settings-address').value).toBe('12 Mall Road');
    expect(input('settings-phone').value).toBe('03001234567');
    expect(input('settings-tax').value).toBe('0.16');
    expect(input('settings-fee').value).toBe('120');
    expect(input('settings-width').value).toBe('80');
    expect(text()).toContain('Fraction: 0.16 means 16%.');

    input('settings-name').value = 'Crave District DHA';
    input('settings-tax').value = '0.05';
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const put = http.expectOne(PUT_URL);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({
      name: 'Crave District DHA', address: '12 Mall Road', phone: '03001234567',
      taxRate: 0.05, deliveryFee: 120, receiptWidthMm: 80,
    });
    put.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(text()).toContain('Saved.');

    http.expectOne(GET_URL).flush({ ...settings, name: 'Crave District DHA', taxRate: 0.05 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(input('settings-name').value).toBe('Crave District DHA');
    expect(input('settings-tax').value).toBe('0.05');
  });

  it('shows the server reason when saving fails and supports retrying a failed load', async () => {
    fixture.detectChanges();
    http.expectOne(GET_URL).flush({}, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();
    fixture.detectChanges();
    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Could not load settings');

    (alert.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(GET_URL).flush(settings);
    await fixture.whenStable();
    fixture.detectChanges();

    input('settings-width').value = '500';
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    http.expectOne(PUT_URL).flush(
      { detail: 'The field ReceiptWidthMm must be between 20 and 200.' },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')!.textContent)
      .toContain('The field ReceiptWidthMm must be between 20 and 200.');
  });
});
