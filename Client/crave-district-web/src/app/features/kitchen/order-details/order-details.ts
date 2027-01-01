import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { KitchenTicket } from '../kitchen.models';
import { nextKitchenStatus, PreparationStatus } from '../preparation-status/preparation-status';

@Component({
  selector: 'app-kitchen-order-details',
  imports: [PreparationStatus],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="mb-3 rounded-xl border-4 bg-white p-3" [class.border-ember]="ageMinutes() >= 15">
      <div class="flex items-start justify-between gap-2">
        <p class="text-xl font-bold">{{ ticket().number }}</p>
        <app-preparation-status [status]="ticket().status" />
      </div>
      <p>{{ ticket().type }} {{ ticket().tableNumber ? '- Table ' + ticket().tableNumber : '' }} | {{ ageMinutes() }} min</p>
      @for (i of ticket().items; track $index) {
        <p class="mt-2 text-lg">{{ i.quantity }} x {{ i.name }} ({{ i.variant }})
          @if (i.addons) { <strong class="block">+ {{ i.addons }}</strong> }
        </p>
      }
      @if (next(); as nextStatus) {
        <button type="button" class="mt-3 w-full rounded bg-mustard p-4 font-semibold" (click)="advance.emit()">
          {{ ticket().status === 'Confirmed' ? 'Start preparing' : 'Mark ready' }}
        </button>
      }
    </article>
  `,
})
export class KitchenOrderDetails {
  readonly ticket = input.required<KitchenTicket>();
  readonly ageMinutes = input.required<number>();
  readonly advance = output<void>();
  protected readonly next = computed(() => nextKitchenStatus(this.ticket().status));
}
