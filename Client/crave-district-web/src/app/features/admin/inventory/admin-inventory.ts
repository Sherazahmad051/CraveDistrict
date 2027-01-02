import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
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

interface Movement {
  at: string;
  type: string;
  change: number;
  reason: string;
}

interface InventoryItem {
  id: number;
  name: string;
  unit: string;
  quantity: number;
  low: boolean;
  history: Movement[];
}

/**
 * Stock items with a low-stock warning, one movement form per item (stock in, stock out or set
 * counted quantity) and the five most recent movements. Successful saves reload the list.
 */
@Component({
  selector: 'app-admin-inventory',
  imports: [
    AdminStatus, Badge, ButtonDirective, DatePipe, DecimalPipe, EmptyState, ErrorState, Field,
    InputDirective, PageHeader,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl space-y-5 p-4 md:py-6">
      <app-page-header title="Inventory" subtitle="Stock levels, movements and low-stock warnings." />
      <app-admin-status [message]="message()" [failed]="failed()" />

      <section class="cd-card p-4" aria-labelledby="stock-add-heading">
        <h2 id="stock-add-heading" class="text-xl font-bold">Add stock item</h2>
        @for (v of [formVersion()]; track v) {
          <form class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_10rem_10rem_auto] lg:items-end"
                (submit)="$event.preventDefault(); add(name.value, unit.value, level.value)">
            <app-field label="Item name" for="stock-name">
              <input #name id="stock-name" appInput maxlength="80" autocomplete="off" required />
            </app-field>
            <app-field label="Unit" for="stock-unit" hint="For example kg or pcs.">
              <input #unit id="stock-unit" appInput maxlength="10" autocomplete="off" required />
            </app-field>
            <app-field label="Low-stock level" for="stock-level">
              <input #level id="stock-level" appInput type="number" inputmode="decimal" min="0" step="1" value="0" />
            </app-field>
            <button type="submit" appButton variant="primary" [disabled]="busy()">
              {{ busy() ? 'Adding...' : 'Add item' }}
            </button>
          </form>
        }
      </section>

      <section class="space-y-3" aria-labelledby="stock-list-heading">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 id="stock-list-heading" class="text-2xl font-bold">Stock on hand</h2>
          <button type="button" appButton variant="secondary" size="sm" [disabled]="items.isLoading()"
                  (click)="items.reload()">
            {{ items.isLoading() ? 'Refreshing...' : 'Refresh' }}
          </button>
        </div>

        @if (items.isLoading() && !items.hasValue()) {
          <div class="space-y-2" aria-hidden="true">
            @for (n of [1, 2, 3]; track n) {
              <div class="cd-skeleton h-36"></div>
            }
          </div>
          <p class="cd-sr-only" role="status">Loading stock items...</p>
        } @else if (items.error() && !items.hasValue()) {
          <app-error-state title="Could not load stock" message="Sign in as a manager and try again."
                           (retry)="items.reload()" />
        } @else if (items.hasValue()) {
          @if (items.error()) {
            <app-error-state title="The list could not be refreshed" message="Showing the last loaded stock levels."
                             (retry)="items.reload()" />
          }
          @if (!items.value()!.length) {
            <app-empty-state eyebrow="Inventory" title="No stock items yet"
                             message="Add the ingredients or supplies you want to track above." />
          } @else {
            @for (i of items.value(); track i.id) {
              <article class="cd-card p-4">
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 class="text-xl font-bold">{{ i.name }}</h3>
                    <p class="mt-0.5 text-2xl font-bold tabular-nums">
                      {{ i.quantity | number }} <span class="text-base font-medium cd-muted">{{ i.unit }}</span>
                    </p>
                  </div>
                  @if (i.low) { <app-badge tone="danger">Low stock</app-badge> }
                </div>

                @for (v of [formVersion()]; track v) {
                  <form class="mt-4 grid gap-2 sm:grid-cols-[9rem_7rem_minmax(0,1fr)_auto] sm:items-end"
                        (submit)="$event.preventDefault(); move(i, type.value, amount.value, reason.value)">
                    <app-field label="Movement" [for]="'move-type-' + i.id">
                      <select #type [id]="'move-type-' + i.id" appInput>
                        <option value="In">Stock in</option>
                        <option value="Out">Stock out</option>
                        <option value="Adjustment">Set counted quantity</option>
                      </select>
                    </app-field>
                    <app-field label="Quantity" [for]="'move-amount-' + i.id">
                      <input #amount [id]="'move-amount-' + i.id" appInput type="number" inputmode="decimal"
                             min="0" step="0.001" placeholder="0" />
                    </app-field>
                    <app-field label="Reason" [for]="'move-reason-' + i.id">
                      <input #reason [id]="'move-reason-' + i.id" appInput maxlength="200"
                             placeholder="For example delivery or waste" />
                    </app-field>
                    <button type="submit" appButton variant="secondary" [disabled]="busy()">Save movement</button>
                  </form>
                }

                <div class="mt-4 border-t border-line pt-3">
                  <h4 class="cd-section-label cd-muted">Recent movements</h4>
                  @if (i.history.length) {
                    <ul class="mt-2 space-y-1 text-sm">
                      @for (h of i.history; track $index) {
                        <li class="flex flex-wrap gap-x-2">
                          <span class="font-semibold tabular-nums">{{ h.change > 0 ? '+' : '' }}{{ h.change }}</span>
                          <span>{{ movementLabel(h.type) }}@if (h.reason) { · {{ h.reason }} }</span>
                          <span class="cd-muted">{{ h.at | date: 'MMM d, h:mm a' }}</span>
                        </li>
                      }
                    </ul>
                  } @else {
                    <p class="mt-1 text-sm cd-muted">No movements recorded yet.</p>
                  }
                </div>
              </article>
            }
          }
        }
      </section>
    </div>
  `,
})
export class AdminInventory extends AdminPage {
  protected readonly items = httpResource<InventoryItem[]>(() => apiUrl('/api/v1/admin/inventory'));

  protected movementLabel(type: string): string {
    switch (type) {
      case 'In': return 'Stock in';
      case 'Out': return 'Stock out';
      case 'Adjustment': return 'Counted';
      default: return type;
    }
  }

  protected add(name: string, unit: string, reorderLevel: string): void {
    const level = reorderLevel.trim() === '' ? 0 : Number(reorderLevel);
    this.send(
      this.http.post(apiUrl('/api/v1/admin/inventory'), {
        name: name.trim(),
        unit: unit.trim(),
        reorderLevel: Number.isFinite(level) ? level : 0,
      }),
      () => this.items.reload(),
    );
  }

  protected move(item: InventoryItem, type: string, amount: string, reason: string): void {
    if (this.busy()) return;
    if (amount.trim() === '' || !Number.isFinite(Number(amount))) {
      this.warn('Enter a quantity.');
      return;
    }
    if (!reason.trim()) {
      this.warn('Enter a reason for the movement.');
      return;
    }
    this.send(
      this.http.post(apiUrl(`/api/v1/admin/inventory/${item.id}/stock`), {
        type,
        amount: Number(amount),
        reason: reason.trim(),
      }),
      () => this.items.reload(),
    );
  }
}
