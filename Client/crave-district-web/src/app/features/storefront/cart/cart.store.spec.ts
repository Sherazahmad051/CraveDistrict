import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { CatalogApi } from '../../catalog/catalog-api';
import type { Product } from '../../catalog/catalog.models';
import { CartStore, type CartLine } from './cart.store';

const burger: Product = {
  id: '1', slug: 'zinger-burger', name: 'Zinger Burger', description: 'Crispy chicken', category: 'burgers',
  variants: [{ id: '10', name: 'Regular', price: 450 }, { id: '11', name: 'Large', price: 550 }],
  addons: [
    { id: '20', name: 'Extra Cheese', price: 80 },
    { id: '21', name: 'Cola', price: 150 },
    { id: '22', name: 'Garlic Sauce', price: 30 },
  ],
};
const fries: Product = {
  id: '2', slug: 'fries', name: 'Fries', description: '', category: 'sides',
  variants: [{ id: '30', name: 'Regular', price: 200 }], addons: [],
};
const products = [burger, fries];
const catalogue = { byId: (id: string) => products.find(product => product.id === id) };

const STORAGE_KEY = 'crave-cart';

function line(overrides: Partial<CartLine> = {}): CartLine {
  return { productId: '1', variantId: '10', addonIds: [], quantity: 1, ...overrides };
}

function createStore(): CartStore {
  TestBed.configureTestingModule({ providers: [{ provide: CatalogApi, useValue: catalogue }] });
  return TestBed.inject(CartStore);
}

describe('CartStore', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('starts empty', () => {
    const store = createStore();

    expect(store.items()).toEqual([]);
    expect(store.subtotal()).toBe(0);
    expect(store.count()).toBe(0);
  });

  it('looks up the variant price from the catalogue', () => {
    const store = createStore();
    store.add(line());

    expect(store.items()).toHaveLength(1);
    expect(store.items()[0]).toMatchObject({
      index: 0, product: burger, variant: burger.variants[0], addons: [], quantity: 1, total: 450,
    });
    expect(store.subtotal()).toBe(450);
    expect(store.count()).toBe(1);
  });

  it('prices add-ons and multiplies by quantity', () => {
    const store = createStore();
    store.add(line({ addonIds: ['21', '20'], quantity: 2 }));

    const item = store.items()[0];
    expect(item.addons.map(addon => addon.id)).toEqual(['20', '21']);
    expect(item.total).toBe((450 + 80 + 150) * 2);
    expect(store.subtotal()).toBe(1360);
    expect(store.count()).toBe(2);
  });

  it('merges identical lines regardless of add-on order and clamps to 50', () => {
    const store = createStore();
    store.add(line({ addonIds: ['20'], quantity: 1 }));
    store.add(line({ addonIds: ['20'], quantity: 2 }));

    expect(store.items()).toHaveLength(1);
    expect(store.items()[0].quantity).toBe(3);
    expect(store.count()).toBe(3);

    store.add(line({ addonIds: ['20'], quantity: 60 }));
    expect(store.items()[0].quantity).toBe(50);
    expect(store.subtotal()).toBe(50 * 530);
  });

  it('keeps lines with different add-ons or variants separate', () => {
    const store = createStore();
    store.add(line());
    store.add(line({ addonIds: ['20'] }));
    store.add(line({ variantId: '11' }));

    expect(store.items()).toHaveLength(3);
    expect(store.items().map(item => item.total)).toEqual([450, 530, 550]);
    expect(store.subtotal()).toBe(1530);
  });

  it('ignores add-on ids that are not on the product', () => {
    const store = createStore();
    store.add(line({ addonIds: ['20', '999'] }));

    expect(store.items()[0].addons.map(addon => addon.id)).toEqual(['20']);
    expect(store.items()[0].total).toBe(530);
    expect(store.subtotal()).toBe(530);
  });

  it('changes quantities by index, clamps at 50 and removes lines that reach zero', () => {
    const store = createStore();
    store.add(line({ quantity: 2 }));
    store.add({ productId: '2', variantId: '30', addonIds: [], quantity: 1 });

    store.change(0, 3);
    expect(store.items()[0].quantity).toBe(5);

    store.change(0, 50);
    expect(store.items()[0].quantity).toBe(50);

    store.change(1, -1);
    expect(store.items()).toHaveLength(1);
    expect(store.subtotal()).toBe(50 * 450);

    store.change(0, -50);
    expect(store.items()).toEqual([]);
    expect(store.subtotal()).toBe(0);
    expect(store.count()).toBe(0);
  });

  it('clears every line', () => {
    const store = createStore();
    store.add(line({ quantity: 2 }));
    store.add({ productId: '2', variantId: '30', addonIds: [], quantity: 1 });

    store.clear();

    expect(store.items()).toEqual([]);
    expect(store.subtotal()).toBe(0);
    expect(store.count()).toBe(0);
  });

  it('ignores lines whose product or variant is no longer in the catalogue', () => {
    const store = createStore();
    store.add(line({ productId: '999' }));
    store.add(line({ variantId: '99' }));

    expect(store.items()).toEqual([]);
    expect(store.subtotal()).toBe(0);
    expect(store.count()).toBe(0);
  });

  it('loads valid lines from storage and drops stale or corrupt entries', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([
      line({ quantity: 2 }),
      line({ quantity: 0 }),
      line({ quantity: 51 }),
      line({ quantity: 1.5 }),
      { productId: '1', variantId: '10', addonIds: [], quantity: '2' },
      { productId: '1', variantId: '10', quantity: 1 },
      null,
      'junk',
      { productId: '2', variantId: '30', addonIds: [], quantity: 3 },
    ]));

    const store = createStore();

    expect(store.items().map(item => [item.product.id, item.quantity, item.total]))
      .toEqual([['1', 2, 900], ['2', 3, 600]]);
    expect(store.subtotal()).toBe(1500);
    expect(store.count()).toBe(5);
  });

  it('starts empty when stored data is corrupt or not an array', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    expect(createStore().items()).toEqual([]);

    TestBed.resetTestingModule();
    localStorage.setItem(STORAGE_KEY, '{"lines":[]}');
    expect(createStore().items()).toEqual([]);
  });

  it('persists the current lines to localStorage', () => {
    const store = createStore();
    store.add(line({ addonIds: ['20'], quantity: 2 }));
    TestBed.tick();

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')).toEqual([
      { productId: '1', variantId: '10', addonIds: ['20'], quantity: 2 },
    ]);

    store.change(0, 1);
    TestBed.tick();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')).toEqual([
      { productId: '1', variantId: '10', addonIds: ['20'], quantity: 3 },
    ]);

    store.clear();
    TestBed.tick();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')).toEqual([]);
  });
});
