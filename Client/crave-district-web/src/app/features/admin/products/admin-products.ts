import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
import { ADMIN_FORM_STYLES, AdminPage } from '../admin-page';
import { CategoryCreateForm } from '../categories/category-create-form';

interface Product {
  id: number;
  name: string;
  sku: string;
  description: string;
  category: string;
  isActive: boolean;
  isFeatured: boolean;
  price: number;
  largePrice: number | null;
}

@Component({
  selector: 'app-admin-products',
  imports: [CategoryCreateForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ADMIN_FORM_STYLES,
  template: `
    <div class="space-y-3 p-4">
      <p role="status">{{ message() }}</p>
      <app-category-create-form (create)="addCategory($event)" />
      @let p = editing();
      <form class="flex flex-wrap gap-2" (submit)="$event.preventDefault(); save(name.value, sku.value, description.value, category.value, +price.value, large.value, active.checked, featured.checked)">
        <input #name placeholder="Name" [value]="p?.name ?? ''" required>
        <input #sku placeholder="SKU" [value]="p?.sku ?? ''" required>
        <input #description placeholder="Description" [value]="p?.description ?? ''">
        <select #category aria-label="Category">
          @for (c of categories.hasValue() ? categories.value() : []; track c.slug) { <option [value]="c.slug" [selected]="c.slug === p?.category">{{ c.name }}</option> }
        </select>
        <input #price type="number" min="1" placeholder="Regular price" [value]="p?.price ?? ''" required>
        <input #large type="number" min="1" placeholder="Large price" [value]="p?.largePrice ?? ''">
        <label><input #active type="checkbox" [checked]="p?.isActive ?? true"> Active</label>
        <label><input #featured type="checkbox" [checked]="p?.isFeatured ?? false"> Featured</label>
        <button>{{ p ? 'Update' : 'Add product' }}</button>
        @if (p) { <button type="button" (click)="editing.set(null)">Cancel</button> }
      </form>
      @if (products.error()) { <p>Could not load. Sign in as a manager.</p> }
      @for (item of products.hasValue() ? products.value() : []; track item.id) {
        <div class="flex gap-2 border-b py-2">
          <span class="flex-1">{{ item.name }} | Rs. {{ item.price }} | {{ item.isActive ? 'Active' : 'Hidden' }}</span>
          <button (click)="editing.set(item)">Edit</button>
        </div>
      }
    </div>
  `,
})
export class AdminProducts extends AdminPage {
  protected readonly products = httpResource<Product[]>(() => apiUrl('/api/v1/admin/products'));
  protected readonly categories = httpResource<{ slug: string; name: string }[]>(() => apiUrl('/api/v1/categories'));
  protected readonly editing = signal<Product | null>(null);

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
