import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { Field } from '../../../shared/ui/inputs/field';
import { InputDirective } from '../../../shared/ui/inputs/input.directive';
import type { PaymentMethod } from '../../orders/order.models';
import { PosStore } from '../pos.store';

/**
 * Payment panel for the open counter order. Cash shows the change before it is taken; card is
 * recorded after the staff take payment on the restaurant's card machine (this screen never
 * charges a card). Every action is disabled while a request is in flight.
 */
@Component({
  selector: 'app-pos-payment',
  imports: [DecimalPipe, ButtonDirective, Field, InputDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.order(); as o) {
      <section class="space-y-3" aria-labelledby="pos-payment-heading">
        <div class="rounded-xl bg-surface-2 p-3">
          <p class="text-xs font-bold uppercase tracking-wider cd-muted">Amount due</p>
          <p class="mt-0.5 font-display text-3xl font-bold tabular-nums">Rs. {{ o.total | number }}</p>
          <p class="mt-1 text-sm tabular-nums cd-muted">{{ o.number }}</p>
          @if (o.discountAmount) {
            <p class="mt-1 text-sm">
              Subtotal Rs. {{ o.subtotal | number }} · {{ o.discountCode }} saves Rs. {{ o.discountAmount | number }}
            </p>
          }
        </div>

        <h3 id="pos-payment-heading" class="text-base font-bold">Cash</h3>
        <app-field label="Cash received" for="pos-cash">
          <input #cash id="pos-cash" appInput type="number" inputmode="decimal" min="0" step="0.01" placeholder="0"
                 class="text-lg font-semibold tabular-nums" [disabled]="store.busy()" [value]="tendered() ?? ''"
                 (input)="tendered.set(parseCash(cash.value))" />
        </app-field>
        <div class="flex flex-wrap items-center justify-between gap-2">
          @if (change() !== null) {
            <p class="text-sm font-semibold text-success-ink" role="status">Change: Rs. {{ change() | number }}</p>
          } @else if (tendered() !== null && shortBy() > 0) {
            <p class="text-sm font-medium text-danger-ink" role="status">Short by Rs. {{ shortBy() | number }}</p>
          } @else {
            <p class="text-sm cd-muted">Enter the cash received.</p>
          }
          <button type="button" appButton variant="secondary" size="sm" [disabled]="store.busy()" (click)="exact(o.total)">
            Exact · Rs. {{ o.total | number }}
          </button>
        </div>
        <button type="button" appButton variant="primary" size="lg" [block]="true"
                [disabled]="store.busy() || change() === null" [attr.aria-busy]="store.busy() && pending() === 'Cash'"
                (click)="takeCash()">
          {{ store.busy() && pending() === 'Cash' ? 'Saving...' : 'Take cash' }}
        </button>

        <div class="space-y-2 border-t border-line pt-3">
          <h3 class="text-base font-bold">Card</h3>
          <p class="text-xs cd-muted">
            Take payment on the card machine first, then record it here. This screen does not charge the card.
          </p>
          <button type="button" appButton variant="secondary" size="lg" [block]="true"
                  [disabled]="store.busy()" [attr.aria-busy]="store.busy() && pending() === 'Card'" (click)="takeCard()">
            {{ store.busy() && pending() === 'Card' ? 'Saving...' : 'Card payment received · Rs. ' + (o.total | number) }}
          </button>
        </div>

        <button type="button" appButton variant="ghost" size="sm" [block]="true" [disabled]="store.busy()"
                (click)="store.reset()">Leave unpaid and start a new ticket</button>
      </section>
    }
  `,
})
export class PosPayment {
  protected readonly store = inject(PosStore);
  protected readonly tendered = linkedSignal<string | undefined, number | null>({
    source: () => this.store.order()?.number,
    computation: () => null,
  });
  /** Which payment method is being saved, so only that button shows the busy label. */
  protected readonly pending = signal<PaymentMethod | null>(null);

  protected readonly change = computed(() => {
    const order = this.store.order();
    const cash = this.tendered();
    return order && cash !== null && cash >= order.total ? cash - order.total : null;
  });

  protected readonly shortBy = computed(() => {
    const order = this.store.order();
    const cash = this.tendered();
    return order && cash !== null && cash < order.total ? order.total - cash : 0;
  });

  protected parseCash(value: string): number | null {
    if (value.trim() === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  protected exact(total: number): void {
    this.tendered.set(total);
  }

  protected takeCash(): void {
    const cash = this.tendered();
    if (cash === null) return;
    this.send('Cash', cash);
  }

  protected takeCard(): void {
    this.send('Card', 0);
  }

  private send(method: PaymentMethod, tendered: number): void {
    if (this.store.busy()) return;
    this.pending.set(method);
    this.store.pay(method, tendered);
  }
}
