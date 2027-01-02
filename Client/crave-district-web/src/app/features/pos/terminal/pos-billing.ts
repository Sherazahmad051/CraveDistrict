import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Badge } from '../../../shared/ui/badges/badge';
import { PosCart } from '../cart/pos-cart';
import { PosCheckout } from '../checkout/pos-checkout';
import { PosPayment } from '../payment/pos-payment';
import { PosStore } from '../pos.store';
import { PosTerminal } from './pos-terminal';

/**
 * Billing screen: menu on the left, ticket on the right. The right column stays in view on large
 * screens; F9 creates the open ticket from anywhere on the page.
 */
@Component({
  selector: 'app-pos-billing',
  imports: [PosTerminal, PosCart, PosCheckout, PosPayment, RouterLink, Badge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.f9)': 'create()' },
  template: `
    <div class="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <app-pos-terminal />
      <aside class="cd-card p-4 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto" aria-label="Current ticket">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-2xl font-bold">Current ticket</h2>
          @if (store.order()) {
            <app-badge tone="warning">Awaiting payment</app-badge>
          }
        </div>
        <div class="mt-3">
          <app-pos-cart />
        </div>
        <div class="mt-4 border-t border-line pt-4">
          @if (store.order()) {
            <app-pos-payment />
          } @else {
            <app-pos-checkout />
          }
        </div>

        @if (store.message()) {
          <p class="mt-3 rounded-xl px-4 py-3 text-sm font-medium"
             [class.bg-danger-bg]="store.failed()" [class.text-danger-ink]="store.failed()"
             [class.bg-success-bg]="!store.failed()" [class.text-success-ink]="!store.failed()"
             [attr.role]="store.failed() ? 'alert' : 'status'">{{ store.message() }}</p>
        }

        @if (store.lastPaid(); as number) {
          <div class="mt-4 border-t border-line pt-3">
            <p class="text-xs font-bold uppercase tracking-wider cd-muted">Last paid: {{ number }}</p>
            <div class="mt-2 flex flex-wrap gap-2">
              <a appButton variant="secondary" size="sm" [routerLink]="['/print', 'receipt', number]">Print receipt</a>
              <a appButton variant="secondary" size="sm" [routerLink]="['/print', 'kot', number]">Print kitchen ticket</a>
            </div>
          </div>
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
