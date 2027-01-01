import { ChangeDetectionStrategy, Component } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
import { LoadingState } from '../../../shared/ui/loaders/loading-state';
import { ADMIN_FORM_STYLES, AdminPage } from '../admin-page';
import { CategoryCreateForm } from './category-create-form';

interface Category {
  slug: string;
  name: string;
}

@Component({
  selector: 'app-admin-categories',
  imports: [CategoryCreateForm, LoadingState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ADMIN_FORM_STYLES,
  template: `
    <div class="space-y-3 p-4">
      <p role="status">{{ message() }}</p>
      <app-category-create-form (create)="addCategory($event)" />
      @if (categories.isLoading()) {
        <app-loading-state />
      } @else if (categories.error()) {
        <p>Could not load categories. Sign in as a manager.</p>
      } @else if (categories.hasValue()) {
        @for (c of categories.value(); track c.slug) {
          <div class="flex gap-2 border-b py-2">
            <span class="flex-1">{{ c.name }} <small class="opacity-60">({{ c.slug }})</small></span>
          </div>
        } @empty {
          <p>No categories yet.</p>
        }
      }
    </div>
  `,
})
export class AdminCategories extends AdminPage {
  protected readonly categories = httpResource<Category[]>(() => apiUrl('/api/v1/categories'));

  protected addCategory(name: string): void {
    this.send(
      this.http.post(apiUrl('/api/v1/admin/categories'), { name }),
      () => this.categories.reload(),
    );
  }
}
