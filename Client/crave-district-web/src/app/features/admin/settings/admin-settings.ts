import { ChangeDetectionStrategy, Component } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
import { ADMIN_FORM_STYLES, AdminPage } from '../admin-page';

interface Settings {
  name: string;
  address: string;
  phone: string;
  taxRate: number;
  deliveryFee: number;
  receiptWidthMm: number;
}

@Component({
  selector: 'app-admin-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ADMIN_FORM_STYLES,
  template: `
    <div class="space-y-3 p-4">
      <p role="status">{{ message() }}</p>
      @if (settings.error()) {
        <p>Could not load settings. Sign in as an administrator.</p>
      } @else if (settings.hasValue()) {
        @let s = settings.value()!;
        <form class="flex flex-wrap gap-2" (submit)="$event.preventDefault(); save(name.value, address.value, phone.value, +tax.value, +fee.value, +width.value)">
          <input #name placeholder="Restaurant name" [value]="s.name" required>
          <input #address placeholder="Address" [value]="s.address">
          <input #phone placeholder="Phone" [value]="s.phone">
          <label class="flex items-center gap-1">Tax rate <input #tax type="number" min="0" max="1" step="0.01" class="w-24" [value]="s.taxRate" title="Fraction: 0.16 = 16%"></label>
          <label class="flex items-center gap-1">Delivery fee <input #fee type="number" min="0" step="1" class="w-28" [value]="s.deliveryFee"></label>
          <label class="flex items-center gap-1">Receipt width (mm) <input #width type="number" min="20" max="200" class="w-24" [value]="s.receiptWidthMm"></label>
          <button>Save settings</button>
        </form>
        <p class="text-sm opacity-70">Tax rate is a fraction: 0.16 means 16%. Saved settings apply to new orders and receipts.</p>
      }
    </div>
  `,
})
export class AdminSettings extends AdminPage {
  protected readonly settings = httpResource<Settings>(() => apiUrl('/api/v1/settings'));

  protected save(
    name: string,
    address: string,
    phone: string,
    taxRate: number,
    deliveryFee: number,
    receiptWidthMm: number,
  ): void {
    this.send(
      this.http.put(apiUrl('/api/v1/admin/settings'), {
        name,
        address,
        phone,
        taxRate,
        deliveryFee,
        receiptWidthMm,
      }),
      () => this.settings.reload(),
    );
  }
}
