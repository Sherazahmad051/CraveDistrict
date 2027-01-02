import { HttpErrorResponse } from '@angular/common/http';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import type { Observable } from 'rxjs';
import { apiUrl } from '../../../core/configuration/app-config';
import { Badge } from '../../../shared/ui/badges/badge';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { InputDirective } from '../../../shared/ui/inputs/input.directive';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { EmptyState } from '../../../shared/ui/states/empty-state';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { OrderApi } from '../../orders/order-api';
import type { OrderRow, PaymentMethod } from '../../orders/order.models';
import { orderTypeLabel, statusTone } from '../../orders/order-status';

const STATUS_FILTERS = ['All', 'Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled'] as const;

/**
 * Counter order history. The list keeps the last loaded orders visible while refreshing, filters
 * by status and order number, and allows one server action at a time so a double tap cannot post
 * the same confirm/payment twice.
 */
@Component({
  selector: 'app-pos-orders',
  imports: [DatePipe, DecimalPipe, RouterLink, Badge, ButtonDirective, InputDirective, PageHeader, EmptyState, ErrorState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl p-4 md:py-6">
      <app-page-header title="Orders" subtitle="Confirm, complete, take payment or reprint slips.">
        <button actions type="button" appButton variant="secondary" [disabled]="orders.isLoading()" (click)="orders.reload()">
          {{ orders.isLoading() ? 'Refreshing...' : 'Refresh' }}
        </button>
      </app-page-header>

      <div class="mt-5 space-y-3">
        <div>
          <label for="pos-orders-search" class="cd-sr-only">Search by order number</label>
          <input id="pos-orders-search" type="search" appInput placeholder="Search by order number" autocomplete="off"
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

      @if (message()) {
        <p class="mt-4 rounded-xl bg-danger-bg px-4 py-3 text-sm font-medium text-danger-ink" role="alert">{{ message() }}</p>
      }

      @if (orders.isLoading() && !orders.hasValue()) {
        <div class="mt-4 space-y-2" aria-hidden="true">
          @for (n of [1, 2, 3, 4]; track n) {
            <div class="cd-skeleton h-24"></div>
          }
        </div>
        <p class="cd-sr-only" role="status">Loading orders...</p>
      } @else if (orders.error() && !orders.hasValue()) {
        <div class="mt-4">
          <app-error-state title="Could not load orders"
                           message="Check your connection and try again. If you were signed out, sign in again."
                           (retry)="orders.reload()" />
        </div>
      } @else if (orders.hasValue()) {
        @if (orders.error()) {
          <div class="mt-4">
            <app-error-state title="The list could not be refreshed" message="Showing the last loaded orders."
                             (retry)="orders.reload()" />
          </div>
        }

        @if (!orders.value()?.length) {
          <div class="mt-4">
            <app-empty-state eyebrow="Orders" title="No orders yet"
                             message="New website and counter orders will appear here." />
          </div>
        } @else if (!filtered().length) {
          <div class="mt-4">
            <app-empty-state eyebrow="Filter" title="No orders match" message="Try a different status or order number.">
              <button type="button" appButton variant="secondary" (click)="clearFilters()">Clear filters</button>
            </app-empty-state>
          </div>
        } @else {
          <p class="mt-4 text-sm cd-muted" role="status" aria-live="polite">
            Showing {{ filtered().length }} of {{ orders.value()?.length }} orders@if (orders.isLoading()) { · refreshing... }
          </p>
          <ul class="mt-2 space-y-2">
            @for (o of filtered(); track o.number) {
              <li class="cd-card p-4">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="font-semibold tabular-nums">{{ o.number }}</span>
                      <app-badge [tone]="statusTone(o.status)">{{ o.status }}</app-badge>
                      <app-badge [tone]="o.paid ? 'success' : 'warning'">{{ o.paid ? 'Paid' : 'Unpaid' }}</app-badge>
                    </div>
                    <p class="mt-1 text-sm cd-muted">
                      {{ orderTypeLabel(o.type) }}@if (o.createdAt) { · {{ o.createdAt | date: 'MMM d, h:mm a' }} }
                    </p>
                    @if (o.discountAmount) {
                      <p class="mt-0.5 text-sm cd-muted">
                        {{ o.discountCode }} − Rs. {{ o.discountAmount | number }}@if (o.subtotal !== undefined) { · Subtotal Rs. {{ o.subtotal | number }} }
                      </p>
                    }
                  </div>
                  <span class="text-lg font-bold tabular-nums">Rs. {{ o.total | number }}</span>
                </div>

                <div class="mt-3 flex flex-wrap gap-2">
                  @if (o.status === 'Pending') {
                    <button type="button" appButton variant="brand" size="sm" [disabled]="busyNumber() !== null"
                            (click)="move(o, 'Confirmed')">{{ isBusy(o, 'move') ? 'Saving...' : 'Confirm' }}</button>
                  }
                  @if (o.status === 'Ready') {
                    <button type="button" appButton variant="brand" size="sm" [disabled]="busyNumber() !== null"
                            (click)="move(o, 'Completed')">{{ isBusy(o, 'move') ? 'Saving...' : 'Complete' }}</button>
                  }
                  @if (!o.paid && o.status !== 'Cancelled') {
                    <button type="button" appButton variant="primary" size="sm" [disabled]="busyNumber() !== null"
                            (click)="pay(o, 'Cash')">{{ isBusy(o, 'pay') ? 'Saving...' : 'Exact cash' }}</button>
                    <button type="button" appButton variant="secondary" size="sm" [disabled]="busyNumber() !== null"
                            (click)="pay(o, 'Card')">{{ isBusy(o, 'pay') ? 'Saving...' : 'Card received' }}</button>
                  }
                  <a appButton variant="secondary" size="sm" [routerLink]="['/print', 'kot', o.number]">Kitchen ticket</a>
                  @if (o.paid) {
                    <a appButton variant="secondary" size="sm" [routerLink]="['/print', 'receipt', o.number]">Receipt</a>
                  }
                </div>
              </li>
            }
          </ul>
        }
      }
    </div>
  `,
})
export class PosOrders {
  private readonly api = inject(OrderApi);
  protected readonly orders = httpResource<OrderRow[]>(() => apiUrl('/api/v1/orders'));
  protected readonly query = signal('');
  protected readonly statusFilter = signal<string>('All');
  protected readonly message = signal('');
  /** The one server action in flight, so only its buttons show the busy label and all others lock. */
  private readonly busy = signal<{ number: string; action: 'move' | 'pay' } | null>(null);
  protected readonly busyNumber = computed(() => this.busy()?.number ?? null);
  protected readonly statuses = STATUS_FILTERS;
  protected readonly statusTone = statusTone;
  protected readonly orderTypeLabel = orderTypeLabel;
  protected readonly filtered = computed(() => {
    const needle = this.query().trim().toLowerCase();
    const status = this.statusFilter();
    return (this.orders.value() ?? []).filter(order =>
      (status === 'All' || order.status === status)
      && (!needle || order.number.toLowerCase().includes(needle)));
  });

  protected isBusy(order: OrderRow, action: 'move' | 'pay'): boolean {
    const current = this.busy();
    return current?.number === order.number && current.action === action;
  }

  protected clearFilters(): void {
    this.query.set('');
    this.statusFilter.set('All');
  }

  protected move(order: OrderRow, next: string): void {
    this.send(order.number, 'move', this.api.updateStatus(order.number, next));
  }

  protected pay(order: OrderRow, method: PaymentMethod): void {
    this.send(order.number, 'pay', this.api.takePayment(order.number, method, order.total));
  }

  private send(orderNumber: string, action: 'move' | 'pay', request: Observable<unknown>): void {
    if (this.busy() !== null) return;
    this.busy.set({ number: orderNumber, action });
    this.message.set('');
    request.subscribe({
      next: () => {
        this.busy.set(null);
        this.orders.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.busy.set(null);
        this.message.set(
          error.status === 401
            ? 'Session expired. Sign in again.'
            : error.error?.detail ?? error.error?.title ?? 'Action failed. Try again.',
        );
      },
    });
  }
}
