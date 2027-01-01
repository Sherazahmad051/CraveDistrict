import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { phoneValidator } from '../../../shared/validators/phone.validator';
import { OrderStore } from '../../orders/order.store';
import type { PublicOrderType } from '../../orders/order.models';
import { CartStore } from '../cart/cart.store';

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
          <button class="w-full rounded-full bg-ember p-4 text-white" [disabled]="order.sending()">Place order (pay on receipt)</button>
          <p role="status">{{ order.message() }}</p>
        </form>
      } @else {
        <p>Your cart is empty. <a routerLink="/menu" class="underline">Browse the menu</a></p>
      }
    </div>
  `,
})
export class Checkout {
  protected readonly cart = inject(CartStore);
  protected readonly order = inject(OrderStore);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    phone: ['', [Validators.required, phoneValidator]],
    type: ['takeaway'],
    address: [''],
  });

  protected check(): void {
    const value = this.form.getRawValue();
    if (this.order.sending()) return;
    if (this.form.invalid || (value.type === 'delivery' && !value.address.trim())) {
      this.order.setMessage('Enter your name, an 11-digit mobile number starting 03, and an address for delivery.');
      return;
    }
    this.order.place({
      name: value.name,
      phone: value.phone,
      type: value.type as PublicOrderType,
      address: value.address,
    });
  }
}
