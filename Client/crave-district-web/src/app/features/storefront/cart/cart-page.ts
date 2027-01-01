import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CartStore } from './cart.store';

@Component({
  selector: 'app-cart-page',
  imports: [DecimalPipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-2xl px-4 py-8">
      <h1 class="mb-4 text-4xl font-bold">Your Cart</h1>
      @for (i of cart.items(); track i.index) {
        <div class="flex items-center gap-3 border-b py-3">
          <div class="flex-1">
            <p class="font-semibold">{{ i.product.name }} ({{ i.variant.name }})</p>
            @for (a of i.addons; track a.id) { <p class="text-sm opacity-70">+ {{ a.name }}</p> }
          </div>
          <button type="button" class="size-11 rounded border" aria-label="Decrease quantity" (click)="cart.change(i.index, -1)">-</button>
          <span>{{ i.quantity }}</span>
          <button type="button" class="size-11 rounded border" aria-label="Increase quantity" (click)="cart.change(i.index, 1)">+</button>
          <span class="w-24 text-right">Rs. {{ i.total | number }}</span>
          <button type="button" class="underline" (click)="cart.change(i.index, -i.quantity)">Remove</button>
        </div>
      } @empty {
        <p>Your cart is empty. <a routerLink="/menu" class="underline">Browse the menu</a></p>
      }
      @if (cart.count()) {
        <p class="my-4 text-right text-xl font-semibold">Subtotal: Rs. {{ cart.subtotal() | number }}</p>
        <a routerLink="/checkout" class="block rounded-full bg-ember p-4 text-center text-white">Checkout</a>
      }
    </div>
  `,
})
export class CartPage {
  protected readonly cart = inject(CartStore);
}
