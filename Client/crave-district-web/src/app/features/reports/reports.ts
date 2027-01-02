import { DecimalPipe } from '@angular/common';
import { httpResource, type HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { apiUrl } from '../../core/configuration/app-config';
import { ButtonDirective } from '../../shared/ui/buttons/button.directive';
import { Field } from '../../shared/ui/inputs/field';
import { InputDirective } from '../../shared/ui/inputs/input.directive';
import { PageHeader } from '../../shared/ui/page-header/page-header';
import { ErrorState } from '../../shared/ui/states/error-state';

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

interface Chart {
  title: string;
  rows: Slice[];
  empty: string;
}

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());

/**
 * Sales report for a date range (today in Pakistan time by default). Used by both the Admin
 * Dashboard and Reports pages; the only difference is the heading passed in.
 */
@Component({
  selector: 'app-reports',
  imports: [DecimalPipe, ButtonDirective, Field, InputDirective, PageHeader, ErrorState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-5xl space-y-5 p-4 md:py-6">
      <app-page-header [title]="heading()" [subtitle]="subtitle()" />

      <form class="cd-card flex flex-wrap items-end gap-3 p-4"
            (submit)="$event.preventDefault(); show(from.value, to.value)">
        <div class="w-full sm:w-44">
          <app-field label="From" for="report-from">
            <input #from id="report-from" appInput type="date" [value]="range().from" />
          </app-field>
        </div>
        <div class="w-full sm:w-44">
          <app-field label="To" for="report-to">
            <input #to id="report-to" appInput type="date" [value]="range().to" />
          </app-field>
        </div>
        <button type="submit" appButton variant="primary" [disabled]="report.isLoading()">
          {{ report.isLoading() ? 'Loading...' : 'Show' }}
        </button>
      </form>
      <p class="-mt-2 text-xs cd-muted">Dates are in Pakistan time. A range can cover up to 93 days.</p>

      @if (notice()) {
        <p class="rounded-xl bg-danger-bg px-4 py-3 text-sm font-medium text-danger-ink" role="alert">{{ notice() }}</p>
      }

      @if (report.isLoading() && !report.hasValue()) {
        <div class="cd-card space-y-3 p-4" aria-hidden="true">
          <div class="grid gap-3 sm:grid-cols-3">
            @for (n of [1, 2, 3]; track n) {
              <div class="cd-skeleton h-24"></div>
            }
          </div>
          <div class="cd-skeleton h-48"></div>
        </div>
        <p class="cd-sr-only" role="status">Loading report...</p>
      } @else if (report.error() && !report.hasValue()) {
        <app-error-state title="Could not load the report" [message]="reportError()" (retry)="report.reload()" />
      } @else if (report.hasValue()) {
        @if (report.error()) {
          <app-error-state title="The report could not be refreshed" message="Showing the last loaded figures."
                           (retry)="report.reload()" />
        }
        @let r = report.value()!;
        <div class="grid gap-3 sm:grid-cols-3" role="group" aria-label="Summary">
          <div class="cd-card p-4">
            <p class="cd-section-label cd-muted">Sales</p>
            <p class="mt-1 font-display text-3xl font-bold tabular-nums">Rs. {{ r.sales | number }}</p>
          </div>
          <div class="cd-card p-4">
            <p class="cd-section-label cd-muted">Paid orders</p>
            <p class="mt-1 font-display text-3xl font-bold tabular-nums">{{ r.orders }}</p>
          </div>
          <div class="cd-card p-4">
            <p class="cd-section-label cd-muted">Average order</p>
            <p class="mt-1 font-display text-3xl font-bold tabular-nums">Rs. {{ r.averageOrder | number }}</p>
          </div>
        </div>

        <div class="grid gap-4 md:grid-cols-2">
          @for (chart of charts(r); track chart.title) {
            <section class="cd-card p-4">
              <h2 class="text-2xl font-bold">{{ chart.title }}</h2>
              @for (s of chart.rows; track s.label) {
                <div class="my-2.5">
                  <div class="flex justify-between gap-3 text-sm">
                    <span>{{ s.label }}</span>
                    <span class="font-semibold tabular-nums">{{ s.value | number }}</span>
                  </div>
                  <div class="mt-1 h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                    <div class="h-full rounded-full bg-ember" [style.width.%]="percent(s.value, chart.rows)"></div>
                  </div>
                </div>
              } @empty {
                <p class="mt-2 text-sm cd-muted">{{ chart.empty }}</p>
              }
            </section>
          }
        </div>
      }
    </section>
  `,
  host: { class: 'block' },
})
export class Reports {
  readonly heading = input('Reports');
  readonly subtitle = input('Sales, best sellers and payment mix for the dates you choose.');

  protected readonly range = signal({ from: today(), to: today() });
  protected readonly notice = signal('');
  protected readonly report = httpResource<Report>(() =>
    apiUrl(`/api/v1/reports/summary?from=${this.range().from}&to=${this.range().to}`));
  protected readonly reportError = computed(() => {
    const error = this.report.error() as HttpErrorResponse | undefined;
    return error?.error?.detail ?? 'Check the dates and sign in as a manager.';
  });

  protected show(from: string, to: string): void {
    if (!from || !to) {
      this.notice.set('Choose both a From and a To date.');
      return;
    }
    this.notice.set('');
    const current = this.range();
    if (current.from === from && current.to === to) this.report.reload();
    else this.range.set({ from, to });
  }

  protected charts(report: Report): Chart[] {
    return [
      { title: 'Daily sales (Rs.)', rows: report.daily, empty: 'No sales in this range.' },
      { title: 'Best sellers (quantity)', rows: report.products, empty: 'No paid orders in this range.' },
      { title: 'Categories (Rs.)', rows: report.categories, empty: 'No paid orders in this range.' },
      { title: 'Payment methods (Rs.)', rows: report.payments, empty: 'No payments in this range.' },
    ];
  }

  protected percent(value: number, rows: Slice[]): number {
    return value / Math.max(...rows.map(row => row.value), 1) * 100;
  }
}
