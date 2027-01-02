import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../catalog/catalog.models';
import { OrderApi } from '../../orders/order-api';
import { PosStore } from '../pos.store';
import { PosCart } from './pos-cart';

const burger: Product = {
  id: '1', slug: 'zinger-burger', name: 'Zinger Burger', description: '', category: 'burgers',
  variants: [{ id: '10', name: 'Regular', price: 450 }, { id: '11', name: 'Large', price: 550 }],
  addons: [{ id: '20', name: 'Extra Cheese', price: 80 }],
};

describe('PosCart', () => {
  let store: PosStore;
  let fixture: ComponentFixture<PosCart>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [PosCart],
      providers: [{ provide: OrderApi, useValue: { placePosOrder: vi.fn(), takePayment: vi.fn() } }],
    });
    store = TestBed.inject(PosStore);
    fixture = TestBed.createComponent(PosCart);
  });

  function render(): void {
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
  }

  function stepperButtons(): HTMLButtonElement[] {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('app-quantity-stepper button'));
  }

  it('shows the empty ticket prompt when there are no lines', () => {
    render();
    expect(text()).toContain('Add products to start.');
    expect(fixture.nativeElement.querySelector('ul')).toBeNull();
  });

  it('shows each line with extras, line total and a touch quantity stepper', () => {
    store.add(burger, burger.variants[1], [burger.addons[0]]);
    render();

    expect(text()).toContain('Zinger Burger (Large)');
    expect(text()).toContain('+ Extra Cheese');
    expect(text()).toContain('Rs. 630');
    expect(text()).toContain('1 item');

    expect(stepperButtons()[0].disabled).toBe(true);
    stepperButtons()[1].click();
    render();
    expect(store.lines()[0].quantity).toBe(2);
    expect(text()).toContain('Rs. 1,260');
    expect(text()).toContain('2 items');

    stepperButtons()[0].click();
    render();
    expect(store.lines()[0].quantity).toBe(1);
  });

  it('removes a line with the Remove button and disables editing while the ticket is locked', () => {
    store.add(burger, burger.variants[0], []);
    store.add(burger, burger.variants[1], []);
    render();

    const remove = Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'))
      .find(button => button.getAttribute('aria-label') === 'Remove Zinger Burger')!;
    remove.click();
    render();
    expect(store.lines()).toHaveLength(1);
    expect(store.lines()[0].variant.name).toBe('Large');

    store.busy.set(true);
    render();
    const buttons = Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'));
    expect(buttons.length).toBeGreaterThan(0);
    expect(buttons.every(button => button.disabled)).toBe(true);
  });
});
