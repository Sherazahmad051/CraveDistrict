import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { PosStore } from '../pos.store';

/** Counter home: shortcuts to Billing and Orders, the open ticket and the keyboard shortcuts. */
@Component({
  selector: 'app-pos-dashboard',
  imports: [DecimalPipe, RouterLink, ButtonDirective, PageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-4xl space-y-6 p-4 md:py-6">
      <app-page-header title="POS Dashboard" subtitle="Start a counter order or pick up an open ticket." />

      <div class="grid gap-4 md:grid-cols-2">
        <a routerLink="/pos/billing" class="cd-card block p-5 transition-colors hover:border-ember">
          <h2 class="text-2xl font-bold">Billing</h2>
          <p class="mt-1 text-sm cd-muted">
            Build a ticket, check the server total, take cash or record a card payment, then print.
          </p>
          <span class="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-link">
            Open billing <span aria-hidden="true">→</span>
          </span>
        </a>
        <a routerLink="/pos/orders" class="cd-card block p-5 transition-colors hover:border-ember">
          <h2 class="text-2xl font-bold">Orders</h2>
          <p class="mt-1 text-sm cd-muted">Confirm, complete, take payment or reprint open orders.</p>
          <span class="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-link">
            Open orders <span aria-hidden="true">→</span>
          </span>
        </a>
      </div>

      <section class="cd-card p-5" aria-labelledby="pos-current-ticket-heading">
        <h2 id="pos-current-ticket-heading" class="text-2xl font-bold">Current ticket</h2>
        @if (store.order(); as order) {
          <p class="mt-1">{{ order.number }} · Rs. {{ order.total | number }} awaiting payment.</p>
          <div class="mt-3">
            <a routerLink="/pos/billing" appButton variant="primary" size="sm">Continue to payment</a>
          </div>
        } @else if (store.lines().length) {
          <p class="mt-1">
            {{ count() }} {{ count() === 1 ? 'item' : 'items' }} in the open ticket ·
            @if (store.tableNumber().trim()) { Table {{ store.tableNumber().trim() }} } @else { Takeaway }
          </p>
          <div class="mt-3">
            <a routerLink="/pos/billing" appButton variant="primary" size="sm">Continue ticket</a>
          </div>
        } @else {
          <p class="mt-1 text-sm cd-muted">No open ticket.</p>
          <div class="mt-3">
            <a routerLink="/pos/billing" appButton variant="brand" size="sm">Start a ticket</a>
          </div>
        }
      </section>

      <section class="cd-card p-5" aria-labelledby="pos-shortcuts-heading">
        <h2 id="pos-shortcuts-heading" class="text-2xl font-bold">Shortcuts</h2>
        <ul class="mt-2 space-y-1.5 text-sm cd-muted">
          <li>
            <kbd class="mr-1 rounded border border-line bg-surface-2 px-1.5 py-0.5 font-sans text-xs font-semibold text-ink">F2</kbd>
            Jump to dish search on Billing
          </li>
          <li>
            <kbd class="mr-1 rounded border border-line bg-surface-2 px-1.5 py-0.5 font-sans text-xs font-semibold text-ink">F9</kbd>
            Create the order from the open ticket
          </li>
        </ul>
      </section>
    </section>
  `,
})
export class PosDashboard {
  protected readonly store = inject(PosStore);
  protected readonly count = computed(() => this.store.lines().reduce((sum, line) => sum + line.quantity, 0));
}
