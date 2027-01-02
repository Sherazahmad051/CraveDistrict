import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';

/**
 * Header/sidebar controls for a signed-in staff session: change password and sign out.
 * Renders nothing for guests (storefront visitors) and on the login screens.
 */
@Component({
  selector: 'app-session-menu',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (auth.isAuthenticated()) {
      <div class="flex flex-wrap items-center gap-2 text-sm">
        <a routerLink="/account/password" class="rounded-lg px-2 py-2 underline underline-offset-4 hover:bg-white/10">Change password</a>
        <button type="button" (click)="auth.logout()"
                class="rounded-lg border border-current px-3 py-2 font-semibold hover:bg-white/10">Sign out</button>
      </div>
    }
  `,
})
export class SessionMenu {
  protected readonly auth = inject(AuthService);
}
