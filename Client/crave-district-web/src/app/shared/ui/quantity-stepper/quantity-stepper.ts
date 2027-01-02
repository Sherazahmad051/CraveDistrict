import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Touch-friendly minus / value / plus control used in the cart, product page and POS ticket. */
@Component({
  selector: 'app-quantity-stepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="inline-flex items-center rounded-full border border-line-strong bg-surface" role="group" [attr.aria-label]="label()">
      <button type="button" class="grid size-11 place-items-center rounded-full text-xl font-semibold text-ink hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
              [disabled]="disabled() || value() <= min()" [attr.aria-label]="'Decrease ' + label()" (click)="step(-1)">−</button>
      <span class="min-w-9 text-center text-base font-semibold tabular-nums" aria-live="polite">{{ value() }}</span>
      <button type="button" class="grid size-11 place-items-center rounded-full text-xl font-semibold text-ink hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
              [disabled]="disabled() || value() >= max()" [attr.aria-label]="'Increase ' + label()" (click)="step(1)">+</button>
    </div>
  `,
})
export class QuantityStepper {
  readonly value = input.required<number>();
  readonly min = input(1);
  readonly max = input(50);
  readonly label = input('quantity');
  readonly disabled = input(false);
  readonly valueChange = output<number>();

  protected step(direction: 1 | -1): void {
    if (this.disabled()) return;
    const next = Math.min(this.max(), Math.max(this.min(), this.value() + direction));
    if (next !== this.value()) this.valueChange.emit(next);
  }
}
