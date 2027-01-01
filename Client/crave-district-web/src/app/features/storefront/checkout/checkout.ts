import { ChangeDetectionStrategy, Component, inject, linkedSignal, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { phoneValidator } from '../../../shared/validators/phone.validator';
import { DiscountApi } from '../../discounts/discount-api';
import type { DiscountValidation } from '../../discounts/discount.models';
import { OrderStore } from '../../orders/order.store';
import type { PublicOrderType } from '../../orders/order.models';
import { CartStore } from '../cart/cart.store';

interface PromoState {
  applied: DiscountValidation | null;
  message: string;
}

@Component({
  selector: 'app-checkout',
  imports: [ReactiveFormsModule, DecimalPipe, RouterLink],
  providers: [OrderStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-xl px-4 py-8">
      <h1 class="mb-4 text-4xl font-bold">Checkout</h1>
      @if (cart.count()) {
        <form [formGroup]="form" (ngSubmit)="check()" (input)="order.resetMessage()" class="space-y-3">
          <label class="block">Name <input formControlName="name" class="w-full rounded border bg-white p-3"></label>
          <label class="block">Phone <input formControlName="phone" type="tel" placeholder="03XXXXXXXXX" class="w-full rounded border bg-white p-3"></label>
          <label class="block">Order type
            <select formControlName="type" class="w-full rounded border bg-white p-3">
              <option value="takeaway">Takeaway</option><option value="delivery">Delivery</option>
            </select></label>
          @if (form.controls.type.value === 'delivery') {
            <label class="block">Address <textarea formControlName="address" class="w-full rounded border bg-white p-3"></textarea></label>
          }
          <p class="font-semibold">Subtotal: Rs. {{ cart.subtotal() | number }}</p>
          <div class="rounded border p-3">
            <label class="block" for="promo">Promo code (optional)</label>
            <div class="flex gap-2">
              <input #promoInput id="promo" class="w-full rounded border bg-white p-3 uppercase" maxlength="40"
                     placeholder="e.g. SAVE10" autocomplete="off" [disabled]="!!promo().applied"
                     (keydown.enter)="$event.preventDefault(); applyPromo(promoInput)">
              @if (promo().applied) {
                <button type="button" class="rounded border px-4" (click)="removePromo(promoInput)">Remove</button>
              } @else {
                <button type="button" class="rounded border px-4" [disabled]="promoBusy()" (click)="applyPromo(promoInput)">Apply</button>
              }
            </div>
            @if (promo().applied; as p) {
              <p class="mt-2 text-sm"><strong>{{ p.code }}</strong> saves Rs. {{ p.discountAmount | number }}. After discount: Rs. {{ p.newTotal | number }} (tax and delivery are added by the server).</p>
            }
            @if (promo().message) { <p class="mt-2 text-sm" role="status">{{ promo().message }}</p> }
          </div>
          <button class="w-full rounded-full bg-ember p-4 text-white" [disabled]="order.sending() || promoBusy()">Place order (pay on receipt)</button>
          <p role="status">{{ order.message() }}</p>
        </form>
      } @else {
        <p>Your cart is empty. <a routerLink="/menu" class="underline">Browse the menu</a></p>
      }
    </div>
  `,
})
export class Checkout {
  private readonly promoApi = inject(DiscountApi);
  protected readonly cart = inject(CartStore);
  protected readonly order = inject(OrderStore);
  protected readonly promoBusy = signal(false);
  /** The applied code is dropped whenever the cart subtotal changes, so it is always checked for the current basket. */
  protected readonly promo = linkedSignal<number, PromoState>({
    source: () => this.cart.subtotal(),
    computation: () => ({ applied: null, message: '' }),
  });
  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    phone: ['', [Validators.required, phoneValidator]],
    type: ['takeaway'],
    address: [''],
  });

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
    const value = this.form.getRawValue();
    if (this.order.sending() || this.promoBusy()) return;
    if (this.form.invalid || (value.type === 'delivery' && !value.address.trim())) {
      this.order.setMessage('Enter your name, an 11-digit mobile number starting 03, and an address for delivery.');
      return;
    }
    this.order.place({
      name: value.name,
      phone: value.phone,
      type: value.type as PublicOrderType,
      address: value.address,
      discountCode: this.promo().applied?.code ?? null,
    });
  }
}
