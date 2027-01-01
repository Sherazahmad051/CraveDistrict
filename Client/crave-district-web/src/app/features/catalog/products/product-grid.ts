import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import type { Product } from '../catalog.models';

@Component({
  selector: 'app-product-grid',
  imports: [RouterLink, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      @for (p of products(); track p.id) {
        <a [routerLink]="['/product', p.slug]" class="rounded-2xl bg-white p-4 shadow transition hover:-translate-y-1 motion-reduce:transform-none">
          <div class="mb-3 h-32 rounded-xl bg-linear-to-br from-mustard to-ember" aria-hidden="true"></div>
          <h3 class="text-lg font-semibold">{{ p.name }}</h3>
          <p class="text-sm opacity-70">{{ p.description }}</p>
          <p class="mt-2 font-semibold text-ember">From Rs. {{ p.variants[0].price | number }}</p>
        </a>
      } @empty {
        <p class="opacity-70">No items found.</p>
      }
    </div>
  `,
})
export class ProductGrid {
  readonly products = input.required<Product[]>();
}
