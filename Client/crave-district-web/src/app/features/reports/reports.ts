import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { apiUrl } from '../../core/configuration/app-config';
import { LoadingState } from '../../shared/ui/loaders/loading-state';

interface Slice {
  label: string;
  value: number;
}

interface Report {
  sales: number;
  orders: number;
  averageOrder: number;
  daily: Slice[];
  products: Slice[];
  categories: Slice[];
  payments: Slice[];
}

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());

@Component({
  selector: 'app-reports',
  imports: [DecimalPipe, LoadingState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4 p-4">
      <div class="flex flex-wrap items-end gap-2">
        <label>From <input #from type="date" [value]="range().from" class="rounded border p-2"></label>
        <label>To <input #to type="date" [value]="range().to" class="rounded border p-2"></label>
        <button type="button" class="rounded border px-4 py-2" (click)="show(from.value, to.value)">Show</button>
      </div>
      @if (report.isLoading()) { <app-loading-state /> }
      @else if (report.error()) { <p>Could not load. Check the dates and sign in as a manager.</p> }
      @else if (report.hasValue()) {
        @let r = report.value()!;
        <div class="grid gap-3 md:grid-cols-3">
          <p class="rounded-xl bg-white p-4">Sales<br><strong class="text-2xl">Rs. {{ r.sales | number }}</strong></p>
          <p class="rounded-xl bg-white p-4">Paid orders<br><strong class="text-2xl">{{ r.orders }}</strong></p>
          <p class="rounded-xl bg-white p-4">Average order<br><strong class="text-2xl">Rs. {{ r.averageOrder | number }}</strong></p>
        </div>
        <div class="grid gap-4 md:grid-cols-2">
          @for (chart of charts(r); track chart.title) {
            <section class="rounded-xl bg-white p-4">
              <h2 class="text-2xl font-bold">{{ chart.title }}</h2>
              @for (s of chart.rows; track s.label) {
                <div class="my-2"><div class="flex justify-between"><span>{{ s.label }}</span><span>{{ s.value | number }}</span></div>
                  <div class="h-2 rounded bg-ember" [style.width.%]="percent(s.value, chart.rows)"></div></div>
              } @empty { <p>No sales in this range.</p> }
            </section>
          }
        </div>
      }
    </div>
  `,
})
export class Reports {
  protected readonly range = signal({ from: today(), to: today() });
  protected readonly report = httpResource<Report>(() =>
    apiUrl(`/api/v1/reports/summary?from=${this.range().from}&to=${this.range().to}`));

  protected show(from: string, to: string): void {
    if (from && to) this.range.set({ from, to });
  }

  protected charts(report: Report) {
    return [
      { title: 'Daily sales (Rs.)', rows: report.daily },
      { title: 'Best sellers (quantity)', rows: report.products },
      { title: 'Categories (Rs.)', rows: report.categories },
      { title: 'Payment methods (Rs.)', rows: report.payments },
    ];
  }

  protected percent(value: number, rows: Slice[]): number {
    return value / Math.max(...rows.map(row => row.value), 1) * 100;
  }
}
