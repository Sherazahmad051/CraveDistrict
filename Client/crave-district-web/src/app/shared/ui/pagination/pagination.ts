import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonDirective } from '../buttons/button.directive';

/** Previous / next pager for server-paged lists. Hidden when there is only one page. */
@Component({
  selector: 'app-pagination',
  imports: [ButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pageCount() > 1) {
      <nav class="flex items-center justify-between gap-3" aria-label="Pagination">
        <button type="button" appButton variant="secondary" size="sm" [disabled]="page() <= 1" (click)="go(page() - 1)">Previous</button>
        <span class="text-sm cd-muted">Page {{ page() }} of {{ pageCount() }}</span>
        <button type="button" appButton variant="secondary" size="sm" [disabled]="page() >= pageCount()" (click)="go(page() + 1)">Next</button>
      </nav>
    }
  `,
  host: { class: 'block' },
})
export class Pagination {
  readonly page = input.required<number>();
  readonly pageCount = input.required<number>();
  readonly pageChange = output<number>();

  protected go(next: number): void {
    if (next < 1 || next > this.pageCount() || next === this.page()) return;
    this.pageChange.emit(next);
  }
}
