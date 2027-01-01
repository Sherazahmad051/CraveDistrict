import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
import { LoadingState } from '../../../shared/ui/loaders/loading-state';
import type { TrackedOrder } from '../../orders/order.models';

@Component({
  selector: 'app-order-tracking',
  imports: [DecimalPipe, LoadingState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-xl px-4 py-8 text-center">
      <h1 class="text-4xl font-bold">Order {{ orderNumber() }}</h1>
      @if (order.isLoading()) { <app-loading-state /> }
      @else if (order.error()) { <p>Order could not be loaded.</p> }
      @else if (order.hasValue()) {
        <p class="my-4 text-2xl font-semibold text-ember">{{ order.value().status }}</p>
        @if (order.value().discountAmount) {
          <p class="text-sm">Discount ({{ order.value().discountCode }}): - Rs. {{ order.value().discountAmount | number }}</p>
        }
        <p>Total: Rs. {{ order.value().total | number }}</p>
      }
      <button type="button" class="mt-4 rounded-full border px-6 py-3" (click)="order.reload()">Refresh</button>
    </div>
  `,
})
export class Track {
  readonly orderNumber = input('');
  readonly token = input('');
  protected readonly order = httpResource<TrackedOrder>(() =>
    apiUrl(`/api/v1/tracking/${encodeURIComponent(this.orderNumber())}?token=${encodeURIComponent(this.token())}`));
}
