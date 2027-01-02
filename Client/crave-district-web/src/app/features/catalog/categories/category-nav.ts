import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogApi } from '../catalog-api';

/** Horizontal category filter chips. Chips scroll sideways on narrow screens and wrap on larger ones. */
@Component({
  selector: 'app-category-nav',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible" aria-label="Menu categories">
      @if (showAll()) {
        <a routerLink="/menu"
           class="whitespace-nowrap rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors"
           [class]="!activeSlug() ? 'border-mustard bg-mustard text-charcoal' : 'border-line-strong bg-surface text-ink hover:bg-surface-2'"
           [attr.aria-current]="!activeSlug() ? 'page' : null">All</a>
      }
      @for (c of catalogue.categories(); track c.slug) {
        <a [routerLink]="['/menu', c.slug]"
           class="whitespace-nowrap rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors"
           [class]="activeSlug() === c.slug ? 'border-mustard bg-mustard text-charcoal' : 'border-line-strong bg-surface text-ink hover:bg-surface-2'"
           [attr.aria-current]="activeSlug() === c.slug ? 'page' : null">{{ c.name }}</a>
      }
    </nav>
  `,
})
export class CategoryNav {
  protected readonly catalogue = inject(CatalogApi);
  readonly activeSlug = input<string | undefined>(undefined);
  readonly showAll = input(true);
}
