import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { CatalogApi } from '../../catalog/catalog-api';
import type { Option, Product } from '../../catalog/catalog.models';
import { PosStore } from '../pos.store';

@Component({
  selector: 'app-pos-terminal',
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <input type="search" aria-label="Search products" placeholder="Search products" class="mb-3 w-full rounded border bg-white p-3"
             (input)="query.set($any($event.target).value)">
      @for (p of products(); track p.id) {
        <div class="mb-2 rounded-xl bg-white p-3">
          <p class="font-semibold">{{ p.name }}</p>
          @for (a of p.addons; track a.id) {
            <label class="mr-3 inline-block py-2"><input type="checkbox" [checked]="chosen().has(a.id)" (change)="toggle(a.id)"> {{ a.name }}</label>
          }
          <div class="flex flex-wrap gap-2">
            @for (v of p.variants; track v.id) {
              <button type="button" class="rounded bg-mustard px-4 py-3 disabled:opacity-40" [disabled]="store.locked()" (click)="add(p, v)">
                {{ v.name }} Rs. {{ v.price | number }}</button>
            }
          </div>
        </div>
      } @empty { <p>No products.</p> }
    </section>
  `,
})
export class PosTerminal {
  private readonly catalogue = inject(CatalogApi);
  protected readonly store = inject(PosStore);
  protected readonly query = signal('');
  protected readonly chosen = signal(new Set<string>());
  protected readonly products = computed(() =>
    this.catalogue.products.filter(product => product.name.toLowerCase().includes(this.query().toLowerCase())));

  protected toggle(id: string): void {
    this.chosen.update(set => {
      const next = new Set(set);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected add(product: Product, variant: Option): void {
    const addons = product.addons.filter(addon => this.chosen().has(addon.id));
    this.store.add(product, variant, addons);
    this.chosen.set(new Set());
  }
}
