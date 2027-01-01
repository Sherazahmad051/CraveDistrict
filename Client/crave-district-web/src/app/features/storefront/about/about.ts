import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BRAND } from '../../../shared/utilities/brand';

@Component({
  selector: 'app-about',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-3xl space-y-8 px-4 py-12">
      <div>
        <h1 class="text-4xl font-bold md:text-5xl">About {{ brand.name }}</h1>
        <p class="mt-3 text-lg">{{ brand.tagline }}</p>
      </div>
      <p class="text-lg">Fast food cooked to order, for dine-in, takeaway and delivery.</p>
      <div class="grid gap-4 sm:grid-cols-3">
        <article class="rounded-2xl bg-white p-4 shadow-sm">
          <h2 class="text-2xl font-bold">Dine-in</h2>
          <p class="mt-1 text-sm opacity-80">Order at the counter or from the table and we cook it fresh.</p>
        </article>
        <article class="rounded-2xl bg-white p-4 shadow-sm">
          <h2 class="text-2xl font-bold">Takeaway</h2>
          <p class="mt-1 text-sm opacity-80">Call ahead or order at the counter and pick up when it is ready.</p>
        </article>
        <article class="rounded-2xl bg-white p-4 shadow-sm">
          <h2 class="text-2xl font-bold">Delivery</h2>
          <p class="mt-1 text-sm opacity-80">Order online and follow your order from the kitchen to your door.</p>
        </article>
      </div>
      <div class="rounded-2xl bg-charcoal p-5 text-cream">
        <h2 class="text-2xl font-bold text-mustard">Hungry already?</h2>
        <a routerLink="/menu" class="mt-4 inline-block rounded-full bg-ember px-6 py-3 font-semibold text-white">View the menu</a>
      </div>
    </section>
  `,
})
export class About {
  protected readonly brand = BRAND;
}
