import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { APP_CONFIG } from '../../../core/configuration/app-config';
import { PosStore } from '../pos.store';

@Component({
  selector: 'app-pos-checkout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="my-3 block">Table number (blank = takeaway)
      <input #table [attr.maxlength]="maxTableLength" class="w-full rounded border p-3"
             (input)="store.tableNumber.set(table.value)" [value]="store.tableNumber()"></label>
    <button type="button" class="w-full rounded bg-ember p-4 text-white disabled:opacity-40"
            [disabled]="store.busy() || !store.lines().length" (click)="store.create()">Create order (F9)</button>
  `,
})
export class PosCheckout {
  protected readonly store = inject(PosStore);
  protected readonly maxTableLength = APP_CONFIG.maxTableLength;
}
