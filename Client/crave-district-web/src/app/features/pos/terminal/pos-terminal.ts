import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { InputDirective } from '../../../shared/ui/inputs/input.directive';
import { EmptyState } from '../../../shared/ui/states/empty-state';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { CatalogApi } from '../../catalog/catalog-api';
import type { Option, Product } from '../../catalog/catalog.models';
import { PosStore } from '../pos.store';

/**
 * Touch-first counter menu: large dish cards with extras as toggle chips and one big button per
 * size. Variant buttons add the dish straight to the ticket; the listing handles catalogue
 * loading, load failure, an empty menu and an empty search result.
 */
@Component({
  selector: 'app-pos-terminal',
  imports: [DecimalPipe, ButtonDirective, InputDirective, EmptyState, ErrorState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.f2)': 'focusSearch()' },
  template: `
    <section aria-label="Menu">
      <div class="relative">
        <label for="pos-search" class="cd-sr-only">Search dishes</label>
        <input #search id="pos-search" type="search" appInput class="pr-12" placeholder="Search dishes (F2)"
               autocomplete="off" [value]="query()" (input)="query.set($any($event.target).value)" />
        <kbd class="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-line px-1.5 py-0.5 text-[0.7rem] font-semibold cd-muted sm:block"
             aria-hidden="true">F2</kbd>
      </div>

      @if (loading()) {
        <div class="mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-3" aria-hidden="true">
          @for (n of [1, 2, 3, 4, 5, 6]; track n) {
            <div class="cd-skeleton h-36"></div>
          }
        </div>
        <p class="cd-sr-only" role="status">Loading dishes...</p>
      } @else if (catalogue.status() === 'error') {
        <div class="mt-4">
          <app-error-state title="The menu could not be loaded" [message]="catalogue.error()" (retry)="catalogue.retry()" />
        </div>
      } @else if (!catalogue.products().length) {
        <div class="mt-4">
          <app-empty-state eyebrow="Menu" title="No dishes on the menu yet"
                           message="Add dishes in Admin → Products and they will appear here." />
        </div>
      } @else if (!products().length) {
        <div class="mt-4">
          <app-empty-state eyebrow="Search" title="No dishes match" [message]="'Nothing on the menu matches “' + query().trim() + '”.'">
            <button type="button" appButton variant="secondary" (click)="clearSearch()">Clear search</button>
          </app-empty-state>
        </div>
      } @else {
        <ul class="mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          @for (p of products(); track p.id) {
            <li class="cd-card flex flex-col p-3">
              <p class="font-semibold leading-snug">{{ p.name }}</p>
              @if (p.addons.length) {
                <fieldset class="mt-2" [disabled]="store.locked()">
                  <legend class="text-xs font-semibold uppercase tracking-wider cd-muted">Extras</legend>
                  <div class="mt-1 flex flex-wrap gap-1.5">
                    @for (a of p.addons; track a.id) {
                      <label class="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-line-strong px-3 text-sm has-[:checked]:border-ember has-[:checked]:bg-surface-2 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
                        <input type="checkbox" class="size-4 shrink-0 accent-ember"
                               [checked]="chosen().has(a.id)" (change)="toggle(a.id)" />
                        <span>
                          {{ a.name }}
                          <span class="cd-muted tabular-nums">+Rs. {{ a.price | number }}</span>
                        </span>
                      </label>
                    }
                  </div>
                </fieldset>
              }
              <div class="mt-auto flex flex-wrap gap-2 pt-3">
                @for (v of p.variants; track v.id) {
                  <button type="button" appButton variant="brand" size="md"
                          [attr.aria-label]="'Add ' + p.name + ', ' + v.name + ', Rs. ' + v.price"
                          [disabled]="store.locked()" (click)="add(p, v)">
                    {{ v.name }} · Rs. {{ v.price | number }}
                  </button>
                }
              </div>
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class PosTerminal {
  private readonly catalogue = inject(CatalogApi);
  protected readonly store = inject(PosStore);
  private readonly search = viewChild<ElementRef<HTMLInputElement>>('search');
  protected readonly query = signal('');
  protected readonly chosen = signal(new Set<string>());
  protected readonly loading = computed(() => {
    const status = this.catalogue.status();
    return status === 'idle' || status === 'loading';
  });
  protected readonly products = computed(() => {
    const needle = this.query().trim().toLowerCase();
    const all = this.catalogue.products();
    return needle ? all.filter(product => product.name.toLowerCase().includes(needle)) : all;
  });

  protected focusSearch(): void {
    const input = this.search()?.nativeElement;
    input?.focus();
    input?.select();
  }

  protected clearSearch(): void {
    this.query.set('');
    this.focusSearch();
  }

  protected toggle(id: string): void {
    if (this.store.locked()) return;
    this.chosen.update(set => {
      const next = new Set(set);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected add(product: Product, variant: Option): void {
    if (this.store.locked()) return;
    const addons = product.addons.filter(addon => this.chosen().has(addon.id));
    this.store.add(product, variant, addons);
    this.chosen.set(new Set());
  }
}
