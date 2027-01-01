import { ChangeDetectionStrategy, Component } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
import { ADMIN_FORM_STYLES, AdminPage } from '../admin-page';

interface Customer {
  id: number;
  name: string;
  phone: string;
  userId: string | null;
}

@Component({
  selector: 'app-admin-customers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ADMIN_FORM_STYLES,
  template: `
    <div class="space-y-3 p-4">
      <p role="status">{{ message() }}</p>
      <div class="flex flex-wrap gap-2">
        <input #name placeholder="Customer name" required>
        <input #phone placeholder="Phone (03001234567)" required>
        <button (click)="add(name, phone)">Add customer</button>
      </div>
      @if (customers.error()) {
        <p>Could not load customers. Sign in as a manager.</p>
      } @else if (customers.hasValue()) {
        @for (c of customers.value(); track c.id) {
          <div class="flex gap-2 border-b py-2">
            <span class="flex-1">{{ c.name }} | {{ c.phone }}</span>
            <button (click)="remove(c.id)">Delete</button>
          </div>
        } @empty {
          <p>No customers yet.</p>
        }
      }
    </div>
  `,
})
export class AdminCustomers extends AdminPage {
  protected readonly customers = httpResource<Customer[]>(() => apiUrl('/api/v1/admin/customers'));

  protected add(name: HTMLInputElement, phone: HTMLInputElement): void {
    this.send(
      this.http.post(apiUrl('/api/v1/admin/customers'), { name: name.value, phone: phone.value }),
      () => {
        name.value = '';
        phone.value = '';
        this.customers.reload();
      },
    );
  }

  protected remove(id: number): void {
    this.send(
      this.http.delete(apiUrl(`/api/v1/admin/customers/${id}`)),
      () => this.customers.reload(),
    );
  }
}
