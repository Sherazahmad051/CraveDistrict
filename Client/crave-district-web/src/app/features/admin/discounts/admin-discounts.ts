import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
import { LoadingState } from '../../../shared/ui/loaders/loading-state';
import { ADMIN_FORM_STYLES, AdminPage } from '../admin-page';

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

@Component({
  selector: 'app-admin-discounts',
  imports: [DatePipe, LoadingState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ADMIN_FORM_STYLES,
  template: `
    <div class="space-y-3 p-4">
      <p role="status">{{ message() }}</p>
      @let d = editing();
      <form class="flex flex-wrap items-end gap-2"
            (submit)="$event.preventDefault(); save(code.value, type.value, +value.value, +minOrder.value, usage.value, from.value, to.value)">
        <label class="flex flex-col gap-1">Code
          <input #code placeholder="SAVE10" maxlength="40" class="uppercase" [value]="d?.code ?? ''" required></label>
        <label class="flex flex-col gap-1">Type
          <select #type aria-label="Discount type">
            <option value="Percentage" [selected]="d?.type !== 'FixedAmount'">Percentage (%)</option>
            <option value="FixedAmount" [selected]="d?.type === 'FixedAmount'">Fixed amount (Rs.)</option>
          </select></label>
        <label class="flex flex-col gap-1">Value
          <input #value type="number" min="0.01" step="0.01" class="w-28" [value]="d?.value ?? ''" required></label>
        <label class="flex flex-col gap-1">Minimum order
          <input #minOrder type="number" min="0" step="1" class="w-28" [value]="d?.minOrder ?? 0"></label>
        <label class="flex flex-col gap-1">Usage limit (blank = unlimited)
          <input #usage type="number" min="1" step="1" class="w-36" [value]="d?.usageLimit ?? ''"></label>
        <label class="flex flex-col gap-1">Valid from (optional)
          <input #from type="datetime-local" [value]="toLocalInput(d?.validFrom)"></label>
        <label class="flex flex-col gap-1">Valid to (optional)
          <input #to type="datetime-local" [value]="toLocalInput(d?.validTo)"></label>
        <button type="submit">{{ d ? 'Update code' : 'Add code' }}</button>
        @if (d) { <button type="button" (click)="editing.set(null)">Cancel</button> }
      </form>
      <p class="text-sm opacity-70">Percentage values are 1-100. Validity dates are entered in your local time and stored in UTC. Only one promo code can be applied per order.</p>
      @if (discounts.isLoading()) {
        <app-loading-state />
      } @else if (discounts.error()) {
        <p>Could not load promo codes. Sign in as a manager.</p>
      } @else if (discounts.hasValue()) {
        @for (item of discounts.value(); track item.id) {
          <div class="flex flex-wrap items-center gap-2 border-b py-2">
            <span class="flex-1">
              <strong>{{ item.code }}</strong> |
              @if (item.type === 'Percentage') { {{ item.value }}% off } @else { Rs. {{ item.value }} off }
              | min order Rs. {{ item.minOrder }}
              | used {{ item.timesUsed }}@if (item.usageLimit) { / {{ item.usageLimit }} }
              @if (item.validFrom) { | from {{ item.validFrom | date: 'dd MMM yyyy, HH:mm' }} }
              @if (item.validTo) { | until {{ item.validTo | date: 'dd MMM yyyy, HH:mm' }} }
            </span>
            <button type="button" (click)="editing.set(item)">Edit</button>
            <button type="button" (click)="remove(item)">Delete</button>
          </div>
        } @empty {
          <p>No promo codes yet.</p>
        }
      }
    </div>
  `,
})
export class AdminDiscounts extends AdminPage {
  protected readonly discounts = httpResource<DiscountRow[]>(() => apiUrl('/api/v1/admin/discounts'));
  protected readonly editing = signal<DiscountRow | null>(null);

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

  protected remove(item: DiscountRow): void {
    if (!confirm(`Delete promo code ${item.code}?`)) return;
    this.send(
      this.http.delete(apiUrl(`/api/v1/admin/discounts/${item.id}`)),
      () => {
        if (this.editing()?.id === item.id) this.editing.set(null);
        this.discounts.reload();
      },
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
