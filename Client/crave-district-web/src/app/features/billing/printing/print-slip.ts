import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Location } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { ErrorState } from '../../../shared/ui/states/error-state';
import type { Slip } from '../billing.models';
import { KotSlip } from '../kot/kot-slip';
import { ReceiptSlip } from '../receipts/receipt-slip';

/**
 * Print preview for a paid receipt or a kitchen ticket. The slip itself is always black on white
 * paper (it is printed), so the surrounding controls and loading/error messages sit on their own
 * themed bands and the paper area stays white in both light and dark themes.
 */
@Component({
  selector: 'app-print-slip',
  imports: [ButtonDirective, ErrorState, ReceiptSlip, KotSlip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; background: white; color: black; min-height: 100dvh; }
    @page { margin: 0; }
    @media print { .no-print { display: none !important; } }
  `,
  template: `
    <div class="no-print sticky top-0 z-10 border-b border-line bg-surface p-3 text-ink" style="box-shadow: var(--cd-shadow-1)">
      <div class="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-2">
        <button type="button" appButton variant="secondary" size="sm" (click)="location.back()">Back</button>
        <div class="flex items-center gap-1" role="group" aria-label="Paper width">
          <button type="button" appButton size="sm" [variant]="width() === 48 ? 'primary' : 'secondary'"
                  [attr.aria-pressed]="width() === 48" (click)="width.set(48)">58mm</button>
          <button type="button" appButton size="sm" [variant]="width() === 72 ? 'primary' : 'secondary'"
                  [attr.aria-pressed]="width() === 72" (click)="width.set(72)">80mm</button>
        </div>
        <button type="button" appButton variant="brand" size="sm" [disabled]="!slip.hasValue()" (click)="print()">Print</button>
      </div>
    </div>

    @if (slip.isLoading() && !slip.hasValue()) {
      <div class="no-print bg-canvas p-6 text-ink">
        <p class="text-center text-sm cd-muted" role="status">Loading slip...</p>
      </div>
    } @else if (slip.error() && !slip.hasValue()) {
      <div class="no-print bg-canvas p-4 text-ink">
        <div class="mx-auto max-w-md">
          <app-error-state title="Cannot load this slip"
                           message="Check that you are signed in and the order is paid." (retry)="slip.reload()" />
        </div>
      </div>
    } @else if (slip.hasValue()) {
      @if (slip.error()) {
        <p class="no-print bg-danger-bg px-4 py-2 text-center text-sm font-medium text-danger-ink" role="alert">
          The slip could not be refreshed. Showing the last loaded copy.
        </p>
      }
      @let s = slip.value()!;
      @if (kind() === 'receipt') {
        <app-receipt-slip [slip]="s" [width]="width()" />
      } @else {
        <app-kot-slip [slip]="s" [width]="width()" />
      }
    }
  `,
})
export class PrintSlip {
  protected readonly location = inject(Location);
  readonly kind = input('receipt');
  readonly number = input('');
  /** 48 ≈ 58 mm paper, 72 ≈ 80 mm paper (the stored width is millimetres). */
  protected readonly width = signal(72);
  protected readonly slip = httpResource<Slip>(() =>
    apiUrl(`/api/v1/print/${this.kind() === 'kot' ? 'kot' : 'receipt'}/${encodeURIComponent(this.number())}`));

  protected print(): void {
    if (!this.slip.hasValue()) return;
    window.print();
  }
}
