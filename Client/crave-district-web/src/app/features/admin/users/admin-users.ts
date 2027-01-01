import { ChangeDetectionStrategy, Component } from '@angular/core';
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
        <div class="flex gap-2 border-b py-2"><span class="flex-1">{{ u.email }} | {{ u.role }}</span>
          <button (click)="toggle(u.id, !u.active)">{{ u.active ? 'Disable' : 'Enable' }}</button></div>
      }
    </div>
  `,
})
export class AdminUsers extends AdminPage {
  protected readonly users = httpResource<UserRow[]>(() => apiUrl('/api/v1/admin/users'));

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
}
