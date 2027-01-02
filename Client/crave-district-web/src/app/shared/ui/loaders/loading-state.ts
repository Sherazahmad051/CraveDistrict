import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Skeleton placeholder used while a screen loads. Announces its label politely to assistive tech. */
@Component({
  selector: 'app-loading-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="status" aria-live="polite" class="space-y-3">
      <span class="cd-sr-only">{{ label() }}</span>
      @for (row of rowsArray(); track $index) {
        <div class="cd-skeleton h-5" [style.width.%]="100 - $index * 12" aria-hidden="true"></div>
      }
    </div>
  `,
  host: { class: 'block' },
})
export class LoadingState {
  readonly label = input('Loading...');
  readonly rows = input(3);

  protected rowsArray(): number[] {
    return Array.from({ length: Math.max(1, Math.min(12, this.rows())) }, (_, index) => index);
  }
}
