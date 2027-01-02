import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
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

interface Customer {
  id: number;
  name: string;
  phone: string;
  userId: string | null;
}

/**
 * Saved customers: add, search, edit (name and phone) and delete behind a confirmation.
 * Editing keeps the customer's linked account because the form sends the existing userId back.
 */
@Component({
  selector: 'app-admin-customers',
  imports: [AdminStatus, Badge, ButtonDirective, EmptyState, ErrorState, Field, InputDirective, PageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl space-y-5 p-4 md:py-6">
      <app-page-header title="Customers" subtitle="People saved for repeat orders." />
      <app-admin-status [message]="message()" [failed]="failed()" />

      <section class="cd-card p-4" aria-labelledby="customer-form-heading">
        <h2 id="customer-form-heading" class="text-xl font-bold">{{ editing() ? 'Edit customer' : 'Add customer' }}</h2>
        @for (v of [formVersion()]; track v) {
          @let c = editing();
          <form class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end"
                (submit)="$event.preventDefault(); save(name.value, phone.value)">
            <app-field label="Name" for="customer-name">
              <input #name id="customer-name" appInput maxlength="120" autocomplete="off" required [value]="c?.name ?? ''" />
            </app-field>
            <app-field label="Phone" for="customer-phone" hint="Format: 03001234567.">
              <input #phone id="customer-phone" appInput type="tel" inputmode="numeric" maxlength="11" autocomplete="off"
                     placeholder="03001234567" required [value]="c?.phone ?? ''" />
            </app-field>
            <div class="flex flex-wrap gap-2">
              <button type="submit" appButton variant="primary" [disabled]="busy()">
                {{ busy() ? 'Saving...' : c ? 'Save changes' : 'Add customer' }}
              </button>
              @if (c) {
                <button type="button" appButton variant="secondary" [disabled]="busy()" (click)="cancelEdit()">Cancel</button>
              }
            </div>
          </form>
        }
      </section>

      <section class="cd-card p-4" aria-labelledby="customers-list-heading">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 id="customers-list-heading" class="text-xl font-bold">Saved customers</h2>
          <button type="button" appButton variant="secondary" size="sm" [disabled]="customers.isLoading()"
                  (click)="customers.reload()">
            {{ customers.isLoading() ? 'Refreshing...' : 'Refresh' }}
          </button>
        </div>

        @if (customers.isLoading() && !customers.hasValue()) {
          <div class="mt-3 space-y-2" aria-hidden="true">
            @for (n of [1, 2, 3, 4]; track n) {
              <div class="cd-skeleton h-10"></div>
            }
          </div>
          <p class="cd-sr-only" role="status">Loading customers...</p>
        } @else if (customers.error() && !customers.hasValue()) {
          <div class="mt-3">
            <app-error-state title="Could not load customers" message="Sign in as a manager and try again."
                             (retry)="customers.reload()" />
          </div>
        } @else if (customers.hasValue()) {
          @if (customers.error()) {
            <div class="mt-3">
              <app-error-state title="The list could not be refreshed" message="Showing the last loaded customers."
                               (retry)="customers.reload()" />
            </div>
          }

          @if (!customers.value()!.length) {
            <div class="mt-3">
              <app-empty-state eyebrow="Customers" title="No customers yet" message="Add the first customer with the form above." />
            </div>
          } @else {
            <div class="mt-3 max-w-md">
              <label for="customer-search" class="cd-sr-only">Search customers by name or phone</label>
              <input id="customer-search" type="search" appInput placeholder="Search by name or phone" autocomplete="off"
                     [value]="query()" (input)="query.set($any($event.target).value)" />
            </div>

            @if (filtered().length) {
              <p class="mt-3 text-sm cd-muted" role="status" aria-live="polite">
                Showing {{ filtered().length }} of {{ customers.value()!.length }} customers
              </p>
              <div class="cd-table-wrap mt-2">
                <table class="cd-table">
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Phone</th>
                      <th scope="col">Account</th>
                      <th scope="col"><span class="cd-sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (c of filtered(); track c.id) {
                      <tr>
                        <td class="font-semibold">{{ c.name }}</td>
                        <td class="whitespace-nowrap tabular-nums">{{ c.phone }}</td>
                        <td>
                          @if (c.userId) {
                            <app-badge tone="info">Linked account</app-badge>
                          } @else {
                            <span class="cd-muted">—<span class="cd-sr-only"> No linked account</span></span>
                          }
                        </td>
                        <td>
                          <div class="flex flex-wrap justify-end gap-2">
                            <button type="button" appButton variant="secondary" size="sm" [disabled]="busy()"
                                    [attr.aria-label]="'Edit ' + c.name" (click)="edit(c)">Edit</button>
                            <button type="button" appButton variant="danger" size="sm" [disabled]="busy()"
                                    [attr.aria-label]="'Delete ' + c.name" (click)="remove(c)">Delete</button>
                          </div>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <div class="mt-3">
                <app-empty-state eyebrow="Search" title="No customers match" message="Try a different name or phone number.">
                  <button type="button" appButton variant="secondary" (click)="query.set('')">Clear search</button>
                </app-empty-state>
              </div>
            }
          }
        }
      </section>
    </div>
  `,
})
export class AdminCustomers extends AdminPage {
  private readonly confirm = inject(ConfirmService);
  protected readonly customers = httpResource<Customer[]>(() => apiUrl('/api/v1/admin/customers'));
  protected readonly query = signal('');
  protected readonly editing = signal<Customer | null>(null);
  protected readonly filtered = computed(() => {
    const needle = this.query().trim().toLowerCase();
    const list = this.customers.value() ?? [];
    if (!needle) return list;
    return list.filter(c => c.name.toLowerCase().includes(needle) || c.phone.includes(needle));
  });

  protected edit(customer: Customer): void {
    this.editing.set(customer);
    this.message.set('');
    this.failed.set(false);
    this.resetForms();
  }

  protected cancelEdit(): void {
    this.editing.set(null);
    this.resetForms();
  }

  protected save(name: string, phone: string): void {
    const body = { name, phone, userId: this.editing()?.userId ?? null };
    const id = this.editing()?.id;
    this.send(
      id
        ? this.http.put(apiUrl(`/api/v1/admin/customers/${id}`), body)
        : this.http.post(apiUrl('/api/v1/admin/customers'), body),
      () => {
        this.editing.set(null);
        this.customers.reload();
      },
    );
  }

  protected async remove(customer: Customer): Promise<void> {
    if (this.busy()) return;
    const confirmed = await this.confirm.confirm({
      title: 'Delete customer?',
      message: `Delete ${customer.name} (${customer.phone})? This cannot be undone.`,
      confirmLabel: 'Delete customer',
      tone: 'danger',
    });
    if (!confirmed) return;
    this.send(
      this.http.delete(apiUrl(`/api/v1/admin/customers/${customer.id}`)),
      () => {
        if (this.editing()?.id === customer.id) this.editing.set(null);
        this.customers.reload();
      },
      `${customer.name} deleted.`,
    );
  }
}
