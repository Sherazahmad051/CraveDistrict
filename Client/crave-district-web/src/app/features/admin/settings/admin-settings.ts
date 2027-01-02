import { ChangeDetectionStrategy, Component } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { Field } from '../../../shared/ui/inputs/field';
import { InputDirective } from '../../../shared/ui/inputs/input.directive';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { AdminPage } from '../admin-page';
import { AdminStatus } from '../admin-status';

interface Settings {
  name: string;
  address: string;
  phone: string;
  taxRate: number;
  deliveryFee: number;
  receiptWidthMm: number;
}

/**
 * Restaurant settings (Administrator only): receipt header details, tax rate as a fraction,
 * delivery fee and receipt width. Saving reloads the stored row so the form shows what the
 * server actually kept.
 */
@Component({
  selector: 'app-admin-settings',
  imports: [AdminStatus, ButtonDirective, ErrorState, Field, InputDirective, PageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-3xl space-y-5 p-4 md:py-6">
      <app-page-header title="Settings" subtitle="Restaurant details, tax, delivery fee and receipt width." />
      <app-admin-status [message]="message()" [failed]="failed()" />

      @if (settings.isLoading() && !settings.hasValue()) {
        <div class="cd-card space-y-3 p-4" aria-hidden="true">
          @for (n of [1, 2, 3, 4]; track n) {
            <div class="cd-skeleton h-11"></div>
          }
        </div>
        <p class="cd-sr-only" role="status">Loading settings...</p>
      } @else if (settings.error() && !settings.hasValue()) {
        <app-error-state title="Could not load settings" message="Sign in as an administrator and try again."
                         (retry)="settings.reload()" />
      } @else if (settings.hasValue()) {
        @if (settings.error()) {
          <app-error-state title="The settings could not be refreshed" message="Showing the last loaded values."
                           (retry)="settings.reload()" />
        }
        <section class="cd-card p-4">
          @for (v of [formVersion()]; track v) {
            @let s = settings.value()!;
            <form class="grid gap-3 sm:grid-cols-2"
                  (submit)="$event.preventDefault(); save(name.value, address.value, phone.value, +tax.value, +fee.value, +width.value)">
              <div class="sm:col-span-2">
                <app-field label="Restaurant name" for="settings-name">
                  <input #name id="settings-name" appInput maxlength="120" autocomplete="off" required [value]="s.name" />
                </app-field>
              </div>
              <div class="sm:col-span-2">
                <app-field label="Address" for="settings-address">
                  <input #address id="settings-address" appInput maxlength="300" autocomplete="off" [value]="s.address" />
                </app-field>
              </div>
              <app-field label="Phone" for="settings-phone">
                <input #phone id="settings-phone" appInput type="tel" maxlength="40" autocomplete="off" [value]="s.phone" />
              </app-field>
              <app-field label="Tax rate" for="settings-tax" hint="Fraction: 0.16 means 16%.">
                <input #tax id="settings-tax" appInput type="number" inputmode="decimal" min="0" max="1" step="0.01"
                       required [value]="s.taxRate" />
              </app-field>
              <app-field label="Delivery fee (Rs.)" for="settings-fee">
                <input #fee id="settings-fee" appInput type="number" inputmode="decimal" min="0" step="1"
                       required [value]="s.deliveryFee" />
              </app-field>
              <app-field label="Receipt width (mm)" for="settings-width" hint="58 for small slips, 80 for standard.">
                <input #width id="settings-width" appInput type="number" inputmode="numeric" min="20" max="200" step="1"
                       required [value]="s.receiptWidthMm" />
              </app-field>
              <div class="flex flex-wrap items-center gap-3 sm:col-span-2">
                <button type="submit" appButton variant="primary" [disabled]="busy()">
                  {{ busy() ? 'Saving...' : 'Save settings' }}
                </button>
                <p class="text-xs cd-muted">Saved settings apply to new orders and receipts.</p>
              </div>
            </form>
          }
        </section>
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
