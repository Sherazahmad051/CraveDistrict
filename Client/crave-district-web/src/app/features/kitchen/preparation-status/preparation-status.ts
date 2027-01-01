import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { KitchenStatus } from '../kitchen.models';

export function kitchenStatusLabel(status: KitchenStatus): string {
  return status === 'Confirmed' ? 'New' : status;
}

export function nextKitchenStatus(status: KitchenStatus): KitchenStatus | null {
  if (status === 'Confirmed') return 'Preparing';
  if (status === 'Preparing') return 'Ready';
  return null;
}

@Component({
  selector: 'app-preparation-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="inline-block rounded-full px-3 py-1 text-sm font-semibold" [class]="tone()">{{ label() }}</span>`,
})
export class PreparationStatus {
  readonly status = input.required<KitchenStatus>();
  protected readonly label = computed(() => kitchenStatusLabel(this.status()));
  protected readonly tone = computed(() => {
    switch (this.status()) {
      case 'Confirmed': return 'bg-mustard text-charcoal';
      case 'Preparing': return 'bg-ember text-white';
      default: return 'bg-charcoal text-cream';
    }
  });
}
