import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ROLE_GROUPS } from '../../../core/guards/role.guard';
import { NotificationService } from '../../../core/services/notification.service';

/**
 * Self-service password change for signed-in staff. On success the API revokes every session of
 * the account (including this one), so the user is sent back to their area's login screen.
 */
@Component({
  selector: 'app-change-password',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-md space-y-4 p-8">
      <h1 class="text-4xl font-bold">Change Password</h1>
      <p class="text-sm">Changing your password signs this account out on every device.</p>
      <form class="space-y-3"
            (submit)="$event.preventDefault(); submit(currentPassword.value, newPassword.value, confirmPassword.value)">
        <label class="block">Current password
          <input #currentPassword type="password" required autocomplete="current-password"
                 class="w-full rounded border bg-white p-3">
        </label>
        <label class="block">New password
          <input #newPassword type="password" required autocomplete="new-password"
                 class="w-full rounded border bg-white p-3">
        </label>
        <label class="block">Confirm new password
          <input #confirmPassword type="password" required autocomplete="new-password"
                 class="w-full rounded border bg-white p-3">
        </label>
        <button class="w-full rounded-full bg-ember p-4 font-semibold text-white" [disabled]="saving()">
          {{ saving() ? 'Saving...' : 'Change password' }}
        </button>
        <p role="alert" class="text-sm font-semibold text-ember">{{ error() }}</p>
      </form>
      <a routerLink="/" class="inline-block underline">Back to home</a>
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
