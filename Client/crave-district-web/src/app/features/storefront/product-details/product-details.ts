import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { CatalogApi } from '../../catalog/catalog-api';
import { CartStore } from '../cart/cart.store';

@Component({
  selector: 'app-product-details',
  imports: [DecimalPipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-xl px-4 py-8">
      @if (product(); as p) {
        <h1 class="text-4xl font-bold">{{ p.name }}</h1>
        <p class="my-2">{{ p.description }}</p>
        <fieldset class="my-4">
          <legend class="font-semibold">Size</legend>
          @for (v of p.variants; track v.id) {
            <label class="block py-2"><input type="radio" name="size" [checked]="variantId() === v.id" (change)="variantId.set(v.id)">
              {{ v.name }} - Rs. {{ v.price | number }}</label>
          }
        </fieldset>
        @if (p.addons.length) {
          <fieldset class="my-4">
            <legend class="font-semibold">Extras</legend>
            @for (a of p.addons; track a.id) {
              <label class="block py-2"><input type="checkbox" [checked]="addonIds().includes(a.id)" (change)="toggle(a.id)">
                {{ a.name }} + Rs. {{ a.price | number }}</label>
            }
          </fieldset>
        }
        <button type="button" class="w-full rounded-full bg-ember p-4 font-semibold text-white" (click)="add()">
          Add to cart - Rs. {{ price() | number }}</button>
      } @else {
        <p>Product not found. <a routerLink="/menu" class="underline">Back to menu</a></p>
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
  protected readonly variantId = linkedSignal(() => this.product()?.variants[0].id ?? '');
  protected readonly addonIds = linkedSignal<string, string[]>({ source: this.slug, computation: () => [] });
  protected readonly price = computed(() => {
    const product = this.product();
    return (product?.variants.find(v => v.id === this.variantId())?.price ?? 0) +
      (product?.addons.filter(a => this.addonIds().includes(a.id)).reduce((sum, addon) => sum + addon.price, 0) ?? 0);
  });

  protected toggle(id: string): void {
    this.addonIds.update(ids => ids.includes(id) ? ids.filter(existing => existing !== id) : [...ids, id]);
  }

  protected add(): void {
    const product = this.product();
    if (!product) return;
    this.cart.add({ productId: product.id, variantId: this.variantId(), addonIds: this.addonIds(), quantity: 1 });
    void this.router.navigateByUrl('/cart');
  }
}
