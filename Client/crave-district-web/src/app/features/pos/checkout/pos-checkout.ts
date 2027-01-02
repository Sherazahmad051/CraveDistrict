import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { APP_CONFIG } from '../../../core/configuration/app-config';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { Field } from '../../../shared/ui/inputs/field';
import { InputDirective } from '../../../shared/ui/inputs/input.directive';
import { OrderApi } from '../../orders/order-api';
import type { OrderQuote } from '../../orders/order.models';
import { PosStore } from '../pos.store';

type QuoteState = 'idle' | 'loading' | 'ready' | 'error';

/** Short pause before asking the server for a new total, so typing a promo code sends one request. */
const QUOTE_DEBOUNCE_MS = 250;

/**
 * Ticket options and the create action. The totals box is a live preview from the server's quote
 * endpoint (the same pricing code that creates the order); the order is still created through
 * PosStore with its Idempotency-Key and the server recalculates the final amount.
 */
@Component({
  selector: 'app-pos-checkout',
  imports: [DecimalPipe, ButtonDirective, Field, InputDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <app-field label="Table number" for="pos-table" [optional]="true" hint="Leave blank for takeaway.">
        <input #table id="pos-table" appInput [attr.maxlength]="maxTableLength" inputmode="numeric" autocomplete="off"
               placeholder="e.g. 7" [disabled]="store.busy()" [value]="store.tableNumber()"
               (input)="store.setTable(table.value)" (keydown.enter)="$event.preventDefault(); create()" />
      </app-field>
      <app-field label="Promo code" for="pos-promo" [optional]="true">
        <input #promo id="pos-promo" appInput class="uppercase" maxlength="40" placeholder="e.g. SAVE10" autocomplete="off"
               [disabled]="store.busy()" [value]="store.discountCode()"
               (input)="store.setDiscount(promo.value)" (keydown.enter)="$event.preventDefault(); create()" />
      </app-field>

      @if (store.lines().length) {
        <section class="rounded-xl bg-surface-2 p-3" aria-label="Total preview" aria-live="polite">
          @if (quoteState() === 'error') {
            <p class="text-sm font-medium text-danger-ink" role="alert">{{ quoteError() }}</p>
            <p class="mt-1 text-xs cd-muted">The final total is calculated when the order is created.</p>
          } @else if (quote(); as q) {
            <dl class="space-y-1 text-sm">
              <div class="flex justify-between gap-3">
                <dt>Subtotal</dt><dd class="tabular-nums">Rs. {{ q.subtotal | number }}</dd>
              </div>
              @if (q.discountAmount > 0) {
                <div class="flex justify-between gap-3 font-medium text-success-ink">
                  <dt>Discount ({{ q.discountCode }})</dt><dd class="tabular-nums">− Rs. {{ q.discountAmount | number }}</dd>
                </div>
              }
              <div class="flex justify-between gap-3">
                <dt>Tax</dt><dd class="tabular-nums">Rs. {{ q.tax | number }}</dd>
              </div>
              <div class="flex justify-between gap-3 border-t border-line pt-1.5 text-base font-bold">
                <dt>Total</dt><dd class="tabular-nums">Rs. {{ q.total | number }}</dd>
              </div>
            </dl>
            @if (quoteState() === 'loading') {
              <p class="mt-1 text-xs cd-muted" role="status">Updating total...</p>
            }
          } @else {
            <span class="cd-sr-only" role="status">Calculating total...</span>
            <div class="space-y-1.5" aria-hidden="true">
              <div class="cd-skeleton h-4 w-full"></div>
              <div class="cd-skeleton h-4 w-2/3"></div>
              <div class="cd-skeleton h-5 w-1/2"></div>
            </div>
          }
        </section>
      }

      <button type="button" appButton variant="primary" size="lg" [block]="true"
              [disabled]="store.locked() || !store.lines().length" [attr.aria-busy]="store.busy()" (click)="create()">
        {{ store.busy() ? 'Creating order...' : 'Create order (F9)' }}
      </button>
    </div>
  `,
})
export class PosCheckout {
  protected readonly store = inject(PosStore);
  private readonly orderApi = inject(OrderApi);
  protected readonly maxTableLength = APP_CONFIG.maxTableLength;
  protected readonly quote = signal<OrderQuote | null>(null);
  protected readonly quoteState = signal<QuoteState>('idle');
  protected readonly quoteError = signal('');
  /** Only a blank/non-blank table switch matters for the quote; typing digits does not re-quote. */
  protected readonly isDineIn = computed(() => this.store.tableNumber().trim().length > 0);

  constructor() {
    effect((onCleanup) => {
      const lines = this.store.lines();
      const type = this.isDineIn() ? 'DineIn' : 'Takeaway';
      const code = this.store.discountCode().trim();
      if (!lines.length) {
        this.quote.set(null);
        this.quoteState.set('idle');
        this.quoteError.set('');
        return;
      }
      this.quoteState.set('loading');
      this.quoteError.set('');
      let cancelled = false;
      let subscription: { unsubscribe(): void } | undefined;
      const timer = setTimeout(() => {
        if (cancelled) return;
        subscription = this.orderApi.quote({
          type,
          discountCode: code || null,
          lines: lines.map(line => ({
            productId: Number(line.product.id),
            variantId: Number(line.variant.id),
            addonIds: line.addons.map(addon => Number(addon.id)),
            quantity: line.quantity,
          })),
        }).subscribe({
          next: value => {
            if (cancelled) return;
            this.quote.set(value);
            this.quoteState.set('ready');
          },
          error: (error: HttpErrorResponse) => {
            if (cancelled) return;
            this.quote.set(null);
            this.quoteState.set('error');
            this.quoteError.set(
              error.error?.detail ?? error.error?.title ?? 'The total could not be calculated. Check your connection.',
            );
          },
        });
      }, QUOTE_DEBOUNCE_MS);
      onCleanup(() => {
        cancelled = true;
        clearTimeout(timer);
        subscription?.unsubscribe();
      });
    });
  }

  protected create(): void {
    this.store.create();
  }
}
