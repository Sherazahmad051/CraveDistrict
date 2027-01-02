import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Field } from './field';
import { InputDirective } from './input.directive';
import { ButtonDirective } from '../buttons/button.directive';
import { Badge } from '../badges/badge';

@Component({
  imports: [Field, InputDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-field label="Phone" for="phone" hint="11 digits starting 03" [error]="error()">
      <input id="phone" appInput [attr.aria-invalid]="error() ? 'true' : null" aria-describedby="phone-error" />
    </app-field>
  `,
})
class FieldHost {
  readonly error = signal('');
}

@Component({
  imports: [ButtonDirective, Badge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button appButton variant="brand" size="lg" [block]="true" class="mt-5">Order now</button>
    <a appButton variant="secondary" href="/menu">Menu</a>
    <app-badge tone="success">Paid</app-badge>
  `,
})
class ButtonHost {}

describe('Field', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('associates the visible label with the control and shows the hint until an error replaces it', () => {
    const fixture = TestBed.createComponent(FieldHost);
    fixture.detectChanges();

    const label = fixture.nativeElement.querySelector('label') as HTMLLabelElement;
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    expect(label.getAttribute('for')).toBe('phone');
    expect(label.textContent).toContain('Phone');
    expect(input.id).toBe('phone');
    expect(input.classList.contains('cd-input')).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('11 digits starting 03');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();

    fixture.componentInstance.error.set('Enter an 11-digit number.');
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent?.trim()).toBe('Enter an 11-digit number.');
    expect(fixture.nativeElement.textContent).not.toContain('11 digits starting 03');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('phone-error');
  });

  it('applies shared button and badge classes', () => {
    const fixture = TestBed.createComponent(ButtonHost);
    fixture.detectChanges();

    const [button, link] = Array.from(fixture.nativeElement.querySelectorAll('button, a')) as HTMLElement[];
    expect(button.className).toContain('bg-mustard');
    expect(button.className).toContain('min-h-13');
    expect(button.className).toContain('w-full');
    // Classes written in the template must survive the directive's host class binding.
    expect(button.className).toContain('mt-5');
    expect(link.className).toContain('border-line-strong');
    expect(link.className).not.toContain('w-full');
    const badge = fixture.nativeElement.querySelector('app-badge span') as HTMLElement;
    expect(badge.textContent?.trim()).toBe('Paid');
    expect(badge.className).toContain('bg-success-bg');
  });
});
