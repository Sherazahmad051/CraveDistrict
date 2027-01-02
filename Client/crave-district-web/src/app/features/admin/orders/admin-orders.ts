import { DatePipe, DecimalPipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { apiUrl } from '../../../core/configuration/app-config';
import { Badge } from '../../../shared/ui/badges/badge';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { InputDirective } from '../../../shared/ui/inputs/input.directive';
import { ConfirmService } from '../../../shared/ui/modals/confirm.service';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { EmptyState } from '../../../shared/ui/states/empty-state';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { OrderApi } from '../../orders/order-api';
import type { OrderRow } from '../../orders/order.models';
import { orderTypeLabel, statusTone } from '../../orders/order-status';
import { AdminPage } from '../admin-page';
import { AdminStatus } from '../admin-status';

const STATUS_FILTERS = ['All', 'Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled'] as const;
/** The orders endpoint returns 20 orders per page. */
const PAGE_SIZE = 20;

/**
 * Admin order register: every order newest first, one server page at a time, with search,
 * status filters, the next valid status action per order (cancelling asks first), print links
 * and payment state. Payment itself is taken in POS.
 */
@Component({
  selector: 'app-admin-orders',
  imports: [
    AdminStatus, Badge, ButtonDirective, DatePipe, DecimalPipe, EmptyState, ErrorState,
    InputDirective, PageHeader, RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-6xl space-y-4 p-4 md:py-6">
      <app-page-header title="Orders" subtitle="Every website and counter order, newest first.">
        <button actions type="button" appButton variant="secondary" [disabled]="orders.isLoading()" (click)="orders.reload()">
          {{ orders.isLoading() ? 'Refreshing...' : 'Refresh' }}
        </button>
      </app-page-header>

      <app-admin-status [message]="message()" [failed]="failed()" />

      <div class="space-y-3">
        <div>
          <label for="admin-orders-search" class="cd-sr-only">Search by order number</label>
          <input id="admin-orders-search" type="search" appInput placeholder="Search by order number" autocomplete="off"
                 [value]="query()" (input)="query.set($any($event.target).value)" />
        </div>
        <div class="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          @for (s of statuses; track s) {
            @if (statusFilter() === s) {
              <button type="button" aria-pressed="true"
                      class="min-h-11 rounded-full border border-ember bg-ember px-4 text-sm font-semibold text-white"
                      (click)="statusFilter.set(s)">{{ s }}</button>
            } @else {
              <button type="button" aria-pressed="false"
                      class="min-h-11 rounded-full border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-2"
                      (click)="statusFilter.set(s)">{{ s }}</button>
            }
          }
        </div>
      </div>

      @if (orders.isLoading() && !orders.hasValue()) {
        <div class="space-y-2" aria-hidden="true">
          @for (n of [1, 2, 3, 4, 5]; track n) {
            <div class="cd-skeleton h-14"></div>
          }
        </div>
        <p class="cd-sr-only" role="status">Loading orders...</p>
      } @else if (orders.error() && !orders.hasValue()) {
        <app-error-state title="Could not load orders"
                         message="Check your connection and try again. If you were signed out, sign in again."
                         (retry)="orders.reload()" />
      } @else if (orders.hasValue()) {
        @if (orders.error()) {
          <app-error-state title="The list could not be refreshed" message="Showing the last loaded orders."
                           (retry)="orders.reload()" />
        }

        @if (!orders.value()!.length) {
          @if (page() > 1) {
            <app-empty-state [eyebrow]="'Page ' + page()" title="No orders on this page"
                             message="There are no more orders to show here.">
              <button type="button" appButton variant="secondary" (click)="go(1)">Go to first page</button>
            </app-empty-state>
          } @else {
            <app-empty-state eyebrow="Orders" title="No orders yet"
                             message="Website and counter orders will appear here as soon as they are placed." />
          }
        } @else if (!filtered().length) {
          <app-empty-state eyebrow="Filter" title="No orders match" message="Try a different status or order number.">
            <button type="button" appButton variant="secondary" (click)="clearFilters()">Clear filters</button>
          </app-empty-state>
        } @else {
          <p class="text-sm cd-muted" role="status" aria-live="polite">
            Showing {{ filtered().length }} of {{ orders.value()!.length }} orders on this page
          </p>

          <div class="cd-table-wrap">
            <table class="cd-table">
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Placed</th>
                  <th scope="col">Items</th>
                  <th scope="col">Total</th>
                  <th scope="col">Status</th>
                  <th scope="col">Payment</th>
                  <th scope="col"><span class="cd-sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                @for (o of filtered(); track o.number) {
                  <tr>
                    <td>
                      <p class="font-semibold whitespace-nowrap tabular-nums">{{ o.number }}</p>
                      <p class="text-xs cd-muted">{{ orderTypeLabel(o.type) }}</p>
                    </td>
                    <td class="whitespace-nowrap">
                      @if (o.createdAt) { {{ o.createdAt | date: 'MMM d, h:mm a' }} } @else { <span class="cd-muted">—</span> }
                    </td>
                    <td class="tabular-nums">
                      @if (itemCount(o); as count) { {{ count }} } @else { <span class="cd-muted">—</span> }
                    </td>
                    <td class="whitespace-nowrap tabular-nums">
                      <span class="font-semibold">Rs. {{ o.total | number }}</span>
                      @if (o.discountAmount) {
                        <span class="block text-xs cd-muted">{{ o.discountCode }} − Rs. {{ o.discountAmount | number }}</span>
                      }
                    </td>
                    <td><app-badge [tone]="statusTone(o.status)">{{ o.status }}</app-badge></td>
                    <td><app-badge [tone]="o.paid ? 'success' : 'warning'">{{ o.paid ? 'Paid' : 'Unpaid' }}</app-badge></td>
                    <td>
                      <div class="flex flex-wrap justify-end gap-2">
                        @if (o.status === 'Pending') {
                          <button type="button" appButton variant="brand" size="sm" [disabled]="busy()"
                                  [attr.aria-busy]="isSaving(o, 'Confirmed')" (click)="move(o, 'Confirmed')">
                            {{ isSaving(o, 'Confirmed') ? 'Saving...' : 'Confirm' }}
                          </button>
                        }
                        @if (o.status === 'Confirmed') {
                          <button type="button" appButton variant="brand" size="sm" [disabled]="busy()"
                                  [attr.aria-busy]="isSaving(o, 'Preparing')" (click)="move(o, 'Preparing')">
                            {{ isSaving(o, 'Preparing') ? 'Saving...' : 'Start preparing' }}
                          </button>
                        }
                        @if (o.status === 'Preparing') {
                          <button type="button" appButton variant="brand" size="sm" [disabled]="busy()"
                                  [attr.aria-busy]="isSaving(o, 'Ready')" (click)="move(o, 'Ready')">
                            {{ isSaving(o, 'Ready') ? 'Saving...' : 'Mark ready' }}
                          </button>
                        }
                        @if (o.status === 'Ready') {
                          <button type="button" appButton variant="brand" size="sm" [disabled]="busy()"
                                  [attr.aria-busy]="isSaving(o, 'Completed')" (click)="move(o, 'Completed')">
                            {{ isSaving(o, 'Completed') ? 'Saving...' : 'Complete' }}
                          </button>
                        }
                        @if (o.status === 'Pending' || o.status === 'Confirmed' || o.status === 'Preparing') {
                          <button type="button" appButton variant="danger" size="sm" [disabled]="busy()"
                                  [attr.aria-busy]="isSaving(o, 'Cancelled')" (click)="cancel(o)">
                            {{ isSaving(o, 'Cancelled') ? 'Saving...' : 'Cancel order' }}
                          </button>
                        }
                        <a appButton variant="secondary" size="sm" [routerLink]="['/print', 'kot', o.number]"
                           [attr.aria-label]="'Kitchen ticket for ' + o.number">Kitchen ticket</a>
                        @if (o.paid) {
                          <a appButton variant="secondary" size="sm" [routerLink]="['/print', 'receipt', o.number]"
                             [attr.aria-label]="'Receipt for ' + o.number">Receipt</a>
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3">
            <button type="button" appButton variant="secondary" size="sm" [disabled]="orders.isLoading() || page() === 1"
                    (click)="go(page() - 1)">Previous</button>
            <span class="text-sm cd-muted">Page {{ page() }}@if (hasNext()) { · more orders available }</span>
            <button type="button" appButton variant="secondary" size="sm" [disabled]="orders.isLoading() || !hasNext()"
                    (click)="go(page() + 1)">Next</button>
          </div>
        }
      }
    </div>
  `,
})
export class AdminOrders extends AdminPage {
  private readonly api = inject(OrderApi);
  private readonly confirm = inject(ConfirmService);
  protected readonly page = signal(1);
  protected readonly orders = httpResource<OrderRow[]>(() => apiUrl(`/api/v1/orders?page=${this.page()}`));
  protected readonly query = signal('');
  protected readonly statusFilter = signal<string>('All');
  protected readonly pending = signal<string | null>(null);
  protected readonly statuses = STATUS_FILTERS;
  protected readonly statusTone = statusTone;
  protected readonly orderTypeLabel = orderTypeLabel;

  protected readonly filtered = computed(() => {
    const list = this.orders.hasValue() ? this.orders.value() ?? [] : [];
    const needle = this.query().trim().toLowerCase();
    const status = this.statusFilter();
    return list.filter(order =>
      (status === 'All' || order.status === status)
      && (!needle || order.number.toLowerCase().includes(needle)));
  });

  /** The endpoint returns 20 at a time, so a full page means there may be another one. */
  protected readonly hasNext = computed(() => (this.orders.value()?.length ?? 0) === PAGE_SIZE);

  protected itemCount(order: OrderRow): number | null {
    const items = order.items;
    return items?.length ? items.reduce((sum, item) => sum + item.quantity, 0) : null;
  }

  protected isSaving(order: OrderRow, next: string): boolean {
    return this.busy() && this.pending() === `${order.number}:${next}`;
  }

  protected clearFilters(): void {
    this.query.set('');
    this.statusFilter.set('All');
  }

  protected go(next: number): void {
    if (this.orders.isLoading() || next < 1 || next === this.page()) return;
    if (next > this.page() && !this.hasNext()) return;
    this.page.set(next);
  }

  protected move(order: OrderRow, next: string): void {
    if (this.busy()) return;
    this.pending.set(`${order.number}:${next}`);
    this.send(
      this.api.updateStatus(order.number, next),
      () => this.orders.reload(),
      `${order.number} is now ${next}.`,
    );
  }

  protected async cancel(order: OrderRow): Promise<void> {
    if (this.busy()) return;
    const confirmed = await this.confirm.confirm({
      title: 'Cancel order?',
      message: `Cancel ${order.number}? This cannot be undone.`,
      confirmLabel: 'Cancel order',
      cancelLabel: 'Keep order',
      tone: 'danger',
    });
    if (!confirmed) return;
    this.move(order, 'Cancelled');
  }
}
