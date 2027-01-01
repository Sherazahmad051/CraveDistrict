import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-placeholder-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-3xl px-4 py-16 text-center">
      <h1 class="text-4xl font-bold">{{ title() }}</h1>
      <p class="mt-3 opacity-70">This screen is not built yet.</p>
    </section>
  `,
})
export class PlaceholderPage {
  readonly title = input('');
}
