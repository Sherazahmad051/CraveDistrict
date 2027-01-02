import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiUrl } from '../../../core/configuration/app-config';
import { AdminCategories } from './admin-categories';

const URL = apiUrl('/api/v1/categories');
const CREATE_URL = apiUrl('/api/v1/admin/categories');

const categories = [
  { slug: 'burgers', name: 'Burgers' },
  { slug: 'drinks', name: 'Drinks' },
];

describe('AdminCategories', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<AdminCategories>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AdminCategories],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminCategories);
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  function text(): string {
    return (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
  }

  async function load(data = categories): Promise<void> {
    fixture.detectChanges();
    http.expectOne(URL).flush(data);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('lists categories with their slugs', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cd-skeleton')).not.toBeNull();
    http.expectOne(URL).flush(categories);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(text()).toContain('Burgers');
    expect(text()).toContain('burgers');
    expect(text()).toContain('Drinks');
    expect(text()).toContain('drinks');
  });

  it('adds a category, ignores blank input and reloads the list', async () => {
    await load();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    const input = fixture.nativeElement.querySelector('#new-category') as HTMLInputElement;

    input.value = '   ';
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    http.expectNone(CREATE_URL);

    input.value = ' Sides ';
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(text()).toContain('Adding...');
    const request = http.expectOne(CREATE_URL);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Sides' });
    request.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(text()).toContain('Saved.');
    // The quick-add field is re-rendered empty after a save.
    expect((fixture.nativeElement.querySelector('#new-category') as HTMLInputElement).value).toBe('');
    http.expectOne(URL).flush([...categories, { slug: 'sides', name: 'Sides' }]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('Sides');
  });

  it('shows empty and retryable error states', async () => {
    fixture.detectChanges();
    http.expectOne(URL).flush({}, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    fixture.detectChanges();
    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Could not load categories');
    (alert.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(URL).flush([]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('No categories yet');
  });
});
