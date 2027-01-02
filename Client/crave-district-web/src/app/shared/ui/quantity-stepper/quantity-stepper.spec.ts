import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { QuantityStepper } from './quantity-stepper';

describe('QuantityStepper', () => {
  beforeEach(() => TestBed.resetTestingModule());

  function create(value: number, min = 1, max = 5) {
    const fixture = TestBed.createComponent(QuantityStepper);
    fixture.componentRef.setInput('value', value);
    fixture.componentRef.setInput('min', min);
    fixture.componentRef.setInput('max', max);
    fixture.componentRef.setInput('label', 'Burger quantity');
    fixture.detectChanges();
    const emitted: number[] = [];
    fixture.componentInstance.valueChange.subscribe(next => emitted.push(next));
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
    return { fixture, emitted, minus: buttons[0], plus: buttons[1] };
  }

  it('emits one step up and down inside the bounds', () => {
    const { minus, plus, emitted } = create(2);

    plus.click();
    minus.click();

    expect(emitted).toEqual([3, 1]);
  });

  it('disables the button at each bound and never emits out of range', () => {
    const atMin = create(1);
    expect(atMin.minus.disabled).toBe(true);
    expect(atMin.plus.disabled).toBe(false);

    const atMax = create(5);
    expect(atMax.plus.disabled).toBe(true);
    expect(atMax.minus.disabled).toBe(false);
  });

  it('disables both buttons when disabled is set', () => {
    const fixture = TestBed.createComponent(QuantityStepper);
    fixture.componentRef.setInput('value', 2);
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];

    expect(buttons.every(button => button.disabled)).toBe(true);
  });
});
