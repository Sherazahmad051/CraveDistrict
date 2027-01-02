import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The message line shared by admin screens: a confirmation as status, a failure as alert. */
@Component({
  selector: 'app-admin-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (message()) {
      <p class="rounded-xl px-4 py-3 text-sm font-medium"
         [class.bg-danger-bg]="failed()" [class.text-danger-ink]="failed()"
         [class.bg-success-bg]="!failed()" [class.text-success-ink]="!failed()"
         [attr.role]="failed() ? 'alert' : 'status'">{{ message() }}</p>
    }
  `,
  host: { class: 'block' },
})
export class AdminStatus {
  readonly message = input.required<string>();
  readonly failed = input(false);
}
