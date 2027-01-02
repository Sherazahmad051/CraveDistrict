import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Consistent page heading with an optional description and an actions slot. */
@Component({
  selector: 'app-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div class="min-w-0">
        <h1 class="text-3xl font-bold sm:text-4xl">{{ title() }}</h1>
        @if (subtitle()) {
          <p class="mt-1 max-w-2xl text-sm cd-muted">{{ subtitle() }}</p>
        }
      </div>
      <div class="flex flex-wrap items-center gap-2 empty:hidden">
        <ng-content select="[actions]" />
      </div>
    </header>
  `,
  host: { class: 'block' },
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
