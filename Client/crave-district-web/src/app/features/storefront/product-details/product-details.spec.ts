import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogApi, type CatalogStatus } from '../../catalog/catalog-api';
import type { Product } from '../../catalog/catalog.models';
import { CartStore } from '../cart/cart.store';
import { ProductPage } from './product-details';

const burger: Product = {
  id: '1', slug: 'zinger-burger', name: 'Zinger Burger', description: 'Crispy chicken fillet', category: 'burgers',
  variants: [{ id: '10', name: 'Regular', price: 450 }, { id: '11', name: 'Large', price: 550 }],
  addons: [{ id: '100', name: 'Extra Cheese', price: 80 }, { id: '101', name: 'Cola', price: 150 }],
};

describe('ProductPage', () => {
  const status = signal<CatalogStatus>('ready');
  const error = signal('');
  const products = signal<Product[]>([burger]);
  const retry = vi.fn();
  const add = vi.fn();
  let navigateByUrl: ReturnType<typeof vi.spyOn>;

  const catalogue = {
    status, error,
    products,
    bySlug: (slug: string) => products().find(product => product.slug === slug),
    categoryName: (slug: string) => slug === 'burgers' ? 'Burgers' : slug,
    retry,
  };

  let fixture: ComponentFixture<ProductPage>;

  beforeEach(() => {
    status.set('ready');
    error.set('');
    products.set([burger]);
    retry.mockReset();
    add.mockReset();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [ProductPage],
      providers: [
        provideRouter([]),
        { provide: CatalogApi, useValue: catalogue },
        { provide: CartStore, useValue: { add } },
      ],
    });
    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(ProductPage);
    fixture.componentRef.setInput('slug', 'zinger-burger');
    fixture.detectChanges();
  });

  function buttonText(): string {
    const button = fixture.nativeElement.querySelector('button[appButton]') as HTMLButtonElement;
    return button.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  it('shows the dish, options and a running price that updates with quantity and extras', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Zinger Burger');
    expect(text).toContain('Crispy chicken fillet');
    expect(text).toContain('Burgers');
    expect(buttonText()).toBe('Add to cart · Rs. 450');

    // Pick the Large size.
    const radios = Array.from<HTMLInputElement>(fixture.nativeElement.querySelectorAll('input[type="radio"]'));
    radios[1].dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(buttonText()).toBe('Add to cart · Rs. 550');

    // Add Extra Cheese and increase quantity to 2.
    const checkboxes = Array.from<HTMLInputElement>(fixture.nativeElement.querySelectorAll('input[type="checkbox"]'));
    checkboxes[0].dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const plus = Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('app-quantity-stepper button'))[1];
    plus.click();
    fixture.detectChanges();
    expect(buttonText()).toBe('Add to cart · Rs. 1,260');
  });

  it('adds the chosen variant, extras and quantity to the cart and opens the cart', () => {
    const checkboxes = Array.from<HTMLInputElement>(fixture.nativeElement.querySelectorAll('input[type="checkbox"]'));
    checkboxes[1].dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const plus = Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('app-quantity-stepper button'))[1];
    plus.click();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('button[appButton]') as HTMLButtonElement).click();

    expect(add).toHaveBeenCalledWith({ productId: '1', variantId: '10', addonIds: ['101'], quantity: 2 });
    expect(navigateByUrl).toHaveBeenCalledWith('/cart');
  });

  it('shows a loading state while the catalogue loads', () => {
    status.set('loading');
    products.set([]);
    fixture.componentRef.setInput('slug', 'zinger-burger');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.cd-skeleton')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Loading dish');
  });

  it('shows a retryable error when the catalogue failed to load', () => {
    status.set('error');
    error.set('The menu could not be loaded.');
    products.set([]);
    fixture.componentRef.setInput('slug', 'zinger-burger');
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('This dish could not be loaded');
    const retryButton = alert.querySelector('button') as HTMLButtonElement;
    retryButton.click();
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('offers a way back to the menu when the dish is not on the menu', () => {
    fixture.componentRef.setInput('slug', 'retired-dish');
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain("This dish isn't on the menu");
    expect(fixture.nativeElement.querySelector('a[href="/menu"]')).not.toBeNull();
  });
});
