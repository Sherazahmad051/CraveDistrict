import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
import { AuthStore } from '../../../core/auth/auth.store';
import { Badge } from '../../../shared/ui/badges/badge';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { Field } from '../../../shared/ui/inputs/field';
import { InputDirective } from '../../../shared/ui/inputs/input.directive';
import { ConfirmService } from '../../../shared/ui/modals/confirm.service';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { EmptyState } from '../../../shared/ui/states/empty-state';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { AdminPage } from '../admin-page';
import { AdminStatus } from '../admin-status';

const ROLES = ['Cashier', 'Kitchen', 'Manager', 'Administrator'] as const;

interface UserRow {
  id: string;
  email: string;
  role: string;
  active: boolean;
}

/**
 * Staff accounts (Administrator only): add a user, change a role, disable or enable a user,
 * and set a temporary password. Role changes, disabling and password resets all sign the user
 * out on every device, so each is confirmed first. The signed-in administrator cannot disable
 * or re-role their own account (the row shows "(you)" and hides the role picker).
 */
@Component({
  selector: 'app-admin-users',
  imports: [
    AdminStatus, Badge, ButtonDirective, EmptyState, ErrorState, Field, InputDirective, PageHeader,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl space-y-5 p-4 md:py-6">
      <app-page-header title="Users" subtitle="Staff accounts, their roles and what they can open." />
      <app-admin-status [message]="message()" [failed]="failed()" />

      <section class="cd-card p-4" aria-labelledby="user-add-heading">
        <h2 id="user-add-heading" class="text-xl font-bold">Add user</h2>
        @for (v of [formVersion()]; track v) {
          <form class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_11rem_auto] lg:items-end"
                (submit)="$event.preventDefault(); add(email.value, password.value, role.value)">
            <app-field label="Email" for="user-email">
              <input #email id="user-email" appInput type="email" autocomplete="off" required />
            </app-field>
            <app-field label="Password" for="user-password">
              <input #password id="user-password" appInput type="password" autocomplete="new-password" minlength="10" required />
            </app-field>
            <app-field label="Role" for="user-role">
              <select #role id="user-role" appInput>
                @for (r of roles; track r) {
                  <option [value]="r">{{ r }}</option>
                }
              </select>
            </app-field>
            <button type="submit" appButton variant="primary" [disabled]="busy()">
              {{ busy() ? 'Adding...' : 'Add user' }}
            </button>
          </form>
        }
        <p class="mt-2 text-xs cd-muted">
          New passwords need at least 10 characters. Administrator can open every screen; Manager runs the menu,
          stock, customers, promo codes and reports; Cashier uses POS; Kitchen sees the kitchen board.
        </p>
      </section>

      <section class="cd-card p-4" aria-labelledby="users-list-heading">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 id="users-list-heading" class="text-xl font-bold">Staff accounts</h2>
          <button type="button" appButton variant="secondary" size="sm" [disabled]="users.isLoading()"
                  (click)="users.reload()">
            {{ users.isLoading() ? 'Refreshing...' : 'Refresh' }}
          </button>
        </div>

        @if (users.isLoading() && !users.hasValue()) {
          <div class="mt-3 space-y-2" aria-hidden="true">
            @for (n of [1, 2, 3]; track n) {
              <div class="cd-skeleton h-12"></div>
            }
          </div>
          <p class="cd-sr-only" role="status">Loading users...</p>
        } @else if (users.error() && !users.hasValue()) {
          <div class="mt-3">
            <app-error-state title="Only an administrator can see users."
                             message="Sign in as an administrator and try again." (retry)="users.reload()" />
          </div>
        } @else if (users.hasValue()) {
          @if (users.error()) {
            <div class="mt-3">
              <app-error-state title="The list could not be refreshed" message="Showing the last loaded accounts."
                               (retry)="users.reload()" />
            </div>
          }
          @if (!users.value()!.length) {
            <div class="mt-3">
              <app-empty-state eyebrow="Users" title="No staff accounts yet" message="Add the first account with the form above." />
            </div>
          } @else {
            <div class="cd-table-wrap mt-3">
              <table class="cd-table">
                <thead>
                  <tr>
                    <th scope="col">Account</th>
                    <th scope="col">Role</th>
                    <th scope="col">Status</th>
                    <th scope="col"><span class="cd-sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  @for (u of users.value(); track u.id) {
                    <tr>
                      <td>
                        <span class="font-semibold break-all">{{ u.email }}</span>
                        @if (isSelf(u)) { <span class="ml-1 text-xs cd-muted">(you)</span> }
                      </td>
                      <td>
                        @if (isSelf(u)) {
                          <span>{{ u.role }}</span>
                        } @else {
                          <div class="flex flex-wrap items-center gap-2">
                            <label class="cd-sr-only" [for]="'role-' + u.id">Role for {{ u.email }}</label>
                            <select #roleSel [id]="'role-' + u.id" appInput class="min-w-36 py-1.5 text-sm" [disabled]="busy()">
                              @for (r of roles; track r) {
                                <option [value]="r" [selected]="r === u.role">{{ r }}</option>
                              }
                            </select>
                            <button type="button" appButton variant="secondary" size="sm" [disabled]="busy()"
                                    (click)="changeRole(u, roleSel.value)">Change role</button>
                          </div>
                        }
                      </td>
                      <td>
                        <app-badge [tone]="u.active ? 'success' : 'neutral'">{{ u.active ? 'Active' : 'Disabled' }}</app-badge>
                      </td>
                      <td>
                        <div class="flex flex-wrap justify-end gap-2">
                          <button type="button" appButton variant="secondary" size="sm" [disabled]="busy() || isSelf(u)"
                                  (click)="toggleActive(u)">{{ u.active ? 'Disable' : 'Enable' }}</button>
                          <button type="button" appButton variant="secondary" size="sm" [disabled]="busy()"
                                  (click)="startReset(u.id)">{{ resettingId() === u.id ? 'Close' : 'Reset password' }}</button>
                        </div>
                      </td>
                    </tr>
                    @if (resettingId() === u.id) {
                      <tr>
                        <td colspan="4">
                          <form class="flex flex-wrap items-center gap-2"
                                (submit)="$event.preventDefault(); resetPassword(u, tempPassword.value)">
                            <input #tempPassword type="password" appInput class="min-w-64 flex-1" autocomplete="new-password"
                                   placeholder="Temporary password (10+)"
                                   [attr.aria-label]="'Temporary password for ' + u.email" />
                            <button type="submit" appButton variant="primary" size="sm" [disabled]="busy()">
                              {{ busy() ? 'Saving...' : 'Set password' }}
                            </button>
                            <button type="button" appButton variant="secondary" size="sm" [disabled]="busy()"
                                    (click)="cancelReset()">Cancel</button>
                            <p class="w-full text-xs cd-muted">
                              At least 10 characters. Setting it signs this user out on every device.
                            </p>
                          </form>
                        </td>
                      </tr>
                    }
                  }
                </tbody>
              </table>
            </div>
          }
        }
      </section>
    </div>
  `,
})
export class AdminUsers extends AdminPage {
  private readonly auth = inject(AuthStore);
  private readonly confirm = inject(ConfirmService);
  protected readonly users = httpResource<UserRow[]>(() => apiUrl('/api/v1/admin/users'));
  /** Id of the user whose temporary-password form is open, if any. */
  protected readonly resettingId = signal<string | null>(null);
  protected readonly roles = ROLES;

  protected isSelf(user: UserRow): boolean {
    const subject = this.auth.subject();
    return subject !== null && subject === user.id;
  }

  protected add(email: string, password: string, role: string): void {
    this.send(
      this.http.post(apiUrl('/api/v1/admin/users'), { email: email.trim(), password, role }),
      () => this.users.reload(),
    );
  }

  protected async toggleActive(user: UserRow): Promise<void> {
    if (this.busy()) return;
    const next = !user.active;
    if (!next) {
      const confirmed = await this.confirm.confirm({
        title: 'Disable user?',
        message: `Disable ${user.email}? They are signed out on every device and cannot sign in until enabled again.`,
        confirmLabel: 'Disable user',
        tone: 'danger',
      });
      if (!confirmed) return;
    }
    this.send(
      this.http.post(apiUrl(`/api/v1/admin/users/${encodeURIComponent(user.id)}/active/${next}`), {}),
      () => this.users.reload(),
      next ? `${user.email} enabled.` : `${user.email} disabled.`,
    );
  }

  protected async changeRole(user: UserRow, role: string): Promise<void> {
    if (this.busy()) return;
    if (role === user.role) {
      this.warn('That is already their role.');
      return;
    }
    const confirmed = await this.confirm.confirm({
      title: 'Change role?',
      message: `Change ${user.email} from ${user.role} to ${role}? They are signed out on every device and sign in again with the new role.`,
      confirmLabel: 'Change role',
    });
    if (!confirmed) return;
    this.send(
      this.http.post(apiUrl(`/api/v1/admin/users/${encodeURIComponent(user.id)}/role`), { role }),
      () => this.users.reload(),
      `${user.email} is now ${role}. They will sign in again with the new role.`,
    );
  }

  protected startReset(id: string): void {
    this.message.set('');
    this.failed.set(false);
    this.resettingId.update(current => (current === id ? null : id));
  }

  protected cancelReset(): void {
    this.resettingId.set(null);
  }

  /** Sets a temporary password; the API revokes every session of that user. */
  protected async resetPassword(user: UserRow, newPassword: string): Promise<void> {
    if (this.busy()) return;
    if (!newPassword) {
      this.warn('Enter a temporary password.');
      return;
    }
    const confirmed = await this.confirm.confirm({
      title: 'Set temporary password?',
      message: `${user.email} is signed out on every device. Share the temporary password with them directly.`,
      confirmLabel: 'Set password',
      tone: 'danger',
    });
    if (!confirmed) return;
    this.send(
      this.http.post(apiUrl(`/api/v1/admin/users/${encodeURIComponent(user.id)}/reset-password`), { newPassword }),
      () => {
        this.resettingId.set(null);
        this.users.reload();
      },
    );
  }
}
