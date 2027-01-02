import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Form field wrapper: visible label, projected control and optional hint / error text.
 * Pair with `<input appInput>` and set the same `for`/`id` so the label is associated.
 */
@Component({
  selector: 'app-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-1.5">
      <label [attr.for]="for() || null" class="cd-label">
        {{ label() }}
        @if (optional()) { <span class="font-normal cd-muted">(optional)</span> }
      </label>
      <ng-content />
      @if (hint() && !error()) {
        <p class="text-xs cd-muted">{{ hint() }}</p>
      }
      @if (error()) {
        <p [id]="errorId()" class="text-sm font-medium text-danger-ink" role="alert">{{ error() }}</p>
      }
    </div>
  `,
  host: { class: 'block' },
})
export class Field {
  readonly label = input.required<string>();
  /** Id of the projected control; also used to derive the error id when an error is shown. */
  readonly for = input<string>('');
  readonly hint = input('');
  readonly error = input('');
  readonly optional = input(false);
  /** Convenience id callers can put in the control's aria-describedby while an error is shown. */
  protected readonly errorId = computed(() => (this.for() ? `${this.for()}-error` : null));
}
