import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { EmptyState } from '../../../shared/ui/states/empty-state';
import { CatalogApi } from '../catalog-api';
import type { Product } from '../catalog.models';

/** Responsive product cards. Product photos are not part of the catalogue yet, so each card uses an original monogram tile. */
@Component({
  selector: 'app-product-grid',
  imports: [RouterLink, DecimalPipe, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (products().length) {
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        @for (p of products(); track p.id) {
          <a [routerLink]="['/product', p.slug]"
             class="cd-card group flex flex-col p-4 transition-transform duration-200 hover:-translate-y-1 motion-reduce:transform-none">
            <div class="relative mb-4 flex h-36 items-center justify-center overflow-hidden rounded-xl"
                 style="background: linear-gradient(135deg, #F5B82E 0%, #E0A31B 45%, #D7352A 100%)" aria-hidden="true">
              <span class="font-display text-6xl font-bold uppercase leading-none text-charcoal/80">{{ initials(p.name) }}</span>
              <span class="absolute right-3 top-3 rounded-full bg-charcoal/90 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-cream">
                {{ categoryLabel(p.category) }}
              </span>
            </div>
            <h3 class="text-xl font-bold leading-tight">{{ p.name }}</h3>
            @if (p.description) {
              <p class="mt-1 line-clamp-2 text-sm cd-muted">{{ p.description }}</p>
            }
            <div class="mt-4 flex items-center justify-between gap-2 pt-1">
              <span class="text-sm cd-muted">
                From <strong class="text-base text-ink">Rs. {{ startingPrice(p) | number }}</strong>
              </span>
              <span class="text-sm font-semibold text-link group-hover:underline">Customise</span>
            </div>
          </a>
        }
      </div>
    } @else {
      <app-empty-state eyebrow="Nothing on the pass" [title]="emptyTitle()" [message]="emptyMessage()" />
    }
  `,
})
export class ProductGrid {
  private readonly catalogue = inject(CatalogApi);
  readonly products = input.required<Product[]>();
  readonly emptyTitle = input('No dishes found');
  readonly emptyMessage = input('Try a different search or category.');

  protected initials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '?';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  protected categoryLabel(slug: string): string {
    return this.catalogue.categoryName(slug);
  }

  protected startingPrice(product: Product): number {
    return product.variants.length ? Math.min(...product.variants.map(variant => variant.price)) : 0;
  }
}
