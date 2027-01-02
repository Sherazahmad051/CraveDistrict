import { ChangeDetectionStrategy, Component, DestroyRef, inject, input } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { APP_CONFIG, apiUrl } from '../../../core/configuration/app-config';
import { Badge } from '../../../shared/ui/badges/badge';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { LoadingState } from '../../../shared/ui/loaders/loading-state';
import { EmptyState } from '../../../shared/ui/states/empty-state';
import { ErrorState } from '../../../shared/ui/states/error-state';
import type { TrackedOrder } from '../../orders/order.models';
import { TRACKING_STEPS, isActiveStatus, orderTypeLabel, statusTone, trackingStepIndex } from '../../orders/order-status';

/**
 * Public order tracking opened from the confirmation link (`/track/:orderNumber?token=...`).
 * Shows a live status timeline, the ordered items and the server totals; refreshes itself while
 * the order is still in progress.
 */
@Component({
  selector: 'app-order-tracking',
  imports: [DecimalPipe, DatePipe, RouterLink, Badge, ButtonDirective, LoadingState, EmptyState, ErrorState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-2xl px-4 py-8 md:py-10">
      @if (!orderNumber() || !token()) {
        <app-empty-state eyebrow="Order tracking" title="This tracking link is incomplete"
                        message="Open the full link from your order confirmation. It includes a private token that lets us show your order.">
          <a routerLink="/menu" appButton variant="primary">Browse the menu</a>
        </app-empty-state>
      } @else {
        <p class="cd-section-label cd-muted">Order tracking</p>
        <h1 class="mt-2 text-4xl font-bold">Order {{ orderNumber() }}</h1>

        @if (order.isLoading() && !order.hasValue()) {
          <div class="mt-6"><app-loading-state label="Loading your order..." [rows]="5" /></div>
        } @else if (order.error() && !order.hasValue()) {
          @if (errorStatus() === 404) {
            <div class="mt-6">
              <app-error-state title="We couldn't find that order" [showRetry]="false"
                               message="Check that you opened the full link from your confirmation. Order details are only shown with the correct link." />
              <div class="mt-4">
                <a routerLink="/menu" appButton variant="secondary">Browse the menu</a>
              </div>
            </div>
          } @else {
            <div class="mt-6">
              <app-error-state title="Your order could not be loaded" message="Check your connection and try again."
                               (retry)="order.reload()" />
            </div>
          }
        } @else if (order.value(); as o) {
          <section class="cd-card mt-5 p-5" aria-labelledby="tracking-progress-heading">
            <h2 id="tracking-progress-heading" class="cd-sr-only">Order progress</h2>
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-2">
                <app-badge [tone]="statusTone(o.status)">{{ o.status }}</app-badge>
                <span class="text-sm cd-muted">{{ orderTypeLabel(o.type) }} · {{ o.createdAt | date: 'MMM d, h:mm a' }}</span>
              </div>
              <button type="button" appButton variant="secondary" size="sm" [disabled]="order.isLoading()"
                      (click)="order.reload()">{{ order.isLoading() ? 'Refreshing...' : 'Refresh' }}</button>
            </div>

            @if (isActiveStatus(o.status)) {
              <p class="mt-3 text-xs cd-muted" role="status">Updates automatically while your order is in progress.</p>
            }

            @if (o.status === 'Cancelled') {
              <div class="mt-4 rounded-xl bg-danger-bg px-4 py-3 text-sm font-medium text-danger-ink" role="alert">
                This order was cancelled@if (cancelledAt(); as at) { at {{ at | date: 'h:mm a' }}}. If you have questions, please talk to our team.
              </div>
            } @else {
              <ol class="mt-5">
                @for (step of steps; track step.status; let i = $index; let last = $last) {
                  <li class="flex gap-3">
                    <div class="flex flex-col items-center">
                      <span class="grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold"
                            [class]="stepState(i) === 'done' ? 'bg-success-bg text-success-ink' : stepState(i) === 'current' ? 'bg-ember text-white' : 'bg-surface-2 text-ink-muted'"
                            aria-hidden="true">
                        @if (stepState(i) === 'done') { ✓ } @else { {{ i + 1 }} }
                      </span>
                      @if (!last) {
                        <span class="my-1 w-0.5 flex-1" [class]="stepState(i + 1) !== 'upcoming' ? 'bg-ember' : 'bg-line'" aria-hidden="true"></span>
                      }
                    </div>
                    <div class="pb-5">
                      <p class="font-semibold">
                        @if (stepState(i) === 'done') { <span class="cd-sr-only">Completed: </span> }
                        @else if (stepState(i) === 'current') { <span class="cd-sr-only">Current step: </span> }
                        {{ step.label }}
                        @if (historyAt(step.status); as at) {
                          <span class="ml-1 text-xs font-normal cd-muted">{{ at | date: 'h:mm a' }}</span>
                        }
                      </p>
                      <p class="text-sm cd-muted">{{ step.description }}</p>
                    </div>
                  </li>
                }
              </ol>
            }
          </section>

          <section class="cd-card mt-4 p-5" aria-labelledby="tracking-items-heading">
            <h2 id="tracking-items-heading" class="text-2xl font-bold">Your order</h2>
            <ul class="mt-3 divide-y divide-line">
              @for (item of o.items; track $index) {
                <li class="flex items-start justify-between gap-3 py-2.5">
                  <div>
                    <p class="font-semibold">
                      {{ item.quantity }}× {{ item.name }} <span class="font-normal cd-muted">({{ item.variant }})</span>
                    </p>
                    @if (item.addons) { <p class="text-sm cd-muted">{{ item.addons }}</p> }
                  </div>
                  <span class="shrink-0 text-sm font-semibold tabular-nums">Rs. {{ item.lineTotal | number }}</span>
                </li>
              }
            </ul>
          </section>

          <section class="cd-card mt-4 p-5" aria-labelledby="tracking-totals-heading">
            <h2 id="tracking-totals-heading" class="text-2xl font-bold">Totals</h2>
            <dl class="mt-3 space-y-1.5 text-sm">
              <div class="flex justify-between gap-3"><dt>Subtotal</dt><dd class="tabular-nums">Rs. {{ o.subtotal | number }}</dd></div>
              @if (o.discountAmount > 0) {
                <div class="flex justify-between gap-3 font-medium text-success-ink">
                  <dt>Discount ({{ o.discountCode }})</dt>
                  <dd class="tabular-nums">− Rs. {{ o.discountAmount | number }}</dd>
                </div>
              }
              <div class="flex justify-between gap-3"><dt>Tax</dt><dd class="tabular-nums">Rs. {{ o.tax | number }}</dd></div>
              @if (o.deliveryFee > 0) {
                <div class="flex justify-between gap-3"><dt>Delivery fee</dt><dd class="tabular-nums">Rs. {{ o.deliveryFee | number }}</dd></div>
              }
              <div class="flex justify-between gap-3 border-t border-line pt-2 text-base font-bold">
                <dt>Total</dt><dd class="tabular-nums">Rs. {{ o.total | number }}</dd>
              </div>
            </dl>
            <p class="mt-3 text-xs cd-muted">Keep this page bookmarked to check your status. Your link is private — please don't share it.</p>
          </section>
        }
      }
    </div>
  `,
})
export class Track {
  readonly orderNumber = input('');
  readonly token = input('');
  protected readonly steps = TRACKING_STEPS;
  protected readonly statusTone = statusTone;
  protected readonly orderTypeLabel = orderTypeLabel;
  protected readonly isActiveStatus = isActiveStatus;

  protected readonly order = httpResource<TrackedOrder>(() => {
    if (!this.orderNumber() || !this.token()) return undefined;
    return apiUrl(`/api/v1/tracking/${encodeURIComponent(this.orderNumber())}?token=${encodeURIComponent(this.token())}`);
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    const timer = setInterval(() => {
      const value = this.order.value();
      if (value && isActiveStatus(value.status) && !this.order.isLoading()) this.order.reload();
    }, APP_CONFIG.trackingRefreshMs);
    destroyRef.onDestroy(() => clearInterval(timer));
  }

  protected errorStatus(): number | undefined {
    const error = this.order.error();
    return error && 'status' in error ? (error as { status?: number }).status : undefined;
  }

  protected stepState(index: number): 'done' | 'current' | 'upcoming' {
    const value = this.order.value();
    if (!value) return 'upcoming';
    const current = trackingStepIndex(value.status);
    if (current < 0) return 'upcoming';
    if (index < current) return 'done';
    if (index === current) return 'current';
    return 'upcoming';
  }

  /** Timestamp for a step: "Order received" uses the order time, later steps use the status history. */
  protected historyAt(status: string): string | null {
    const value = this.order.value();
    if (!value) return null;
    if (status === 'Pending') return value.createdAt;
    return value.statusHistory.find(entry => entry.status === status)?.at ?? null;
  }

  protected cancelledAt(): string | null {
    const value = this.order.value();
    return value?.statusHistory.find(entry => entry.status === 'Cancelled')?.at ?? null;
  }
}
