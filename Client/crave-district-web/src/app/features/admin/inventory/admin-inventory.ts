import { ChangeDetectionStrategy, Component } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../../core/configuration/app-config';
import { ADMIN_FORM_STYLES, AdminPage } from '../admin-page';

interface InventoryItem {
  id: number;
  name: string;
  unit: string;
  quantity: number;
  low: boolean;
  history: { at: string; type: string; change: number; reason: string }[];
}

@Component({
  selector: 'app-admin-inventory',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ADMIN_FORM_STYLES,
  template: `
    <div class="space-y-3 p-4">
      <p role="status">{{ message() }}</p>
      <div class="flex flex-wrap gap-2">
        <input #name placeholder="Stock item"><input #unit placeholder="Unit (kg, pcs)"><input #level type="number" min="0" placeholder="Low-stock level">
        <button (click)="add(name.value, unit.value, +level.value)">Add item</button>
      </div>
      @for (i of items.hasValue() ? items.value() : []; track i.id) {
        <div class="rounded-xl bg-white p-3">
          <p class="font-semibold">{{ i.name }}: {{ i.quantity }} {{ i.unit }} @if (i.low) { <span class="text-ember">LOW STOCK</span> }</p>
          <div class="flex flex-wrap gap-2">
            <select #type aria-label="Movement"><option value="In">Stock in</option><option value="Out">Stock out</option><option value="Adjustment">Set counted quantity</option></select>
            <input #amount type="number" min="0" step="0.001" placeholder="Quantity"><input #reason placeholder="Reason">
            <button (click)="move(i.id, type.value, amount.value, reason.value)">Save</button>
          </div>
          @for (h of i.history; track $index) { <small class="block">{{ h.type }} {{ h.change }} - {{ h.reason }}</small> }
        </div>
      }
    </div>
  `,
})
export class AdminInventory extends AdminPage {
  protected readonly items = httpResource<InventoryItem[]>(() => apiUrl('/api/v1/admin/inventory'));

  protected add(name: string, unit: string, reorderLevel: number): void {
    this.send(
      this.http.post(apiUrl('/api/v1/admin/inventory'), { name, unit, reorderLevel }),
      () => this.items.reload(),
    );
  }

  protected move(id: number, type: string, amount: string, reason: string): void {
    if (!amount) {
      this.message.set('Enter a quantity.');
      return;
    }
    this.send(
      this.http.post(apiUrl(`/api/v1/admin/inventory/${id}/stock`), { type, amount: +amount, reason }),
      () => this.items.reload(),
    );
  }
}
