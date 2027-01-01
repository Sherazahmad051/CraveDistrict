import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { APP_CONFIG } from '../../../core/configuration/app-config';
import { PosStore } from '../pos.store';

@Component({
  selector: 'app-pos-checkout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="my-3 block">Table number (blank = takeaway)
      <input #table [attr.maxlength]="maxTableLength" class="w-full rounded border p-3"
             [disabled]="store.busy()" (input)="store.tableNumber.set(table.value)" [value]="store.tableNumber()"></label>
    <label class="my-3 block">Promo code (optional)
      <input #promo maxlength="40" class="w-full rounded border p-3 uppercase" placeholder="e.g. SAVE10" autocomplete="off"
             [disabled]="store.busy()" (input)="store.setDiscount(promo.value)" [value]="store.discountCode()"></label>
    <button type="button" class="w-full rounded bg-ember p-4 text-white disabled:opacity-40"
            [disabled]="store.busy() || !store.lines().length" (click)="store.create()">Create order (F9)</button>
  `,
})
export class PosCheckout {
  protected readonly store = inject(PosStore);
  protected readonly maxTableLength = APP_CONFIG.maxTableLength;
}
