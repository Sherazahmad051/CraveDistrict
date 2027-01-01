import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import type { PaymentMethod } from '../../orders/order.models';
import { PosStore } from '../pos.store';

@Component({
  selector: 'app-pos-payment',
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.order(); as o) {
      <p class="my-3 text-2xl font-bold">{{ o.number }}: Rs. {{ o.total | number }}</p>
      @if (o.discountAmount) {
        <p class="mb-3 text-sm">Subtotal Rs. {{ o.subtotal | number }} | {{ o.discountCode }} saves Rs. {{ o.discountAmount | number }}</p>
      }
      <label class="block">Cash received <input #cash type="number" min="0" class="w-full rounded border p-3"></label>
      <button type="button" class="mt-2 w-full rounded bg-ember p-4 text-white" [disabled]="store.busy()" (click)="pay('Cash', +cash.value)">Take cash</button>
      <button type="button" class="mt-2 w-full rounded border p-4" [disabled]="store.busy()" (click)="pay('Card', 0)">Paid by card</button>
      <button type="button" class="mt-2 underline" (click)="store.reset()">Leave unpaid and start new</button>
    }
  `,
})
export class PosPayment {
  protected readonly store = inject(PosStore);

  protected pay(method: PaymentMethod, tendered: number): void {
    this.store.pay(method, tendered);
  }
}
