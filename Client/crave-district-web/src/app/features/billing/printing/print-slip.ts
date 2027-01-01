import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Location } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
import type { Slip } from '../billing.models';
import { KotSlip } from '../kot/kot-slip';
import { ReceiptSlip } from '../receipts/receipt-slip';

@Component({
  selector: 'app-print-slip',
  imports: [ReceiptSlip, KotSlip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; background: white; color: black; min-height: 100dvh; }
    @page { margin: 0; }
    @media print { .controls { display: none; } }
  `,
  template: `
    <div class="controls flex justify-center gap-2 p-3">
      <button type="button" class="rounded border p-3" (click)="location.back()">Back</button>
      <button type="button" class="rounded border p-3" (click)="width.set(48)">58mm</button>
      <button type="button" class="rounded border p-3" (click)="width.set(72)">80mm</button>
      <button type="button" class="rounded bg-ember p-3 text-white" [disabled]="!slip.hasValue()" (click)="print()">Print</button>
    </div>
    @if (slip.error()) { <p class="text-center">Cannot load this slip. Check that you are signed in and the order is paid.</p> }
    @else if (slip.hasValue()) {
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
  protected readonly width = signal(72);
  protected readonly slip = httpResource<Slip>(() =>
    apiUrl(`/api/v1/print/${this.kind() === 'kot' ? 'kot' : 'receipt'}/${encodeURIComponent(this.number())}`));

  protected print(): void {
    window.print();
  }
}
