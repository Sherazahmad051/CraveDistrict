import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
import { Badge } from '../../../shared/ui/badges/badge';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { Field } from '../../../shared/ui/inputs/field';
import { InputDirective } from '../../../shared/ui/inputs/input.directive';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { EmptyState } from '../../../shared/ui/states/empty-state';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { AdminPage } from '../admin-page';
import { AdminStatus } from '../admin-status';
import { CategoryCreateForm } from '../categories/category-create-form';

interface Product {
  id: number;
  name: string;
  sku: string;
  description: string;
  category: string;
  isActive: boolean;
  isFeatured: boolean;
  price: number | null;
  largePrice: number | null;
}

interface CategoryOption {
  slug: string;
  name: string;
}

/**
 * Menu products: add or edit a product (name, SKU, description, category, regular/large price,
 * Active and Featured flags), quick-add a category, and browse the full list including hidden
 * items. Saving reloads both lists so the row always reflects what the server stored.
 */
@Component({
  selector: 'app-admin-products',
  imports: [
    AdminStatus, Badge, ButtonDirective, CategoryCreateForm, DecimalPipe, EmptyState, ErrorState,
    Field, InputDirective, PageHeader,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl space-y-5 p-4 md:py-6">
      <app-page-header title="Products" subtitle="Menu items, prices and what guests see on the website and POS." />
      <app-admin-status [message]="message()" [failed]="failed()" />

      <section class="cd-card p-4" aria-labelledby="product-form-heading">
        <h2 id="product-form-heading" class="text-xl font-bold">
          {{ editing() ? 'Edit ' + editing()!.name : 'Add product' }}
        </h2>
        @for (v of [formVersion()]; track v) {
          @let p = editing();
          <form class="mt-3 grid gap-3 sm:grid-cols-2"
                (submit)="$event.preventDefault(); save(name.value, sku.value, description.value, category.value, +price.value, large.value, active.checked, featured.checked)">
            <app-field label="Name" for="product-name">
              <input #name id="product-name" appInput maxlength="120" autocomplete="off" required [value]="p?.name ?? ''" />
            </app-field>
            <app-field label="SKU" for="product-sku" hint="Your own stock code for this dish.">
              <input #sku id="product-sku" appInput maxlength="40" autocomplete="off" required [value]="p?.sku ?? ''" />
            </app-field>
            <div class="sm:col-span-2">
              <app-field label="Description" for="product-description" [optional]="true">
                <input #description id="product-description" appInput maxlength="1000" autocomplete="off"
                       [value]="p?.description ?? ''" />
              </app-field>
            </div>
            <app-field label="Category" for="product-category">
              <select #category id="product-category" appInput>
                @for (c of categories.hasValue() ? categories.value() : []; track c.slug) {
                  <option [value]="c.slug" [selected]="c.slug === p?.category">{{ c.name }}</option>
                }
              </select>
            </app-field>
            <div class="grid grid-cols-2 gap-3">
              <app-field label="Regular price (Rs.)" for="product-price">
                <input #price id="product-price" appInput type="number" inputmode="decimal" min="1" step="1" required
                       [value]="p?.price ?? ''" />
              </app-field>
              <app-field label="Large price (Rs.)" for="product-large" [optional]="true">
                <input #large id="product-large" appInput type="number" inputmode="decimal" min="1" step="1"
                       [value]="p?.largePrice ?? ''" />
              </app-field>
            </div>
            <div class="flex flex-wrap items-center gap-x-6 gap-y-2 sm:col-span-2">
              <label class="flex min-h-11 items-center gap-2 text-sm font-medium">
                <input #active type="checkbox" class="h-4 w-4" [checked]="p?.isActive ?? true" /> Active (shown on the menu)
              </label>
              <label class="flex min-h-11 items-center gap-2 text-sm font-medium">
                <input #featured type="checkbox" class="h-4 w-4" [checked]="p?.isFeatured ?? false" /> Featured on Home
              </label>
            </div>
            <div class="flex flex-wrap gap-2 sm:col-span-2">
              <button type="submit" appButton variant="primary" [disabled]="busy()">
                {{ busy() ? 'Saving...' : p ? 'Update product' : 'Add product' }}
              </button>
              @if (p) {
                <button type="button" appButton variant="secondary" [disabled]="busy()" (click)="cancelEdit()">Cancel</button>
              }
            </div>
          </form>
        }
        @if (categories.error()) {
          <p class="mt-3 text-sm font-medium text-danger-ink" role="alert">
            Categories could not be loaded. A new product needs a category, so refresh before saving one.
          </p>
        } @else if (categories.hasValue() && !categories.value()!.length) {
          <p class="mt-3 text-sm cd-muted">No categories exist yet. Quick-add one below before saving a product.</p>
        }
      </section>

      <section class="cd-card p-4" aria-labelledby="quick-category-heading">
        <h2 id="quick-category-heading" class="text-xl font-bold">Quick add category</h2>
        @for (v of [formVersion()]; track v) {
          <div class="mt-3">
            <app-category-create-form [busy]="busy()" (create)="addCategory($event)" />
          </div>
        }
      </section>

      <section class="cd-card p-4" aria-labelledby="products-list-heading">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 id="products-list-heading" class="text-xl font-bold">Menu products</h2>
          <button type="button" appButton variant="secondary" size="sm" [disabled]="products.isLoading()"
                  (click)="products.reload()">
            {{ products.isLoading() ? 'Refreshing...' : 'Refresh' }}
          </button>
        </div>

        @if (products.isLoading() && !products.hasValue()) {
          <div class="mt-3 space-y-2" aria-hidden="true">
            @for (n of [1, 2, 3, 4]; track n) {
              <div class="cd-skeleton h-10"></div>
            }
          </div>
          <p class="cd-sr-only" role="status">Loading products...</p>
        } @else if (products.error() && !products.hasValue()) {
          <div class="mt-3">
            <app-error-state title="Could not load. Sign in as a manager."
                             message="Check your connection and try again." (retry)="products.reload()" />
          </div>
        } @else if (products.hasValue()) {
          @if (products.error()) {
            <div class="mt-3">
              <app-error-state title="The list could not be refreshed" message="Showing the last loaded products."
                               (retry)="products.reload()" />
            </div>
          }
          @if (products.value()!.length) {
            <div class="cd-table-wrap mt-3">
              <table class="cd-table">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Category</th>
                    <th scope="col">Price</th>
                    <th scope="col">Visibility</th>
                    <th scope="col"><span class="cd-sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  @for (item of products.value(); track item.id) {
                    <tr>
                      <td>
                        <p class="font-semibold">{{ item.name }}</p>
                        <p class="text-xs cd-muted">{{ item.sku }}</p>
                      </td>
                      <td>{{ categoryName(item.category) }}</td>
                      <td class="whitespace-nowrap tabular-nums">
                        @if (item.price !== null) {
                          Rs. {{ item.price | number }}
                          @if (item.largePrice !== null) {
                            <span class="block text-xs cd-muted">Large Rs. {{ item.largePrice | number }}</span>
                          }
                        } @else {
                          <span class="cd-muted">No regular price</span>
                        }
                      </td>
                      <td>
                        <div class="flex flex-wrap gap-1.5">
                          <app-badge [tone]="item.isActive ? 'success' : 'neutral'">{{ item.isActive ? 'Active' : 'Hidden' }}</app-badge>
                          @if (item.isFeatured) { <app-badge tone="brand">Featured</app-badge> }
                        </div>
                      </td>
                      <td class="text-right">
                        <button type="button" appButton variant="secondary" size="sm" [disabled]="busy()"
                                [attr.aria-label]="'Edit ' + item.name" (click)="edit(item)">Edit</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <div class="mt-3">
              <app-empty-state eyebrow="Menu" title="No products yet" message="Add the first dish with the form above." />
            </div>
          }
        }
      </section>
    </div>
  `,
})
export class AdminProducts extends AdminPage {
  protected readonly products = httpResource<Product[]>(() => apiUrl('/api/v1/admin/products'));
  protected readonly categories = httpResource<CategoryOption[]>(() => apiUrl('/api/v1/categories'));
  protected readonly editing = signal<Product | null>(null);

  protected categoryName(slug: string): string {
    return this.categories.value()?.find(c => c.slug === slug)?.name ?? slug;
  }

  protected edit(item: Product): void {
    this.editing.set(item);
    this.message.set('');
    this.failed.set(false);
    this.resetForms();
  }

  protected cancelEdit(): void {
    this.editing.set(null);
    this.resetForms();
  }

  protected save(
    name: string,
    sku: string,
    description: string,
    category: string,
    price: number,
    large: string,
    isActive: boolean,
    isFeatured: boolean,
  ): void {
    const body = { name, sku, description, category, price, largePrice: large ? +large : null, isActive, isFeatured };
    const id = this.editing()?.id;
    this.send(
      id
        ? this.http.put(apiUrl(`/api/v1/admin/products/${id}`), body)
        : this.http.post(apiUrl('/api/v1/admin/products'), body),
      () => {
        this.editing.set(null);
        this.products.reload();
      },
    );
  }

  protected addCategory(name: string): void {
    this.send(
      this.http.post(apiUrl('/api/v1/admin/categories'), { name }),
      () => this.categories.reload(),
    );
  }
}
