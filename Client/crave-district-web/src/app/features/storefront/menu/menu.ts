import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { CatalogApi } from '../../catalog/catalog-api';
import { CategoryNav } from '../../catalog/categories/category-nav';
import { ProductGrid } from '../../catalog/products/product-grid';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { ErrorState } from '../../../shared/ui/states/error-state';

@Component({
  selector: 'app-menu',
  imports: [CategoryNav, ProductGrid, ButtonDirective, PageHeader, ErrorState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-6xl space-y-6 px-4 py-8 md:py-10">
      <app-page-header title="Menu" subtitle="Pick a category, search for a dish and customise it your way." />

      <div class="space-y-4">
        <label class="cd-sr-only" for="menu-search">Search the menu</label>
        <input id="menu-search" type="search" appInput placeholder="Search the menu..."
               autocomplete="off" [value]="query()" (input)="query.set($any($event.target).value)" />
        @if (catalogue.status() === 'ready') {
          <app-category-nav [activeSlug]="category()" />
        }
      </div>

      @if (loading()) {
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          @for (n of skeletons; track n) {
            <div class="cd-card p-4">
              <div class="cd-skeleton h-36"></div>
              <div class="cd-skeleton mt-4 h-5 w-2/3"></div>
              <div class="cd-skeleton mt-2 h-4 w-full"></div>
              <div class="cd-skeleton mt-2 h-4 w-1/2"></div>
            </div>
          }
        </div>
      } @else if (catalogue.status() === 'error') {
        <app-error-state title="The menu could not be loaded" [message]="catalogue.error()" (retry)="catalogue.retry()" />
      } @else {
        <app-product-grid [products]="visible()" [emptyTitle]="emptyTitle()"
                          emptyMessage="Try a different search or browse another category." />
        @if (catalogue.hasMore()) {
          <div class="flex flex-col items-center gap-2 pt-2">
            @if (catalogue.loadMoreError()) {
              <p class="text-sm font-medium text-danger-ink" role="alert">{{ catalogue.loadMoreError() }}</p>
            }
            <button type="button" appButton variant="secondary" size="lg"
                    [disabled]="catalogue.loadingMore()" (click)="catalogue.loadMore()">
              {{ catalogue.loadingMore() ? 'Loading dishes...' : 'Load more dishes' }}
            </button>
          </div>
        }
      }
    </div>
  `,
})
export class Menu {
  protected readonly catalogue = inject(CatalogApi);
  readonly category = input<string | undefined>();
  protected readonly query = signal('');
  protected readonly skeletons = [1, 2, 3, 4, 5, 6];

  protected readonly loading = computed(() => {
    const status = this.catalogue.status();
    return status === 'idle' || status === 'loading';
  });

  protected readonly visible = computed(() => this.catalogue.products().filter(product =>
    (!this.category() || product.category === this.category()) &&
    product.name.toLowerCase().includes(this.query().trim().toLowerCase())));

  protected readonly emptyTitle = computed(() => {
    const term = this.query().trim();
    return term ? `No matches for “${term}”` : 'Nothing in this category yet';
  });
}
