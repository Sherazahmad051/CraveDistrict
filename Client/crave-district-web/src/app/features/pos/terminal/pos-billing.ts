import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PosCart } from '../cart/pos-cart';
import { PosCheckout } from '../checkout/pos-checkout';
import { PosPayment } from '../payment/pos-payment';
import { PosStore } from '../pos.store';
import { PosTerminal } from './pos-terminal';

@Component({
  selector: 'app-pos-billing',
  imports: [PosTerminal, PosCart, PosCheckout, PosPayment, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.f9)': 'create()' },
  template: `
    <div class="grid gap-4 p-4 lg:grid-cols-[1fr_24rem]">
      <app-pos-terminal />
      <aside class="rounded-xl bg-white p-4">
        <app-pos-cart />
        @if (store.order()) {
          <app-pos-payment />
        } @else {
          <app-pos-checkout />
        }
        <p role="status" class="mt-3">{{ store.message() }}</p>
        @if (store.lastPaid(); as number) {
          <a class="mr-3 underline" [routerLink]="['/print', 'receipt', number]">Print receipt</a>
          <a class="underline" [routerLink]="['/print', 'kot', number]">Print kitchen ticket</a>
        }
      </aside>
    </div>
  `,
})
export class PosBilling {
  protected readonly store = inject(PosStore);

  protected create(): void {
    this.store.create();
  }
}
