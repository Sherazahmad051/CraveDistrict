import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogApi, type CatalogStatus } from '../../catalog/catalog-api';
import type { Category, Product } from '../../catalog/catalog.models';
import { About } from '../about/about';
import { Home } from './home';

const burger: Product = {
  id: '1', slug: 'zinger-burger', name: 'Zinger Burger', description: 'Crispy chicken', category: 'burgers', featured: true,
  variants: [{ id: '10', name: 'Regular', price: 450 }], addons: [],
};
const fries: Product = {
  id: '2', slug: 'fries', name: 'Fries', description: 'Hot and salted', category: 'sides',
  variants: [{ id: '20', name: 'Regular', price: 200 }], addons: [],
};

describe('Home', () => {
  const status = signal<CatalogStatus>('ready');
  const error = signal('');
  const categories = signal<Category[]>([{ slug: 'burgers', name: 'Burgers' }]);
  const products = signal<Product[]>([burger, fries]);
  const retry = vi.fn();

  const catalogue = {
    status, error, categories, products, retry,
    categoryName: (slug: string) => slug,
    hasMore: signal(false), loadingMore: signal(false), loadMoreError: signal(''), loadMore: vi.fn(), load: vi.fn(),
  };

  beforeEach(() => {
    status.set('ready');
    error.set('');
    categories.set([{ slug: 'burgers', name: 'Burgers' }]);
    products.set([burger, fries]);
    retry.mockReset();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([]), { provide: CatalogApi, useValue: catalogue }],
    });
  });

  it('renders the brand hero, live categories and the live dishes', () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Big flavour.');
    expect(text).toContain('Burgers');
    expect(text).toContain('Zinger Burger');
    expect(text).not.toContain('Fries');
    expect(text).toContain('Featured dishes');
    expect(fixture.nativeElement.querySelectorAll('a[href="/menu"]').length).toBeGreaterThan(0);
  });

  it('falls back to the first dishes when no product is flagged as featured', () => {
    products.set([fries]);
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Straight from the kitchen');
    expect(fixture.nativeElement.textContent).toContain('Fries');
  });

  it('shows loading skeletons while the catalogue loads', () => {
    status.set('loading');
    products.set([]);
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.cd-skeleton').length).toBeGreaterThan(0);
    expect(fixture.nativeElement.textContent).not.toContain('Zinger Burger');
  });

  it('shows an error state with a retry that reloads the catalogue', () => {
    status.set('error');
    error.set('The menu could not be loaded. Check your connection and try again.');
    categories.set([]);
    products.set([]);
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();

    const alerts = Array.from(fixture.nativeElement.querySelectorAll('[role="alert"]')) as HTMLElement[];
    expect(alerts.length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('The menu could not be loaded');

    const retryButtons = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
    expect(retryButtons.length).toBeGreaterThan(0);
    retryButtons.forEach(button => button.click());
    expect(retry).toHaveBeenCalled();
  });

  it('shows an empty state when the menu has no dishes yet', () => {
    categories.set([]);
    products.set([]);
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('The menu is being updated');
  });
});

describe('About', () => {
  it('only describes capabilities the restaurant actually offers', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [About], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(About);
    fixture.detectChanges();
    const text = (fixture.nativeElement.textContent as string).toLowerCase();

    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('About Crave District');
    expect(text).toContain('dine-in');
    expect(text).toContain('takeaway');
    expect(text).toContain('delivery');
    // Removed claims that the app does not support.
    expect(text).not.toContain('call ahead');
    expect(text).not.toContain('from the table');
    expect(text).not.toContain('kitchen to your door');
  });
});
