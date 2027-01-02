import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { CatalogApi } from '../../catalog/catalog-api';
import { CartStore } from '../cart/cart.store';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { LoadingState } from '../../../shared/ui/loaders/loading-state';
import { QuantityStepper } from '../../../shared/ui/quantity-stepper/quantity-stepper';
import { EmptyState } from '../../../shared/ui/states/empty-state';
import { ErrorState } from '../../../shared/ui/states/error-state';

/**
 * Mobile-first dish page: size and extras as large touch targets, quantity stepper and one clear
 * add-to-cart action showing the running price. Handles catalogue loading, load failure and a
 * dish that is no longer on the menu.
 */
@Component({
  selector: 'app-product-details',
  imports: [DecimalPipe, RouterLink, ButtonDirective, LoadingState, QuantityStepper, EmptyState, ErrorState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl px-4 py-6 md:py-10">
      @if (loading()) {
        <div class="grid gap-8 md:grid-cols-2">
          <div class="cd-skeleton hidden aspect-square md:block" aria-hidden="true"></div>
          <app-loading-state label="Loading dish..." [rows]="5" />
        </div>
      } @else if (catalogue.status() === 'error') {
        <app-error-state title="This dish could not be loaded" [message]="catalogue.error()" (retry)="catalogue.retry()" />
      } @else if (product(); as p) {
        <nav aria-label="Breadcrumb" class="text-sm cd-muted">
          <a routerLink="/menu" class="hover:underline">Menu</a>
          <span class="mx-2" aria-hidden="true">/</span>
          <a [routerLink]="['/menu', p.category]" class="hover:underline">{{ catalogue.categoryName(p.category) }}</a>
        </nav>

        <div class="mt-4 grid gap-8 md:grid-cols-[0.9fr_1.1fr] md:items-start">
          <div class="relative hidden aspect-square items-center justify-center overflow-hidden rounded-3xl md:flex"
               style="background: linear-gradient(135deg, #F5B82E 0%, #E0A31B 45%, #D7352A 100%);" aria-hidden="true">
            <span class="font-display text-[7rem] font-bold uppercase leading-none text-charcoal/80">{{ initials(p.name) }}</span>
            <span class="absolute left-4 top-4 rounded-full bg-charcoal/90 px-3 py-1 text-xs font-bold uppercase tracking-wider text-cream">
              {{ catalogue.categoryName(p.category) }}
            </span>
          </div>

          <div>
            <p class="text-xs font-bold uppercase tracking-[0.16em] text-link md:hidden">{{ catalogue.categoryName(p.category) }}</p>
            <h1 class="mt-1 text-4xl font-bold md:text-5xl">{{ p.name }}</h1>
            @if (p.description) {
              <p class="mt-3 cd-muted">{{ p.description }}</p>
            }

            <fieldset class="mt-6">
              <legend class="text-sm font-bold uppercase tracking-wider">Choose a size</legend>
              <div class="mt-2 grid gap-2 sm:grid-cols-2">
                @for (v of p.variants; track v.id) {
                  <label class="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-line-strong bg-surface px-4 py-3 has-[:checked]:border-ember has-[:checked]:bg-surface-2">
                    <span class="flex items-center gap-3">
                      <input type="radio" name="size" class="size-5 shrink-0 accent-ember"
                             [checked]="variantId() === v.id" (change)="variantId.set(v.id)" />
                      <span class="font-semibold">{{ v.name }}</span>
                    </span>
                    <span class="shrink-0 tabular-nums">Rs. {{ v.price | number }}</span>
                  </label>
                }
              </div>
            </fieldset>

            @if (p.addons.length) {
              <fieldset class="mt-6">
                <legend class="text-sm font-bold uppercase tracking-wider">Add extras</legend>
                <div class="mt-2 grid gap-2 sm:grid-cols-2">
                  @for (a of p.addons; track a.id) {
                    <label class="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-line-strong bg-surface px-4 py-3 has-[:checked]:border-ember has-[:checked]:bg-surface-2">
                      <span class="flex items-center gap-3">
                        <input type="checkbox" class="size-5 shrink-0 accent-ember"
                               [checked]="addonIds().includes(a.id)" (change)="toggle(a.id)" />
                        <span class="font-semibold">{{ a.name }}</span>
                      </span>
                      <span class="shrink-0 tabular-nums">+ Rs. {{ a.price | number }}</span>
                    </label>
                  }
                </div>
              </fieldset>
            }

            <div class="mt-7 flex flex-wrap items-center gap-4">
              <span class="text-sm font-semibold">Quantity</span>
              <app-quantity-stepper [value]="quantity()" [min]="1" [max]="50" [label]="p.name + ' quantity'"
                                    (valueChange)="quantity.set($event)" />
              <span class="ml-auto text-sm cd-muted">Rs. {{ unitPrice() | number }} each</span>
            </div>

            <div class="mt-5">
              <button type="button" appButton variant="primary" size="lg" [block]="true"
                      [disabled]="!variantId()" (click)="add()">
                Add to cart · Rs. {{ price() | number }}
              </button>
            </div>
            <p class="mt-2 text-center text-xs cd-muted">You can change the quantity again in your cart.</p>
          </div>
        </div>
      } @else {
        <app-empty-state eyebrow="Menu" title="This dish isn't on the menu" message="It may have been renamed or taken off the menu. Browse the menu to find something else.">
          <a routerLink="/menu" appButton variant="primary">Browse the menu</a>
        </app-empty-state>
      }
    </div>
  `,
})
export class ProductPage {
  private readonly catalogue = inject(CatalogApi);
  private readonly cart = inject(CartStore);
  private readonly router = inject(Router);
  readonly slug = input('');

  protected readonly product = computed(() => this.catalogue.bySlug(this.slug()));
  protected readonly loading = computed(() => {
    const status = this.catalogue.status();
    return status === 'idle' || status === 'loading';
  });
  protected readonly variantId = linkedSignal(() => this.product()?.variants[0]?.id ?? '');
  protected readonly addonIds = linkedSignal<string, string[]>({ source: this.slug, computation: () => [] });
  protected readonly quantity = linkedSignal<string, number>({ source: this.slug, computation: () => 1 });

  protected readonly unitPrice = computed(() => {
    const product = this.product();
    const variant = product?.variants.find(v => v.id === this.variantId());
    const addonsTotal = product?.addons
      .filter(addon => this.addonIds().includes(addon.id))
      .reduce((sum, addon) => sum + addon.price, 0) ?? 0;
    return (variant?.price ?? 0) + addonsTotal;
  });

  protected readonly price = computed(() => this.unitPrice() * this.quantity());

  protected initials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '?';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  protected toggle(id: string): void {
    this.addonIds.update(ids => ids.includes(id) ? ids.filter(existing => existing !== id) : [...ids, id]);
  }

  protected add(): void {
    const product = this.product();
    if (!product || !this.variantId()) return;
    this.cart.add({
      productId: product.id,
      variantId: this.variantId(),
      addonIds: this.addonIds(),
      quantity: this.quantity(),
    });
    void this.router.navigateByUrl('/cart');
  }
}
