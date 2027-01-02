import { ChangeDetectionStrategy, Component } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { EmptyState } from '../../../shared/ui/states/empty-state';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { AdminPage } from '../admin-page';
import { AdminStatus } from '../admin-status';
import { CategoryCreateForm } from './category-create-form';

interface Category {
  slug: string;
  name: string;
}

@Component({
  selector: 'app-admin-categories',
  imports: [AdminStatus, CategoryCreateForm, EmptyState, ErrorState, PageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-4xl space-y-5 p-4 md:py-6">
      <app-page-header title="Categories" subtitle="Menu sections used on the website, Home and POS." />
      <app-admin-status [message]="message()" [failed]="failed()" />

      <section class="cd-card p-4">
        <h2 class="text-xl font-bold">Add category</h2>
        @for (v of [formVersion()]; track v) {
          <div class="mt-3">
            <app-category-create-form [busy]="busy()" (create)="addCategory($event)" />
          </div>
        }
        <p class="mt-2 text-xs cd-muted">New categories appear at the end of the menu.</p>
      </section>

      <section class="cd-card p-4" aria-labelledby="categories-list-heading">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 id="categories-list-heading" class="text-xl font-bold">All categories</h2>
          <button type="button" appButton variant="secondary" size="sm" [disabled]="categories.isLoading()"
                  (click)="categories.reload()">
            {{ categories.isLoading() ? 'Refreshing...' : 'Refresh' }}
          </button>
        </div>

        @if (categories.isLoading() && !categories.hasValue()) {
          <div class="mt-3 space-y-2" aria-hidden="true">
            @for (n of [1, 2, 3, 4]; track n) {
              <div class="cd-skeleton h-10"></div>
            }
          </div>
          <p class="cd-sr-only" role="status">Loading categories...</p>
        } @else if (categories.error() && !categories.hasValue()) {
          <div class="mt-3">
            <app-error-state title="Could not load categories" message="Sign in as a manager and try again."
                             (retry)="categories.reload()" />
          </div>
        } @else if (categories.hasValue()) {
          @if (categories.error()) {
            <div class="mt-3">
              <app-error-state title="The list could not be refreshed" message="Showing the last loaded categories."
                               (retry)="categories.reload()" />
            </div>
          }
          @if (categories.value()!.length) {
            <div class="cd-table-wrap mt-3">
              <table class="cd-table">
                <thead>
                  <tr><th scope="col">Name</th><th scope="col">Slug</th></tr>
                </thead>
                <tbody>
                  @for (c of categories.value(); track c.slug) {
                    <tr>
                      <td class="font-semibold">{{ c.name }}</td>
                      <td><code class="text-xs cd-muted">{{ c.slug }}</code></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <div class="mt-3">
              <app-empty-state eyebrow="Categories" title="No categories yet"
                               message="Add the first category above so products can be grouped on the menu." />
            </div>
          }
        }
      </section>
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
