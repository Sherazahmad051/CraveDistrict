import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonDirective } from '../buttons/button.directive';

/** Inline load failure with a retry action. The message is announced as an alert. */
@Component({
  selector: 'app-error-state',
  imports: [ButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="alert" class="flex flex-col items-start gap-3 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p class="font-semibold text-ink">{{ title() }}</p>
        <p class="mt-0.5 text-sm cd-muted">{{ message() }}</p>
      </div>
      @if (showRetry()) {
        <button type="button" appButton variant="secondary" size="sm" (click)="retry.emit()">{{ retryLabel() }}</button>
      }
    </div>
  `,
  host: { class: 'block' },
})
export class ErrorState {
  readonly title = input('Could not load this');
  readonly message = input('Check your connection and try again.');
  readonly retryLabel = input('Try again');
  readonly showRetry = input(true);
  readonly retry = output<void>();
}
