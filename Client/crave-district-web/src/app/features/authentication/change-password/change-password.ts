import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ROLE_GROUPS } from '../../../core/guards/role.guard';
import { NotificationService } from '../../../core/services/notification.service';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { Field } from '../../../shared/ui/inputs/field';
import { InputDirective } from '../../../shared/ui/inputs/input.directive';

/**
 * Self-service password change for signed-in staff. On success the API revokes every session of
 * the account (including this one), so the user is sent back to their area's login screen.
 */
@Component({
  selector: 'app-change-password',
  imports: [ButtonDirective, Field, InputDirective, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-md px-4 py-10 md:py-14">
      <h1 class="text-4xl font-bold">Change Password</h1>
      <p class="mt-2 text-sm cd-muted">Changing your password signs this account out on every device. You then sign in again with the new password.</p>

      <form class="cd-card mt-5 space-y-4 p-5" novalidate
            (submit)="$event.preventDefault(); submit(currentPassword.value, newPassword.value, confirmPassword.value)">
        <app-field label="Current password" for="current-password">
          <input #currentPassword id="current-password" appInput type="password" required autocomplete="current-password" />
        </app-field>
        <app-field label="New password" for="new-password" hint="Use a new password you do not use anywhere else.">
          <input #newPassword id="new-password" appInput type="password" required autocomplete="new-password" />
        </app-field>
        <app-field label="Confirm new password" for="confirm-password">
          <input #confirmPassword id="confirm-password" appInput type="password" required autocomplete="new-password" />
        </app-field>
        @if (error()) {
          <p class="rounded-xl bg-danger-bg px-4 py-3 text-sm font-medium text-danger-ink" role="alert">{{ error() }}</p>
        }
        <button type="submit" appButton variant="primary" size="lg" [block]="true" [disabled]="saving()"
                [attr.aria-busy]="saving()">
          {{ saving() ? 'Saving...' : 'Change password' }}
        </button>
      </form>
      <a routerLink="/" class="cd-link mt-5 inline-block text-sm">Back to home</a>
    </section>
  `,
})
export class ChangePassword {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  protected readonly error = signal('');
  protected readonly saving = signal(false);

  protected submit(currentPassword: string, newPassword: string, confirmPassword: string): void {
    if (this.saving()) return;
    this.error.set('');
    if (!currentPassword || !newPassword) {
      this.error.set('Enter your current password and a new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      this.error.set('New password and confirmation do not match.');
      return;
    }
    // Kitchen-only staff cannot sign in through the POS screen, so pick the login of their area.
    const roles = this.auth.roles();
    const loginUrl = ROLE_GROUPS.pos.some(role => roles.includes(role)) ? '/pos/login' : '/kitchen/login';
    this.saving.set(true);
    this.auth.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.saving.set(false);
        this.notifications.success('Password changed. Sign in again with your new password.');
        void this.router.navigateByUrl(loginUrl);
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(error.error?.detail ?? 'Password could not be changed. Check your details and try again.');
      },
    });
  }
}
