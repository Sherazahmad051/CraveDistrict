import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { Field } from '../../../shared/ui/inputs/field';
import { InputDirective } from '../../../shared/ui/inputs/input.directive';
import { ConfirmService } from '../../../shared/ui/modals/confirm.service';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { EmptyState } from '../../../shared/ui/states/empty-state';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { AdminPage } from '../admin-page';
import { AdminStatus } from '../admin-status';

type DiscountType = 'Percentage' | 'FixedAmount';

interface DiscountRow {
  id: number;
  code: string;
  type: DiscountType;
  value: number;
  validFrom: string | null;
  validTo: string | null;
  minOrder: number;
  usageLimit: number | null;
  timesUsed: number;
}

/**
 * Promo codes: add or edit a code (percentage or fixed amount, minimum order, usage limit and
 * optional validity window in local time), list them with usage, and delete behind a
 * confirmation dialog. Validity dates are converted to UTC for the API and back for the inputs.
 */
@Component({
  selector: 'app-admin-discounts',
  imports: [
    AdminStatus, ButtonDirective, DatePipe, DecimalPipe, EmptyState, ErrorState, Field,
    InputDirective, PageHeader,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl space-y-5 p-4 md:py-6">
      <app-page-header title="Promo codes" subtitle="Discounts customers and counter staff can apply to an order." />
      <app-admin-status [message]="message()" [failed]="failed()" />

      <section class="cd-card p-4" aria-labelledby="discount-form-heading">
        <h2 id="discount-form-heading" class="text-xl font-bold">
          {{ editing() ? 'Edit ' + editing()!.code : 'Add promo code' }}
        </h2>
        @for (v of [formVersion()]; track v) {
          @let d = editing();
          <form class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
                (submit)="$event.preventDefault(); save(code.value, type.value, +value.value, +minOrder.value, usage.value, from.value, to.value)">
            <app-field label="Code" for="discount-code">
              <input #code id="discount-code" appInput class="uppercase" placeholder="SAVE10" maxlength="40"
                     autocomplete="off" required [value]="d?.code ?? ''" />
            </app-field>
            <app-field label="Type" for="discount-type">
              <select #type id="discount-type" appInput aria-label="Discount type">
                <option value="Percentage" [selected]="d?.type !== 'FixedAmount'">Percentage (%)</option>
                <option value="FixedAmount" [selected]="d?.type === 'FixedAmount'">Fixed amount (Rs.)</option>
              </select>
            </app-field>
            <app-field label="Value (% or Rs.)" for="discount-value">
              <input #value id="discount-value" appInput type="number" inputmode="decimal" min="0.01" step="0.01"
                     required [value]="d?.value ?? ''" />
            </app-field>
            <app-field label="Minimum order (Rs.)" for="discount-min">
              <input #minOrder id="discount-min" appInput type="number" inputmode="decimal" min="0" step="1"
                     [value]="d?.minOrder ?? 0" />
            </app-field>
            <app-field label="Usage limit" for="discount-usage" [optional]="true" hint="Leave blank for unlimited uses.">
              <input #usage id="discount-usage" appInput type="number" inputmode="numeric" min="1" step="1"
                     [value]="d?.usageLimit ?? ''" />
            </app-field>
            <app-field label="Valid from" for="discount-from" [optional]="true">
              <input #from id="discount-from" appInput type="datetime-local" [value]="toLocalInput(d?.validFrom)" />
            </app-field>
            <app-field label="Valid to" for="discount-to" [optional]="true">
              <input #to id="discount-to" appInput type="datetime-local" [value]="toLocalInput(d?.validTo)" />
            </app-field>
            <div class="flex flex-wrap items-end gap-2 self-end lg:pb-0.5">
              <button type="submit" appButton variant="primary" [disabled]="busy()">
                {{ busy() ? 'Saving...' : d ? 'Update code' : 'Add code' }}
              </button>
              @if (d) {
                <button type="button" appButton variant="secondary" [disabled]="busy()" (click)="cancelEdit()">Cancel</button>
              }
            </div>
          </form>
        }
        <p class="mt-3 text-xs cd-muted">
          Codes are trimmed and uppercased. Percentage values are 1–100. Validity dates use your local time
          and are stored in UTC. Only one promo code can be applied per order.
        </p>
      </section>

      <section class="cd-card p-4" aria-labelledby="discounts-list-heading">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 id="discounts-list-heading" class="text-xl font-bold">All promo codes</h2>
          <button type="button" appButton variant="secondary" size="sm" [disabled]="discounts.isLoading()"
                  (click)="discounts.reload()">
            {{ discounts.isLoading() ? 'Refreshing...' : 'Refresh' }}
          </button>
        </div>

        @if (discounts.isLoading() && !discounts.hasValue()) {
          <div class="mt-3 space-y-2" aria-hidden="true">
            @for (n of [1, 2, 3]; track n) {
              <div class="cd-skeleton h-10"></div>
            }
          </div>
          <p class="cd-sr-only" role="status">Loading promo codes...</p>
        } @else if (discounts.error() && !discounts.hasValue()) {
          <div class="mt-3">
            <app-error-state title="Could not load promo codes" message="Sign in as a manager and try again."
                             (retry)="discounts.reload()" />
          </div>
        } @else if (discounts.hasValue()) {
          @if (discounts.error()) {
            <div class="mt-3">
              <app-error-state title="The list could not be refreshed" message="Showing the last loaded promo codes."
                               (retry)="discounts.reload()" />
            </div>
          }
          @if (discounts.value()!.length) {
            <div class="cd-table-wrap mt-3">
              <table class="cd-table">
                <thead>
                  <tr>
                    <th scope="col">Code</th>
                    <th scope="col">Discount</th>
                    <th scope="col">Minimum order</th>
                    <th scope="col">Used</th>
                    <th scope="col">Validity</th>
                    <th scope="col"><span class="cd-sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  @for (item of discounts.value(); track item.id) {
                    <tr>
                      <td class="font-semibold whitespace-nowrap">{{ item.code }}</td>
                      <td class="whitespace-nowrap">
                        @if (item.type === 'Percentage') { {{ item.value }}% off } @else { Rs. {{ item.value | number }} off }
                      </td>
                      <td class="whitespace-nowrap tabular-nums">Rs. {{ item.minOrder | number }}</td>
                      <td class="whitespace-nowrap tabular-nums">
                        @if (item.usageLimit !== null) {
                          {{ item.timesUsed }} / {{ item.usageLimit }}
                        } @else {
                          {{ item.timesUsed }} <span class="text-xs cd-muted">(no limit)</span>
                        }
                      </td>
                      <td class="text-xs whitespace-nowrap">
                        @if (item.validFrom || item.validTo) {
                          @if (item.validFrom) { <span class="block">From {{ item.validFrom | date: 'dd MMM yyyy, HH:mm' }}</span> }
                          @if (item.validTo) { <span class="block">Until {{ item.validTo | date: 'dd MMM yyyy, HH:mm' }}</span> }
                        } @else {
                          <span class="cd-muted">Anytime</span>
                        }
                      </td>
                      <td>
                        <div class="flex flex-wrap justify-end gap-2">
                          <button type="button" appButton variant="secondary" size="sm" [disabled]="busy()"
                                  [attr.aria-label]="'Edit ' + item.code" (click)="edit(item)">Edit</button>
                          <button type="button" appButton variant="danger" size="sm" [disabled]="busy()"
                                  [attr.aria-label]="'Delete ' + item.code" (click)="remove(item)">Delete</button>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <div class="mt-3">
              <app-empty-state eyebrow="Promo codes" title="No promo codes yet"
                               message="Add a code above; customers can apply it at checkout and staff can apply it at the counter." />
            </div>
          }
        }
      </section>
    </div>
  `,
})
export class AdminDiscounts extends AdminPage {
  private readonly confirm = inject(ConfirmService);
  protected readonly discounts = httpResource<DiscountRow[]>(() => apiUrl('/api/v1/admin/discounts'));
  protected readonly editing = signal<DiscountRow | null>(null);

  protected edit(item: DiscountRow): void {
    this.editing.set(item);
    this.message.set('');
    this.failed.set(false);
    this.resetForms();
  }

  protected cancelEdit(): void {
    this.editing.set(null);
    this.resetForms();
  }

  protected save(
    code: string,
    type: string,
    value: number,
    minOrder: number,
    usageLimit: string,
    validFrom: string,
    validTo: string,
  ): void {
    const body = {
      code,
      type,
      value,
      minOrder: Number.isFinite(minOrder) ? minOrder : 0,
      usageLimit: usageLimit ? +usageLimit : null,
      validFrom: this.toUtc(validFrom),
      validTo: this.toUtc(validTo),
    };
    const id = this.editing()?.id;
    this.send(
      id
        ? this.http.put(apiUrl(`/api/v1/admin/discounts/${id}`), body)
        : this.http.post(apiUrl('/api/v1/admin/discounts'), body),
      () => {
        this.editing.set(null);
        this.discounts.reload();
      },
    );
  }

  protected async remove(item: DiscountRow): Promise<void> {
    if (this.busy()) return;
    const confirmed = await this.confirm.confirm({
      title: 'Delete promo code?',
      message: `Delete ${item.code}? It stops working for new orders right away. Orders that already used it keep their discount.`,
      confirmLabel: 'Delete code',
      tone: 'danger',
    });
    if (!confirmed) return;
    this.send(
      this.http.delete(apiUrl(`/api/v1/admin/discounts/${item.id}`)),
      () => {
        if (this.editing()?.id === item.id) this.editing.set(null);
        this.discounts.reload();
      },
      `${item.code} deleted.`,
    );
  }

  /** Converts a stored UTC timestamp into the local value a datetime-local input expects. */
  protected toLocalInput(value: string | null | undefined): string {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const pad = (part: number) => String(part).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  private toUtc(value: string): string | null {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
}
