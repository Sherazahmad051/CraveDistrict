import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PosStore } from '../pos.store';

@Component({
  selector: 'app-pos-dashboard',
  imports: [DecimalPipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-4xl space-y-6 p-4">
      <div>
        <h1 class="text-4xl font-bold">POS Dashboard</h1>
        <p class="opacity-70">Start a counter order or pick up an open ticket.</p>
      </div>
      <div class="grid gap-4 md:grid-cols-2">
        <a routerLink="/pos/billing" class="rounded-2xl bg-white p-5 shadow transition hover:-translate-y-1 motion-reduce:transform-none">
          <h2 class="text-2xl font-bold">Billing</h2>
          <p class="mt-1 opacity-70">Build a ticket, take cash or card payment and print.</p>
        </a>
        <a routerLink="/pos/orders" class="rounded-2xl bg-white p-5 shadow transition hover:-translate-y-1 motion-reduce:transform-none">
          <h2 class="text-2xl font-bold">Orders</h2>
          <p class="mt-1 opacity-70">Confirm, complete, pay or reprint open orders.</p>
        </a>
      </div>
      <div class="rounded-2xl bg-white p-5">
        <h2 class="text-2xl font-bold">Current ticket</h2>
        @if (store.order(); as order) {
          <p class="mt-1">{{ order.number }} - Rs. {{ order.total | number }} awaiting payment.</p>
        } @else if (store.lines().length) {
          <p class="mt-1">{{ store.lines().length }} item(s) in the open ticket.</p>
        } @else {
          <p class="mt-1 opacity-70">No open ticket.</p>
        }
      </div>
    </section>
  `,
})
export class PosDashboard {
  protected readonly store = inject(PosStore);
}
