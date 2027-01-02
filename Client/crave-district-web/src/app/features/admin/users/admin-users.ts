import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
import { ADMIN_FORM_STYLES, AdminPage } from '../admin-page';

interface UserRow {
  id: string;
  email: string;
  role: string;
  active: boolean;
}

@Component({
  selector: 'app-admin-users',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ADMIN_FORM_STYLES,
  template: `
    <div class="space-y-3 p-4">
      <p role="status">{{ message() }}</p>
      <div class="flex flex-wrap gap-2">
        <input #email type="email" placeholder="Email"><input #password type="password" placeholder="Password (10+)">
        <select #role aria-label="Role"><option>Cashier</option><option>Kitchen</option><option>Manager</option><option>Administrator</option></select>
        <button (click)="add(email.value, password.value, role.value)">Add user</button>
      </div>
      @if (users.error()) { <p>Only an administrator can see users.</p> }
      @for (u of users.hasValue() ? users.value() : []; track u.id) {
        <div class="border-b py-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="flex-1">{{ u.email }} | {{ u.role }}</span>
            <button type="button" (click)="toggle(u.id, !u.active)">{{ u.active ? 'Disable' : 'Enable' }}</button>
            <button type="button" (click)="startReset(u.id)">Reset password</button>
          </div>
          @if (resettingId() === u.id) {
            <div class="mt-2 flex flex-wrap items-center gap-2">
              <input #tempPassword type="password" placeholder="Temporary password (10+)"
                     [attr.aria-label]="'Temporary password for ' + u.email">
              <button type="button" (click)="resetPassword(u.id, tempPassword.value)">Set password</button>
              <button type="button" (click)="resettingId.set(null)">Cancel</button>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class AdminUsers extends AdminPage {
  protected readonly users = httpResource<UserRow[]>(() => apiUrl('/api/v1/admin/users'));
  /** Id of the user whose temporary-password form is open, if any. */
  protected readonly resettingId = signal<string | null>(null);

  protected add(email: string, password: string, role: string): void {
    this.send(
      this.http.post(apiUrl('/api/v1/admin/users'), { email, password, role }),
      () => this.users.reload(),
    );
  }

  protected toggle(id: string, active: boolean): void {
    this.send(
      this.http.post(apiUrl(`/api/v1/admin/users/${encodeURIComponent(id)}/active/${active}`), {}),
      () => this.users.reload(),
    );
  }

  protected startReset(id: string): void {
    this.message.set('');
    this.resettingId.update(current => (current === id ? null : id));
  }

  /** Sets a temporary password; the API revokes every session of that user. */
  protected resetPassword(id: string, newPassword: string): void {
    if (!newPassword) {
      this.message.set('Enter a temporary password.');
      return;
    }
    this.send(
      this.http.post(apiUrl(`/api/v1/admin/users/${encodeURIComponent(id)}/reset-password`), { newPassword }),
      () => {
        this.resettingId.set(null);
        this.users.reload();
      },
    );
  }
}
