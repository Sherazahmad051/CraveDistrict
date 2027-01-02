import { ChangeDetectionStrategy, Component, effect, inject, linkedSignal, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { phoneValidator } from '../../../shared/validators/phone.validator';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { Field } from '../../../shared/ui/inputs/field';
import { InputDirective } from '../../../shared/ui/inputs/input.directive';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { EmptyState } from '../../../shared/ui/states/empty-state';
import { DiscountApi } from '../../discounts/discount-api';
import type { DiscountValidation } from '../../discounts/discount.models';
import { OrderApi } from '../../orders/order-api';
import type { OrderQuote, PublicOrderType } from '../../orders/order.models';
import { OrderStore } from '../../orders/order.store';
import { CartStore } from '../cart/cart.store';

interface PromoState {
  applied: DiscountValidation | null;
  message: string;
}

type QuoteState = 'idle' | 'loading' | 'ready' | 'error';

/**
 * Guest checkout. Totals (tax, delivery fee and promo discount) come from the server's quote
 * endpoint, which uses the exact same pricing code as order placement. The order is only sent
 * after inline validation passes, and OrderStore keeps the idempotency key for safe retries.
 */
@Component({
  selector: 'app-checkout',
  imports: [ReactiveFormsModule, DecimalPipe, RouterLink, ButtonDirective, Field, InputDirective, PageHeader, EmptyState],
  providers: [OrderStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-2xl px-4 py-8 md:py-10">
      <app-page-header title="Checkout" subtitle="Pay when you receive your order — no account needed." />

      @if (!cart.count() && !order.sending()) {
        <div class="mt-6">
          <app-empty-state eyebrow="Checkout" title="Your cart is empty" message="Add something from the menu before checking out.">
            <a routerLink="/menu" appButton variant="primary">Browse the menu</a>
          </app-empty-state>
        </div>
      } @else {
        <form [formGroup]="form" (ngSubmit)="check()" (input)="order.resetMessage()" novalidate class="mt-6 space-y-5">
          <section class="cd-card space-y-4 p-5" aria-labelledby="checkout-details-heading">
            <h2 id="checkout-details-heading" class="text-2xl font-bold">Your details</h2>
            <app-field label="Full name" for="checkout-name" [error]="showError('name') ? nameError() : ''">
              <input id="checkout-name" appInput formControlName="name" autocomplete="name" maxlength="80"
                     [attr.aria-invalid]="showError('name') ? 'true' : null"
                     [attr.aria-describedby]="showError('name') ? 'checkout-name-error' : null" />
            </app-field>
            <app-field label="Mobile number" for="checkout-phone" hint="11 digits starting 03, for example 03001234567."
                       [error]="showError('phone') ? phoneError() : ''">
              <input id="checkout-phone" appInput type="tel" inputmode="numeric" formControlName="phone" autocomplete="tel"
                     [attr.aria-invalid]="showError('phone') ? 'true' : null"
                     [attr.aria-describedby]="showError('phone') ? 'checkout-phone-error' : null" />
            </app-field>
          </section>

          <section class="cd-card space-y-4 p-5" aria-labelledby="checkout-type-heading">
            <h2 id="checkout-type-heading" class="text-2xl font-bold">How would you like it?</h2>
            <fieldset>
              <legend class="cd-sr-only">Order type</legend>
              <div class="grid gap-2 sm:grid-cols-2">
                <label class="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line-strong bg-surface px-4 py-3 has-[:checked]:border-ember has-[:checked]:bg-surface-2">
                  <input type="radio" class="size-5 shrink-0 accent-ember" formControlName="type" value="takeaway" />
                  <span>
                    <span class="block font-semibold">Takeaway</span>
                    <span class="block text-xs cd-muted">Pick up at the counter</span>
                  </span>
                </label>
                <label class="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line-strong bg-surface px-4 py-3 has-[:checked]:border-ember has-[:checked]:bg-surface-2">
                  <input type="radio" class="size-5 shrink-0 accent-ember" formControlName="type" value="delivery" />
                  <span>
                    <span class="block font-semibold">Delivery</span>
                    <span class="block text-xs cd-muted">We bring it to your door</span>
                  </span>
                </label>
              </div>
            </fieldset>
            @if (orderType() === 'delivery') {
              <app-field label="Delivery address" for="checkout-address" [error]="addressError()">
                <textarea id="checkout-address" appInput formControlName="address" rows="3" autocomplete="street-address" maxlength="300"
                          [attr.aria-invalid]="addressError() ? 'true' : null"
                          [attr.aria-describedby]="addressError() ? 'checkout-address-error' : null"></textarea>
              </app-field>
            }
          </section>

          <section class="cd-card space-y-4 p-5" aria-labelledby="checkout-order-heading">
            <h2 id="checkout-order-heading" class="text-2xl font-bold">Your order</h2>
            <ul class="divide-y divide-line text-sm">
              @for (i of cart.items(); track i.index) {
                <li class="flex items-start justify-between gap-3 py-2">
                  <span>
                    <strong class="font-semibold">{{ i.quantity }}×</strong> {{ i.product.name }}
                    <span class="cd-muted">({{ i.variant.name }})</span>
                    @if (i.addons.length) { <span class="block text-xs cd-muted">{{ addonNames(i.addons) }}</span> }
                  </span>
                  <span class="shrink-0 tabular-nums">Rs. {{ i.total | number }}</span>
                </li>
              }
            </ul>

            <div class="rounded-xl bg-surface-2 p-4" aria-live="polite">
              @if (quoteState() === 'error') {
                <p class="text-sm font-medium text-danger-ink" role="alert">
                  We could not calculate your total right now. The restaurant will confirm the final total from your order.
                </p>
                <p class="mt-2 flex justify-between text-sm">
                  <span>Items subtotal</span><span class="tabular-nums">Rs. {{ cart.subtotal() | number }}</span>
                </p>
              } @else if (quote(); as q) {
                <dl class="space-y-1.5 text-sm">
                  <div class="flex justify-between gap-3"><dt>Subtotal</dt><dd class="tabular-nums">Rs. {{ q.subtotal | number }}</dd></div>
                  @if (q.discountAmount > 0) {
                    <div class="flex justify-between gap-3 font-medium text-success-ink">
                      <dt>Discount ({{ q.discountCode }})</dt>
                      <dd class="tabular-nums">− Rs. {{ q.discountAmount | number }}</dd>
                    </div>
                  }
                  <div class="flex justify-between gap-3"><dt>Tax</dt><dd class="tabular-nums">Rs. {{ q.tax | number }}</dd></div>
                  @if (orderType() === 'delivery' || q.deliveryFee > 0) {
                    <div class="flex justify-between gap-3"><dt>Delivery fee</dt><dd class="tabular-nums">Rs. {{ q.deliveryFee | number }}</dd></div>
                  }
                  <div class="flex justify-between gap-3 border-t border-line pt-2 text-base font-bold">
                    <dt>Total</dt><dd class="tabular-nums">Rs. {{ q.total | number }}</dd>
                  </div>
                </dl>
                @if (quoteState() === 'loading') {
                  <p class="mt-2 text-xs cd-muted" role="status">Updating total...</p>
                }
              } @else {
                <div class="space-y-2">
                  <span class="cd-sr-only" role="status">Calculating your total...</span>
                  <div class="cd-skeleton h-4 w-full" aria-hidden="true"></div>
                  <div class="cd-skeleton h-4 w-2/3" aria-hidden="true"></div>
                </div>
              }
            </div>

            <div>
              <label class="cd-label" for="promo">Promo code <span class="font-normal cd-muted">(optional)</span></label>
              <div class="mt-1.5 flex gap-2">
                <input #promoInput id="promo" appInput class="uppercase" maxlength="40" placeholder="e.g. SAVE10"
                       autocomplete="off" [disabled]="!!promo().applied"
                       (keydown.enter)="$event.preventDefault(); applyPromo(promoInput)" />
                @if (promo().applied) {
                  <button type="button" appButton variant="secondary" (click)="removePromo(promoInput)">Remove</button>
                } @else {
                  <button type="button" appButton variant="secondary" [disabled]="promoBusy()" (click)="applyPromo(promoInput)">
                    {{ promoBusy() ? 'Checking...' : 'Apply' }}
                  </button>
                }
              </div>
              @if (promo().applied; as p) {
                <p class="mt-2 text-sm font-medium text-success-ink" role="status">{{ p.code }} applied — Rs. {{ p.discountAmount | number }} off.</p>
              }
              @if (promo().message) {
                <p class="mt-2 text-sm font-medium text-danger-ink" role="alert">{{ promo().message }}</p>
              }
            </div>
          </section>

          <div class="space-y-3">
            @if (order.message() && !order.sending()) {
              <p class="rounded-xl bg-danger-bg px-4 py-3 text-sm font-medium text-danger-ink" role="alert">{{ order.message() }}</p>
            }
            <button type="submit" appButton variant="primary" size="lg" [block]="true"
                    [disabled]="order.sending() || promoBusy()" [attr.aria-busy]="order.sending()">
              {{ order.sending() ? 'Placing order...' : 'Place order' }}
            </button>
            <p class="text-center text-xs cd-muted">Pay on receipt — cash at pickup or on delivery.</p>
          </div>
        </form>
      }
    </div>
  `,
})
export class Checkout {
  private readonly promoApi = inject(DiscountApi);
  private readonly orderApi = inject(OrderApi);
  protected readonly cart = inject(CartStore);
  protected readonly order = inject(OrderStore);
  protected readonly promoBusy = signal(false);
  protected readonly submitted = signal(false);
  protected readonly quoteState = signal<QuoteState>('idle');
  protected readonly quote = signal<OrderQuote | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    phone: ['', [Validators.required, phoneValidator]],
    type: ['takeaway'],
    address: [''],
  });

  protected readonly orderType = toSignal(this.form.controls.type.valueChanges, {
    initialValue: this.form.controls.type.value,
  });

  /** The applied code is dropped whenever the cart subtotal changes, so it is always checked for the current basket. */
  protected readonly promo = linkedSignal<number, PromoState>({
    source: () => this.cart.subtotal(),
    computation: () => ({ applied: null, message: '' }),
  });

  constructor() {
    // Refresh the server quote whenever the basket, order type or applied promo code changes.
    effect((onCleanup) => {
      const lines = this.cart.items().map(item => ({
        productId: Number(item.product.id),
        variantId: Number(item.variant.id),
        addonIds: item.addons.map(addon => Number(addon.id)),
        quantity: item.quantity,
      }));
      const type = this.orderType() as PublicOrderType;
      const code = this.promo().applied?.code ?? null;
      if (!lines.length) {
        this.quote.set(null);
        this.quoteState.set('idle');
        return;
      }
      this.quoteState.set('loading');
      let cancelled = false;
      const subscription = this.orderApi.quote({ type, lines, discountCode: code }).subscribe({
        next: value => {
          if (cancelled) return;
          this.quote.set(value);
          this.quoteState.set('ready');
        },
        error: () => {
          if (cancelled) return;
          this.quote.set(null);
          this.quoteState.set('error');
        },
      });
      onCleanup(() => {
        cancelled = true;
        subscription.unsubscribe();
      });
    });
  }

  protected showError(control: 'name' | 'phone'): boolean {
    return this.submitted() && this.form.controls[control].invalid;
  }

  protected nameError(): string {
    const control = this.form.controls.name;
    if (control.hasError('required')) return 'Enter your name.';
    return 'Name must be 80 characters or fewer.';
  }

  protected phoneError(): string {
    const control = this.form.controls.phone;
    if (control.hasError('required')) return 'Enter your mobile number.';
    return 'Enter an 11-digit number starting 03, for example 03001234567.';
  }

  protected addressError(): string {
    const missing = this.submitted() && this.orderType() === 'delivery' && !this.form.controls.address.value.trim();
    return missing ? 'Enter the delivery address.' : '';
  }

  protected addonNames(addons: { name: string }[]): string {
    return addons.map(addon => addon.name).join(', ');
  }

  protected applyPromo(input: HTMLInputElement): void {
    if (this.promoBusy() || this.promo().applied) return;
    const code = input.value.trim();
    if (!code) {
      this.promo.set({ applied: null, message: 'Enter a promo code.' });
      return;
    }
    this.promoBusy.set(true);
    this.promoApi.validate(code, this.cart.subtotal()).subscribe({
      next: result => {
        this.promoBusy.set(false);
        this.promo.set(result.valid
          ? { applied: result, message: '' }
          : { applied: null, message: result.message ?? 'This promo code cannot be used.' });
      },
      error: () => {
        this.promoBusy.set(false);
        this.promo.set({ applied: null, message: 'The promo code could not be checked. Try again.' });
      },
    });
  }

  protected removePromo(input: HTMLInputElement): void {
    input.value = '';
    this.promo.set({ applied: null, message: '' });
  }

  protected check(): void {
    if (this.order.sending() || this.promoBusy()) return;
    this.submitted.set(true);
    const value = this.form.getRawValue();
    if (this.form.invalid || (value.type === 'delivery' && !value.address.trim())) return;
    this.order.place({
      name: value.name.trim(),
      phone: value.phone.trim(),
      type: value.type as PublicOrderType,
      address: value.address.trim(),
      discountCode: this.promo().applied?.code ?? null,
    });
  }
}
