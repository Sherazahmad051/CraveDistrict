import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { apiUrl } from '../../../core/configuration/app-config';
import { OrderApi } from '../../orders/order-api';
import type { OrderRow, PaymentMethod } from '../../orders/order.models';

@Component({
  selector: 'app-pos-orders',
  imports: [DecimalPipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-4">
      <button type="button" class="mb-3 rounded border px-4 py-3" (click)="orders.reload()">Refresh</button>
      <p role="alert">{{ message() }}</p>
      @if (orders.error()) { <p>Could not load orders. Sign in again.</p> }
      @else if (orders.hasValue()) {
        @for (o of orders.value(); track o.number) {
          <div class="mb-2 flex flex-wrap items-center gap-2 rounded-xl bg-white p-3">
            <span class="flex-1">{{ o.number }} | {{ o.status }} | Rs. {{ o.total | number }} | {{ o.paid ? 'Paid' : 'Unpaid' }}@if (o.discountAmount) { | {{ o.discountCode }} -Rs. {{ o.discountAmount | number }} }</span>
            <a class="rounded border p-3" [routerLink]="['/print', 'kot', o.number]">Kitchen ticket</a>
            @if (o.paid) { <a class="rounded border p-3" [routerLink]="['/print', 'receipt', o.number]">Receipt</a> }
            @if (o.status === 'Pending') { <button type="button" class="rounded bg-mustard p-3" (click)="move(o, 'Confirmed')">Confirm</button> }
            @if (o.status === 'Ready') { <button type="button" class="rounded bg-mustard p-3" (click)="move(o, 'Completed')">Complete</button> }
            @if (!o.paid && o.status !== 'Cancelled') {
              <button type="button" class="rounded border p-3" (click)="pay(o, 'Cash')">Exact cash</button>
              <button type="button" class="rounded border p-3" (click)="pay(o, 'Card')">Card</button>
            }
          </div>
        } @empty { <p>No orders yet.</p> }
      }
    </div>
  `,
})
export class PosOrders {
  private readonly api = inject(OrderApi);
  protected readonly orders = httpResource<OrderRow[]>(() => apiUrl('/api/v1/orders'));
  protected readonly message = signal('');

  protected move(order: OrderRow, next: string): void {
    this.send(this.api.updateStatus(order.number, next));
  }

  protected pay(order: OrderRow, method: PaymentMethod): void {
    this.send(this.api.takePayment(order.number, method, order.total));
  }

  private send(request: Observable<unknown>): void {
    request.subscribe({
      next: () => {
        this.message.set('');
        this.orders.reload();
      },
      error: error => this.message.set(error.error?.detail ?? 'Action failed.'),
    });
  }
}
