import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Friendly empty state with an optional call-to-action projected into the default slot. */
@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center">
      <p class="text-[0.7rem] font-bold uppercase tracking-[0.18em] cd-muted">{{ eyebrow() }}</p>
      <p class="mt-2 font-display text-2xl font-bold uppercase">{{ title() }}</p>
      @if (message()) {
        <p class="mt-1 max-w-md text-sm cd-muted">{{ message() }}</p>
      }
      <div class="mt-4 flex flex-wrap justify-center gap-2 empty:hidden">
        <ng-content />
      </div>
    </div>
  `,
  host: { class: 'block' },
})
export class EmptyState {
  readonly title = input.required<string>();
  readonly message = input('');
  readonly eyebrow = input('Nothing here yet');
}
