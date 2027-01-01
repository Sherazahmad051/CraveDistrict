import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PosStore } from '../pos.store';

@Component({
  selector: 'app-pos-cart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (l of store.lines(); track $index) {
      <div class="flex items-center gap-2 border-b py-2">
        <span class="flex-1">{{ l.quantity }} x {{ l.product.name }} ({{ l.variant.name }})
          @for (a of l.addons; track a.id) { <small class="block">+ {{ a.name }}</small> }</span>
        <button type="button" class="size-11 rounded border" aria-label="Remove one" [disabled]="store.locked()" (click)="store.remove($index)">-</button>
      </div>
    } @empty { <p>Add products to start.</p> }
  `,
})
export class PosCart {
  protected readonly store = inject(PosStore);
}
