import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CatalogApi } from '../../catalog/catalog-api';
import { ConfirmService } from '../../../shared/ui/modals/confirm.service';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { QuantityStepper } from '../../../shared/ui/quantity-stepper/quantity-stepper';
import { EmptyState } from '../../../shared/ui/states/empty-state';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { CartStore } from './cart.store';

/** Mobile-first cart: each line has a touch stepper, a clear remove action and its own total. */
@Component({
  selector: 'app-cart-page',
  imports: [DecimalPipe, RouterLink, ButtonDirective, PageHeader, QuantityStepper, EmptyState, ErrorState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-3xl px-4 py-8 md:py-10">
      <app-page-header title="Your cart" [subtitle]="subtitle()" />

      @if (catalogue.status() === 'error' && cart.count() > 0) {
        <div class="mt-6">
          <app-error-state title="Your cart could not be loaded" message="We could not load the menu prices. Check your connection and try again."
                           (retry)="catalogue.retry()" />
        </div>
      } @else if (cart.items().length) {
        <ul class="mt-6 space-y-3">
          @for (i of cart.items(); track i.index) {
            <li class="cd-card flex gap-3 p-4">
              <div class="hidden size-16 shrink-0 items-center justify-center rounded-xl sm:flex"
                   style="background: linear-gradient(135deg, #F5B82E 0%, #E0A31B 45%, #D7352A 100%);" aria-hidden="true">
                <span class="font-display text-2xl font-bold uppercase text-charcoal/80">{{ initials(i.product.name) }}</span>
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <a [routerLink]="['/product', i.product.slug]" class="font-semibold hover:underline">{{ i.product.name }}</a>
                    <p class="text-sm cd-muted">
                      {{ i.variant.name }}@if (i.addons.length) { · {{ addonNames(i.addons) }} }
                    </p>
                  </div>
                  <span class="shrink-0 font-semibold tabular-nums">Rs. {{ i.total | number }}</span>
                </div>
                <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <app-quantity-stepper [value]="i.quantity" [min]="1" [max]="50" [label]="i.product.name + ' quantity'"
                                        (valueChange)="cart.change(i.index, $event - i.quantity)" />
                  <button type="button"
                          class="min-h-11 rounded-full px-3 text-sm font-semibold text-link underline underline-offset-4 hover:bg-surface-2"
                          (click)="cart.change(i.index, -i.quantity)">Remove</button>
                </div>
              </div>
            </li>
          }
        </ul>

        <div class="cd-card mt-6 space-y-3 p-5">
          <div class="flex items-center justify-between text-lg font-semibold">
            <span>Subtotal</span>
            <span class="tabular-nums">Rs. {{ cart.subtotal() | number }}</span>
          </div>
          <p class="text-sm cd-muted">Taxes and any delivery fee are calculated at checkout.</p>
          <a routerLink="/checkout" appButton variant="primary" size="lg" [block]="true">Go to checkout</a>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <a routerLink="/menu" class="cd-link text-sm">Add more items</a>
            <button type="button"
                    class="min-h-11 rounded-full px-3 text-sm font-semibold text-danger-ink hover:bg-danger-bg"
                    (click)="clearCart()">Clear cart</button>
          </div>
        </div>
      } @else {
        <div class="mt-6">
          <app-empty-state eyebrow="Cart" title="Your cart is empty" message="Add a dish from the menu and it will show up here.">
            <a routerLink="/menu" appButton variant="primary">Browse the menu</a>
          </app-empty-state>
        </div>
      }
    </div>
  `,
})
export class CartPage {
  protected readonly cart = inject(CartStore);
  protected readonly catalogue = inject(CatalogApi);
  private readonly confirm = inject(ConfirmService);

  protected subtitle(): string {
    const count = this.cart.count();
    return count ? `${count} ${count === 1 ? 'item' : 'items'} ready to order` : 'Nothing in your cart yet.';
  }

  protected initials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '?';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  protected addonNames(addons: { name: string }[]): string {
    return addons.map(addon => addon.name).join(', ');
  }

  protected async clearCart(): Promise<void> {
    if (!this.cart.count()) return;
    const confirmed = await this.confirm.confirm({
      title: 'Clear your cart?',
      message: 'All items will be removed from your cart.',
      confirmLabel: 'Clear cart',
      tone: 'danger',
    });
    if (confirmed) this.cart.clear();
  }
}
