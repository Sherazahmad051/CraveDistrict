import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { Field } from '../../../shared/ui/inputs/field';
import { InputDirective } from '../../../shared/ui/inputs/input.directive';

/**
 * Staff sign-in shared by the POS, Kitchen and Admin areas. `next` is the screen to open after
 * signing in (POS login has none and lands on Billing). Errors are mapped to plain sentences:
 * 401 is a wrong email or password, 0 means the API could not be reached, 429 is the rate limit.
 */
@Component({
  selector: 'app-login',
  imports: [ButtonDirective, Field, InputDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-sm px-4 py-10 md:py-16">
      <h1 class="text-4xl font-bold">Staff Login</h1>
      <p class="mt-2 text-sm cd-muted">Sign in with the staff account your administrator created for you.</p>

      <form class="cd-card mt-5 space-y-4 p-5" novalidate
            (submit)="$event.preventDefault(); login(email.value, password.value)">
        <app-field label="Email" for="login-email">
          <input #email id="login-email" appInput type="email" autocomplete="username" required
                 [attr.aria-invalid]="error() ? 'true' : null" />
        </app-field>
        <app-field label="Password" for="login-password">
          <input #password id="login-password" appInput type="password" autocomplete="current-password" required
                 [attr.aria-invalid]="error() ? 'true' : null" />
        </app-field>
        @if (error()) {
          <p class="rounded-xl bg-danger-bg px-4 py-3 text-sm font-medium text-danger-ink" role="alert">{{ error() }}</p>
        }
        <button type="submit" appButton variant="primary" size="lg" [block]="true" [disabled]="saving()"
                [attr.aria-busy]="saving()">
          {{ saving() ? 'Signing in...' : 'Sign in' }}
        </button>
      </form>
    </section>
  `,
})
export class Login {
  readonly next = input<string | undefined>();
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly error = signal('');
  protected readonly saving = signal(false);

  protected login(email: string, password: string): void {
    if (this.saving()) return;
    this.error.set('');
    this.saving.set(true);
    this.auth.login(email, password).subscribe({
      next: () => {
        this.saving.set(false);
        void this.router.navigateByUrl(this.next() ?? '/pos/billing');
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(loginErrorText(error));
      },
    });
  }
}

/** Plain-language failure text for a sign-in attempt. */
export function loginErrorText(error: HttpErrorResponse): string {
  if (error.status === 401) return 'Email or password is incorrect.';
  if (error.status === 429) return 'Too many sign-in attempts. Wait a minute and try again.';
  if (error.status === 0) return 'Cannot reach the server. Check your connection and try again.';
  return error.error?.detail ?? 'Sign in failed. Check your details and try again.';
}
