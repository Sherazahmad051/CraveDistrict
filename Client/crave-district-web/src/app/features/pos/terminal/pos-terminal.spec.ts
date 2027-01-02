import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogApi, type CatalogStatus } from '../../catalog/catalog-api';
import type { Product } from '../../catalog/catalog.models';
import { OrderApi } from '../../orders/order-api';
import { PosStore } from '../pos.store';
import { PosTerminal } from './pos-terminal';

const burger: Product = {
  id: '1', slug: 'zinger-burger', name: 'Zinger Burger', description: '', category: 'burgers',
  variants: [{ id: '10', name: 'Regular', price: 450 }, { id: '11', name: 'Large', price: 550 }],
  addons: [{ id: '20', name: 'Extra Cheese', price: 80 }],
};
const cola: Product = {
  id: '2', slug: 'cola', name: 'Cola', description: '', category: 'drinks',
  variants: [{ id: '30', name: 'Regular', price: 150 }],
  addons: [],
};

describe('PosTerminal', () => {
  const status = signal<CatalogStatus>('ready');
  const error = signal('');
  const products = signal<Product[]>([burger, cola]);
  const retry = vi.fn();
  const catalogue = { status, error, products, retry };

  let store: PosStore;
  let fixture: ComponentFixture<PosTerminal>;

  beforeEach(() => {
    status.set('ready');
    error.set('');
    products.set([burger, cola]);
    retry.mockReset();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [PosTerminal],
      providers: [
        { provide: CatalogApi, useValue: catalogue },
        { provide: OrderApi, useValue: { placePosOrder: vi.fn(), takePayment: vi.fn() } },
      ],
    });
    store = TestBed.inject(PosStore);
    fixture = TestBed.createComponent(PosTerminal);
    fixture.detectChanges();
  });

  function text(): string {
    return (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
  }

  function search(value: string): void {
    const input = fixture.nativeElement.querySelector('#pos-search') as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function addButton(label: string): HTMLButtonElement {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button[appButton]'))
      .find(button => button.getAttribute('aria-label') === label)!;
  }

  it('adds the chosen size with the ticked extras to the ticket and clears the extras', () => {
    const checkbox = fixture.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement;
    checkbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    addButton('Add Zinger Burger, Large, Rs. 550').click();
    fixture.detectChanges();

    expect(store.lines()).toHaveLength(1);
    expect(store.lines()[0]).toMatchObject({ variant: burger.variants[1], quantity: 1 });
    expect(store.lines()[0].addons).toEqual([burger.addons[0]]);
    expect((fixture.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement).checked).toBe(false);
  });

  it('filters by name and offers a clear action when nothing matches', () => {
    search('zzz');
    expect(text()).toContain('No dishes match');
    expect(text()).toContain('zzz');

    const clear = Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'))
      .find(button => button.textContent?.trim() === 'Clear search')!;
    clear.click();
    fixture.detectChanges();

    expect((fixture.nativeElement.querySelector('#pos-search') as HTMLInputElement).value).toBe('');
    expect(text()).toContain('Zinger Burger');
    expect(text()).toContain('Cola');
  });

  it('shows a loading skeleton and a retryable error state from the catalogue', () => {
    status.set('loading');
    products.set([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cd-skeleton')).not.toBeNull();
    expect(text()).toContain('Loading dishes');

    status.set('error');
    error.set('The menu could not be loaded. Check your connection and try again.');
    fixture.detectChanges();
    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('The menu could not be loaded');
    (alert.querySelector('button') as HTMLButtonElement).click();
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('shows an empty menu message when there are no dishes at all', () => {
    products.set([]);
    fixture.detectChanges();
    expect(text()).toContain('No dishes on the menu yet');
  });

  it('focuses the search box with F2', () => {
    const input = fixture.nativeElement.querySelector('#pos-search') as HTMLInputElement;
    expect(document.activeElement).not.toBe(input);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2' }));

    expect(document.activeElement).toBe(input);
  });
});
