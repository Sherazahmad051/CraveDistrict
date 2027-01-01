import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { PreparationStatus, kitchenStatusLabel, nextKitchenStatus } from './preparation-status';

describe('kitchen status helpers', () => {
  it('labels Confirmed as New and leaves other statuses unchanged', () => {
    expect(kitchenStatusLabel('Confirmed')).toBe('New');
    expect(kitchenStatusLabel('Preparing')).toBe('Preparing');
    expect(kitchenStatusLabel('Ready')).toBe('Ready');
  });

  it('advances Confirmed to Preparing to Ready and stops at Ready', () => {
    expect(nextKitchenStatus('Confirmed')).toBe('Preparing');
    expect(nextKitchenStatus('Preparing')).toBe('Ready');
    expect(nextKitchenStatus('Ready')).toBeNull();
  });
});

describe('PreparationStatus', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('renders the friendly label and status tone', async () => {
    const fixture = TestBed.createComponent(PreparationStatus);
    fixture.componentRef.setInput('status', 'Confirmed');
    fixture.detectChanges();
    await fixture.whenStable();
    const span = fixture.nativeElement.querySelector('span') as HTMLSpanElement;

    expect(span.textContent?.trim()).toBe('New');
    expect(span.className).toContain('bg-mustard');

    fixture.componentRef.setInput('status', 'Preparing');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(span.textContent?.trim()).toBe('Preparing');
    expect(span.className).toContain('bg-ember');

    fixture.componentRef.setInput('status', 'Ready');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(span.textContent?.trim()).toBe('Ready');
    expect(span.className).toContain('bg-charcoal');
  });
});
