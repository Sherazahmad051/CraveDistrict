import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { APP_CONFIG, apiUrl } from '../../../core/configuration/app-config';
import { SignalRService } from '../../../core/realtime/signalr.service';
import { OrderApi } from '../../orders/order-api';
import type { KitchenStatus, KitchenTicket } from '../kitchen.models';
import { KitchenOrderDetails } from '../order-details/order-details';
import { kitchenStatusLabel, nextKitchenStatus } from '../preparation-status/preparation-status';

@Component({
  selector: 'app-order-board',
  imports: [KitchenOrderDetails],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-4">
      <p role="status">{{ live() ? 'Live' : 'Not live: press Refresh' }} {{ message() }}</p>
      <button type="button" class="my-2 rounded border px-4 py-3" (click)="orders.reload()">Refresh</button>
      @if (orders.error()) { <p>Could not load orders. Sign in again.</p> }
      @else if (orders.hasValue()) {
        <div class="grid gap-4 md:grid-cols-3">
          @for (column of columns; track column) {
            <section>
              <h2 class="text-3xl font-bold">{{ label(column) }}</h2>
              @for (o of orders.value(); track o.number) {
                @if (o.status === column) {
                  <app-kitchen-order-details [ticket]="o" [ageMinutes]="minutes(o)" (advance)="advance(o)" />
                }
              }
            </section>
          }
        </div>
      }
    </div>
  `,
})
export class OrderBoard {
  private readonly api = inject(OrderApi);
  private readonly realtime = inject(SignalRService);
  protected readonly columns = ['Confirmed', 'Preparing', 'Ready'] as const;
  protected readonly orders = httpResource<KitchenTicket[]>(() => apiUrl('/api/v1/kitchen/orders'));
  protected readonly live = this.realtime.connected;
  protected readonly message = signal('');
  private readonly now = signal(Date.now());

  constructor() {
    const unsubscribe = this.realtime.subscribe(() => this.orders.reload());
    const timer = setInterval(() => this.now.set(Date.now()), APP_CONFIG.kitchenClockTickMs);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      unsubscribe();
    });
  }

  protected label(status: KitchenStatus): string {
    return kitchenStatusLabel(status);
  }

  protected minutes(ticket: KitchenTicket): number {
    return Math.max(0, Math.floor((this.now() - Date.parse(ticket.createdAt)) / 60_000));
  }

  protected advance(ticket: KitchenTicket): void {
    const next = nextKitchenStatus(ticket.status);
    if (!next) return;
    this.api.updateStatus(ticket.number, next).subscribe({
      next: () => {
        this.message.set('');
        this.orders.reload();
      },
      error: error => {
        this.message.set(error.error?.detail ?? 'Update failed.');
        this.orders.reload();
      },
    });
  }
}
