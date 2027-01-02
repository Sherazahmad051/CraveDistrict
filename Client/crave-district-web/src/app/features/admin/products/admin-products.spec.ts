import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiUrl } from '../../../core/configuration/app-config';
import { AdminProducts } from './admin-products';

const PRODUCTS_URL = apiUrl('/api/v1/admin/products');
const CATEGORIES_URL = apiUrl('/api/v1/categories');

const categories = [{ slug: 'burgers', name: 'Burgers' }, { slug: 'drinks', name: 'Drinks' }];
const products = [
  {
    id: 1, name: 'Zinger Burger', sku: 'ZB-01', description: 'Crispy chicken', category: 'burgers',
    isActive: true, isFeatured: true, price: 450, largePrice: 550,
  },
  {
    id: 2, name: 'Cola', sku: 'CL-01', description: '', category: 'drinks',
    isActive: false, isFeatured: false, price: 150, largePrice: null,
  },
];

describe('AdminProducts', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<AdminProducts>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AdminProducts],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminProducts);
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

  function select(id: string): HTMLSelectElement {
    return fixture.nativeElement.querySelector(`#${id}`) as HTMLSelectElement;
  }

  function forms(): HTMLFormElement[] {
    return Array.from<HTMLFormElement>(fixture.nativeElement.querySelectorAll('form'));
  }

  function byAriaLabel(label: string): HTMLButtonElement | undefined {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'))
      .find(button => button.getAttribute('aria-label') === label);
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'))
      .find(button => button.textContent?.trim() === label);
  }

  async function load(productRows = products, categoryRows = categories): Promise<void> {
    fixture.detectChanges();
    http.expectOne(PRODUCTS_URL).flush(productRows);
    http.expectOne(CATEGORIES_URL).flush(categoryRows);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('lists products with category name, prices and visibility badges', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cd-skeleton')).not.toBeNull();
    http.expectOne(PRODUCTS_URL).flush(products);
    http.expectOne(CATEGORIES_URL).flush(categories);
    await fixture.whenStable();
    fixture.detectChanges();

    const content = text();
    expect(content).toContain('Zinger Burger');
    expect(content).toContain('ZB-01');
    expect(content).toContain('Burgers');
    expect(content).toContain('Rs. 450');
    expect(content).toContain('Large Rs. 550');
    expect(content).toContain('Active');
    expect(content).toContain('Featured');
    expect(content).toContain('Cola');
    expect(content).toContain('Hidden');
  });

  it('shows empty and retryable error states for the product list', async () => {
    fixture.detectChanges();
    http.expectOne(PRODUCTS_URL).flush({}, { status: 500, statusText: 'Server Error' });
    http.expectOne(CATEGORIES_URL).flush(categories);
    await fixture.whenStable();
    fixture.detectChanges();
    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Could not load. Sign in as a manager.');

    (alert.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(PRODUCTS_URL).flush([]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('No products yet');
  });

  it('adds a product, posts the typed values and clears the form on success', async () => {
    await load();
    input('product-name').value = 'Loaded Fries';
    input('product-sku').value = 'LF-01';
    input('product-description').value = 'Cheese and jalapenos';
    select('product-category').value = 'drinks';
    input('product-price').value = '300';
    input('product-large').value = '400';
    const [active, featured] = Array.from<HTMLInputElement>(fixture.nativeElement.querySelectorAll('input[type="checkbox"]'));
    expect(active.checked).toBe(true);
    expect(featured.checked).toBe(false);
    featured.checked = true;

    forms()[0].dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = http.expectOne(PRODUCTS_URL);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'Loaded Fries', sku: 'LF-01', description: 'Cheese and jalapenos', category: 'drinks',
      price: 300, largePrice: 400, isActive: true, isFeatured: true,
    });
    request.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(text()).toContain('Saved.');
    expect(input('product-name').value).toBe('');
    expect(input('product-price').value).toBe('');
    http.expectOne(PRODUCTS_URL).flush(products);
    await fixture.whenStable();
  });

  it('loads a product into the form, saves it with PUT and can cancel editing', async () => {
    await load();

    byAriaLabel('Edit Zinger Burger')!.click();
    fixture.detectChanges();
    expect(text()).toContain('Edit Zinger Burger');
    expect(input('product-name').value).toBe('Zinger Burger');
    expect(input('product-sku').value).toBe('ZB-01');
    expect(select('product-category').value).toBe('burgers');
    expect(input('product-price').value).toBe('450');
    expect(input('product-large').value).toBe('550');

    input('product-price').value = '480';
    const [active] = Array.from<HTMLInputElement>(fixture.nativeElement.querySelectorAll('input[type="checkbox"]'));
    expect(active.checked).toBe(true);
    active.checked = false;
    forms()[0].dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const put = http.expectOne(apiUrl('/api/v1/admin/products/1'));
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({
      name: 'Zinger Burger', sku: 'ZB-01', description: 'Crispy chicken', category: 'burgers',
      price: 480, largePrice: 550, isActive: false, isFeatured: true,
    });
    put.flush({ detail: 'SKU already exists.' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')!.textContent).toContain('SKU already exists.');
    expect(text()).toContain('Edit Zinger Burger');

    forms()[0].dispatchEvent(new Event('submit'));
    const ok = http.expectOne(apiUrl('/api/v1/admin/products/1'));
    ok.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(text()).toContain('Saved.');
    http.expectOne(PRODUCTS_URL).flush(products);
    await fixture.whenStable();
    fixture.detectChanges();

    byAriaLabel('Edit Cola')!.click();
    fixture.detectChanges();
    expect(text()).toContain('Edit Cola');
    findButton('Cancel')!.click();
    fixture.detectChanges();
    expect(text()).toContain('Add product');
    expect(input('product-name').value).toBe('');
  });

  it('quick-adds a category from the products screen and reloads the category list', async () => {
    await load();
    const categoryForm = forms()[1];
    (fixture.nativeElement.querySelector('#new-category') as HTMLInputElement).value = 'Sides';
    categoryForm.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = http.expectOne(apiUrl('/api/v1/admin/categories'));
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Sides' });
    request.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(text()).toContain('Saved.');
    http.expectOne(CATEGORIES_URL).flush(categories);
    await fixture.whenStable();
  });
});
