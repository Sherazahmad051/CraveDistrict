import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogApi } from '../catalog-api';

@Component({
  selector: 'app-category-nav',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="flex gap-2 overflow-x-auto" aria-label="Categories">
      @if (showAll()) {
        <a routerLink="/menu" class="whitespace-nowrap rounded-full border px-4 py-2" [class.bg-mustard]="!activeSlug()">All</a>
      }
      @for (c of catalogue.categories; track c.slug) {
        <a [routerLink]="['/menu', c.slug]" class="whitespace-nowrap rounded-full border px-4 py-2"
           [class.bg-mustard]="activeSlug() === c.slug">{{ c.name }}</a>
      }
    </nav>
  `,
})
export class CategoryNav {
  protected readonly catalogue = inject(CatalogApi);
  readonly activeSlug = input<string | undefined>(undefined);
  readonly showAll = input(true);
}
