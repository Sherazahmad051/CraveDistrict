import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogApi } from '../../catalog/catalog-api';
import { ProductGrid } from '../../catalog/products/product-grid';
import { BRAND } from '../../../shared/utilities/brand';

@Component({
  selector: 'app-home',
  imports: [RouterLink, ProductGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="bg-charcoal px-4 py-24 text-center text-cream">
      <h1 class="text-6xl font-bold text-mustard md:text-8xl">{{ brand.name }}</h1>
      <p class="mt-4 text-xl">{{ brand.tagline }}</p>
      <a routerLink="/menu" class="mt-8 inline-block rounded-full bg-ember px-8 py-4 font-semibold text-white">View Menu</a>
    </section>
    <div class="mx-auto max-w-6xl space-y-12 px-4 py-12">
      <section>
        <h2 class="mb-4 text-3xl font-bold">Categories</h2>
        <div class="flex flex-wrap gap-2">
          @for (c of catalogue.categories; track c.slug) {
            <a [routerLink]="['/menu', c.slug]" class="rounded-full border border-charcoal px-4 py-2">{{ c.name }}</a>
          }
        </div>
      </section>
      <section>
        <h2 class="mb-4 text-3xl font-bold">Featured</h2>
        <app-product-grid [products]="featured" />
      </section>
      <section>
        <h2 class="mb-4 text-3xl font-bold">About Us</h2>
        <p>Fast food cooked to order, for dine-in, takeaway and delivery.</p>
        <a routerLink="/about" class="mt-3 inline-block font-semibold underline">More about {{ brand.name }}</a>
      </section>
    </div>
  `,
})
export class Home {
  protected readonly brand = BRAND;
  protected readonly catalogue = inject(CatalogApi);
  protected readonly featured = this.catalogue.products.filter(product => product.featured);
}
