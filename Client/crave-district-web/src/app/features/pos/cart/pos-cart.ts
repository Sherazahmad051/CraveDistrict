import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { APP_CONFIG } from '../../../core/configuration/app-config';
import { ConfirmService } from '../../../shared/ui/modals/confirm.service';
import { QuantityStepper } from '../../../shared/ui/quantity-stepper/quantity-stepper';
import type { Option } from '../../catalog/catalog.models';
import type { PosLine } from '../pos.models';
import { PosStore } from '../pos.store';

/** Ticket lines with large quantity steppers, per-line totals and a confirm-guarded clear action. */
@Component({
  selector: 'app-pos-cart',
  imports: [DecimalPipe, QuantityStepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.lines().length) {
      <ul class="divide-y divide-line" aria-label="Ticket lines">
        @for (line of store.lines(); track $index) {
          <li class="py-3 first:pt-0">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="font-semibold leading-snug">
                  {{ line.product.name }} <span class="font-normal cd-muted">({{ line.variant.name }})</span>
                </p>
                @if (line.addons.length) {
                  <p class="text-sm cd-muted">+ {{ addonNames(line.addons) }}</p>
                }
                <p class="text-sm cd-muted tabular-nums">Rs. {{ line.variant.price | number }} each</p>
              </div>
              <span class="shrink-0 font-semibold tabular-nums">Rs. {{ lineTotal(line) | number }}</span>
            </div>
            <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
              <app-quantity-stepper [value]="line.quantity" [min]="1" [max]="maxQuantity"
                                    [label]="line.product.name + ' quantity'" [disabled]="store.locked()"
                                    (valueChange)="store.setQuantity($index, $event)" />
              <button type="button"
                      class="min-h-11 rounded-full px-3 text-sm font-semibold text-danger-ink hover:bg-danger-bg disabled:cursor-not-allowed disabled:opacity-40"
                      [disabled]="store.locked()" [attr.aria-label]="'Remove ' + line.product.name"
                      (click)="store.remove($index)">Remove</button>
            </div>
          </li>
        }
      </ul>
      <div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <span class="text-sm cd-muted">{{ count() }} {{ count() === 1 ? 'item' : 'items' }}</span>
        <button type="button"
                class="min-h-11 rounded-full px-3 text-sm font-semibold text-link underline underline-offset-4 hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
                [disabled]="store.locked()" (click)="clearTicket()">Clear ticket</button>
      </div>
    } @else {
      <p class="py-2 text-sm cd-muted">Add products to start.</p>
    }
  `,
})
export class PosCart {
  protected readonly store = inject(PosStore);
  private readonly confirm = inject(ConfirmService);
  protected readonly maxQuantity = APP_CONFIG.maxLineQuantity;
  protected readonly count = computed(() => this.store.lines().reduce((sum, line) => sum + line.quantity, 0));

  protected addonNames(addons: Option[]): string {
    return addons.map(addon => addon.name).join(', ');
  }

  protected lineTotal(line: PosLine): number {
    const unit = line.variant.price + line.addons.reduce((sum, addon) => sum + addon.price, 0);
    return unit * line.quantity;
  }

  protected async clearTicket(): Promise<void> {
    if (this.store.locked() || !this.store.lines().length) return;
    const confirmed = await this.confirm.confirm({
      title: 'Clear this ticket?',
      message: 'All items, the table number and any promo code will be removed.',
      confirmLabel: 'Clear ticket',
      tone: 'danger',
    });
    if (confirmed) this.store.reset();
  }
}
