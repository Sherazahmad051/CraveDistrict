import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Slip } from '../billing.models';
import { ReceiptSlip } from './receipt-slip';

function slip(overrides: Partial<Slip> = {}): Slip {
  return {
    restaurant: 'Crave District', address: '12 Main Blvd', phone: '03001234567',
    number: 'CD-270101-ABC', type: 'Takeaway', tableNumber: null, createdAt: '2027-01-01T10:30:00Z',
    items: [
      { name: 'Zinger Burger', variant: 'Regular', addons: 'Extra Cheese', quantity: 2, unitPrice: 530, lineTotal: 1060 },
    ],
    subtotal: 1060, tax: 0, deliveryFee: 0, total: 1060,
    payment: { id: 7, method: 'Cash', tendered: 1200, change: 140 },
    ...overrides,
  };
}

function render(value: Slip, width?: number): { fixture: ComponentFixture<ReceiptSlip>; text: string } {
  const fixture = TestBed.createComponent(ReceiptSlip);
  fixture.componentRef.setInput('slip', value);
  if (width !== undefined) fixture.componentRef.setInput('width', width);
  fixture.detectChanges();
  const text = (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ').trim();
  return { fixture, text };
}

describe('ReceiptSlip', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('renders the restaurant header, items, totals and payment', () => {
    const { text } = render(slip());

    expect(text).toContain('Crave District');
    expect(text).toContain('12 Main Blvd');
    expect(text).toContain('03001234567');
    expect(text).toContain('Receipt #7');
    expect(text).toContain('CD-270101-ABC');
    expect(text).toContain('Takeaway');
    expect(text).toContain('2 x Zinger Burger (Regular)');
    expect(text).toContain('+ Extra Cheese');
    expect(text).toContain('@ 530');
    expect(text).toContain('1,060');
    expect(text).toContain('Subtotal');
    expect(text).toContain('TOTAL Rs.');
    expect(text).toContain('Cash received');
    expect(text).toContain('1,200');
    expect(text).toContain('Change');
    expect(text).toContain('140');
  });

  it('shows the discount row with the promo code', () => {
    const { text } = render(slip({ subtotal: 1060, discountCode: 'SAVE10', discountAmount: 106, total: 954 }));

    expect(text).toContain('Discount (SAVE10)');
    expect(text).toContain('-106');
    expect(text).toContain('954');
  });

  it('shows the discount row without parentheses when the order has no code', () => {
    const { text } = render(slip({ discountCode: null, discountAmount: 50, total: 1010 }));

    expect(text).toContain('Discount');
    expect(text).not.toContain('Discount (');
    expect(text).toContain('-50');
  });

  it('hides the discount row when nothing was discounted', () => {
    expect(render(slip()).text).not.toContain('Discount');
    expect(render(slip({ discountCode: 'SAVE10', discountAmount: 0 })).text).not.toContain('Discount');
  });

  it('shows the table number for dine-in orders only', () => {
    expect(render(slip({ type: 'DineIn', tableNumber: '12' })).text).toContain('DineIn Table 12');
    expect(render(slip()).text).not.toContain('Table');
  });

  it('skips the add-ons line for items without add-ons', () => {
    const { text } = render(slip({
      items: [{ name: 'Fries', variant: 'Regular', addons: '', quantity: 1, unitPrice: 200, lineTotal: 200 }],
    }));

    expect(text).toContain('1 x Fries (Regular)');
    expect(text).not.toContain('+');
  });

  it('uses 72mm paper by default and honours a custom width', () => {
    const standard = render(slip()).fixture.nativeElement.querySelector('article') as HTMLElement;
    expect(standard.style.width).toBe('72mm');

    const narrow = render(slip(), 58).fixture.nativeElement.querySelector('article') as HTMLElement;
    expect(narrow.style.width).toBe('58mm');
  });
});
