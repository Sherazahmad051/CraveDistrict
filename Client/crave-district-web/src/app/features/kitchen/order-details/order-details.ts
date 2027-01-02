import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { orderTypeLabel } from '../../orders/order-status';
import type { KitchenTicket } from '../kitchen.models';
import { nextKitchenStatus, PreparationStatus } from '../preparation-status/preparation-status';

/**
 * Kitchen ticket card: large order number, status, type/table, elapsed minutes and item lines
 * with quantities and bold add-ons. The card border turns ember from 15 minutes; the one-tap
 * action posts the next status and is disabled while that ticket (or another) is being saved.
 */
@Component({
  selector: 'app-kitchen-order-details',
  imports: [ButtonDirective, PreparationStatus],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="rounded-2xl border-2 bg-surface p-4 shadow-sm transition-colors"
             [class.border-ember]="ageMinutes() >= 15" [class.border-line]="ageMinutes() < 15">
      <div class="flex items-start justify-between gap-3">
        <h3 class="font-display text-3xl font-bold uppercase leading-none tabular-nums">{{ ticket().number }}</h3>
        <app-preparation-status [status]="ticket().status" />
      </div>

      <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p class="text-base font-semibold">
          {{ typeLabel() }}@if (ticket().tableNumber) { <span> · Table {{ ticket().tableNumber }}</span> }
        </p>
        @if (ageMinutes() >= 15) {
          <span class="rounded-full bg-danger-bg px-2.5 py-1 text-sm font-bold tabular-nums text-danger-ink">
            {{ ageMinutes() }} min <span class="cd-sr-only">(waiting long)</span>
          </span>
        } @else {
          <span class="rounded-full bg-surface-2 px-2.5 py-1 text-sm font-bold tabular-nums text-ink">
            {{ ageMinutes() }} min
          </span>
        }
      </div>

      <ul class="mt-3 divide-y divide-line border-y border-line">
        @for (i of ticket().items; track $index) {
          <li class="flex items-start gap-3 py-2.5">
            <span class="min-w-8 font-display text-2xl font-bold leading-tight tabular-nums">{{ i.quantity }}×</span>
            <div class="min-w-0">
              <p class="text-lg font-semibold leading-snug sm:text-xl">
                {{ i.name }} <span class="font-normal cd-muted">({{ i.variant }})</span>
              </p>
              @if (i.addons) {
                <p class="text-base font-bold">+ {{ i.addons }}</p>
              }
            </div>
          </li>
        }
      </ul>

      @if (next(); as nextStatus) {
        <div class="mt-3">
          <button type="button" appButton variant="brand" size="lg" [block]="true"
                  [disabled]="busy() || locked()" [attr.aria-busy]="busy()" (click)="advance.emit()">
            {{ busy() ? 'Saving...' : ticket().status === 'Confirmed' ? 'Start preparing' : 'Mark ready' }}
          </button>
        </div>
      } @else {
        <p class="mt-3 text-sm font-medium cd-muted">Ready for pickup or hand-off.</p>
      }
    </article>
  `,
})
export class KitchenOrderDetails {
  readonly ticket = input.required<KitchenTicket>();
  readonly ageMinutes = input.required<number>();
  /** True while this ticket's status update is in flight (shows the busy label). */
  readonly busy = input(false);
  /** True while any ticket update is in flight, so other tickets cannot be tapped too. */
  readonly locked = input(false);
  readonly advance = output<void>();
  protected readonly next = computed(() => nextKitchenStatus(this.ticket().status));
  protected readonly typeLabel = computed(() => orderTypeLabel(this.ticket().type));
}
