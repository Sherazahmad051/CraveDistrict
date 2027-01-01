import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { CatalogApi } from '../../catalog/catalog-api';
import { CategoryNav } from '../../catalog/categories/category-nav';
import { ProductGrid } from '../../catalog/products/product-grid';

@Component({
  selector: 'app-menu',
  imports: [CategoryNav, ProductGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-6xl space-y-4 px-4 py-8">
      <h1 class="text-4xl font-bold">Menu</h1>
      <input type="search" aria-label="Search menu" placeholder="Search menu"
             class="w-full rounded-lg border bg-white p-3" (input)="query.set($any($event.target).value)">
      <app-category-nav [activeSlug]="category()" />
      <app-product-grid [products]="visible()" />
    </div>
  `,
})
export class Menu {
  protected readonly catalogue = inject(CatalogApi);
  readonly category = input<string | undefined>();
  protected readonly query = signal('');
  protected readonly visible = computed(() => this.catalogue.products.filter(product =>
    (!this.category() || product.category === this.category()) &&
    product.name.toLowerCase().includes(this.query().trim().toLowerCase())));
}
