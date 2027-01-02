import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiUrl } from '../../core/configuration/app-config';
import { CatalogApi } from './catalog-api';

const CATEGORIES = apiUrl('/api/v1/categories');
const productUrl = (query: string) => apiUrl(`/api/v1/products?${query}`);

function rawProduct(id: number, name: string, category = 'burgers') {
  return {
    id, slug: name.toLowerCase().replace(/\s+/g, '-'), name, description: 'Crispy chicken', category,
    variants: [{ id: id * 10, name: 'Regular', price: 450 }],
    addons: [{ id: id * 100, name: 'Extra Cheese', price: 80 }],
  };
}

describe('CatalogApi', () => {
  let http: HttpTestingController;
  let catalogue: CatalogApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    catalogue = TestBed.inject(CatalogApi);
  });

  afterEach(() => http.verify());

  function expectFirstPage() {
    http.expectOne(CATEGORIES).flush([{ slug: 'burgers', name: 'Burgers' }]);
    http.expectOne(productUrl('pageSize=100')).flush([rawProduct(1, 'Zinger Burger')]);
  }

  it('starts idle and loads categories and the first product page with string ids', async () => {
    expect(catalogue.status()).toBe('idle');

    const pending = catalogue.load();
    expect(catalogue.status()).toBe('loading');
    expectFirstPage();
    await pending;

    expect(catalogue.status()).toBe('ready');
    expect(catalogue.categories()).toEqual([{ slug: 'burgers', name: 'Burgers' }]);
    expect(catalogue.products()).toHaveLength(1);
    expect(catalogue.products()[0].id).toBe('1');
    expect(catalogue.products()[0].variants[0].id).toBe('10');
    expect(catalogue.products()[0].addons[0].id).toBe('100');
    expect(catalogue.bySlug('zinger-burger')?.name).toBe('Zinger Burger');
    expect(catalogue.byId('1')?.name).toBe('Zinger Burger');
    expect(catalogue.categoryName('burgers')).toBe('Burgers');
    expect(catalogue.hasMore()).toBe(false);
  });

  it('reports a failure, keeps the list empty and recovers on retry', async () => {
    const failed = catalogue.load();
    http.expectOne(CATEGORIES).flush('boom', { status: 503, statusText: 'Service Unavailable' });
    http.expectOne(productUrl('pageSize=100')).flush([], { status: 503, statusText: 'Service Unavailable' });
    await failed;

    expect(catalogue.status()).toBe('error');
    expect(catalogue.error()).toContain('could not be loaded');
    expect(catalogue.products()).toEqual([]);
    expect(catalogue.categories()).toEqual([]);

    const retried = catalogue.retry();
    expect(catalogue.status()).toBe('loading');
    expect(catalogue.error()).toBe('');
    expectFirstPage();
    await retried;

    expect(catalogue.status()).toBe('ready');
    expect(catalogue.products()).toHaveLength(1);
  });

  it('appends the next page on loadMore and stops when the page is not full', async () => {
    const fullPage = Array.from({ length: 100 }, (_, index) => rawProduct(index + 1, `Dish ${index + 1}`));
    const pending = catalogue.load();
    http.expectOne(CATEGORIES).flush([]);
    http.expectOne(productUrl('pageSize=100')).flush(fullPage);
    await pending;
    expect(catalogue.hasMore()).toBe(true);

    const more = catalogue.loadMore();
    expect(catalogue.loadingMore()).toBe(true);
    http.expectOne(productUrl('page=2&pageSize=100')).flush([rawProduct(101, 'Dish 101')]);
    await more;

    expect(catalogue.loadingMore()).toBe(false);
    expect(catalogue.products()).toHaveLength(101);
    expect(catalogue.hasMore()).toBe(false);

    // Nothing more to fetch: no request is made.
    await catalogue.loadMore();
  });

  it('keeps the existing products when loading more fails and allows another try', async () => {
    const fullPage = Array.from({ length: 100 }, (_, index) => rawProduct(index + 1, `Dish ${index + 1}`));
    const pending = catalogue.load();
    http.expectOne(CATEGORIES).flush([]);
    http.expectOne(productUrl('pageSize=100')).flush(fullPage);
    await pending;

    const failed = catalogue.loadMore();
    http.expectOne(productUrl('page=2&pageSize=100')).flush('boom', { status: 500, statusText: 'Server Error' });
    await failed;

    expect(catalogue.loadMoreError()).toContain('could not be loaded');
    expect(catalogue.loadingMore()).toBe(false);
    expect(catalogue.products()).toHaveLength(100);
    expect(catalogue.hasMore()).toBe(true);
    expect(catalogue.status()).toBe('ready');

    const retried = catalogue.loadMore();
    http.expectOne(productUrl('page=2&pageSize=100')).flush([rawProduct(101, 'Dish 101')]);
    await retried;

    expect(catalogue.loadMoreError()).toBe('');
    expect(catalogue.products()).toHaveLength(101);
  });
});
