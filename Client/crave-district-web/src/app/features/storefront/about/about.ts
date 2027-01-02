import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RevealDirective } from '../../../shared/directives/reveal.directive';
import { BrandMark } from '../../../shared/ui/brand-mark/brand-mark';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { BRAND } from '../../../shared/utilities/brand';

/**
 * About page. Describes only what the restaurant actually offers through the app: counter
 * dine-in with a table number, online/counter takeaway, online delivery and order tracking.
 */
@Component({
  selector: 'app-about',
  imports: [RouterLink, ButtonDirective, BrandMark, RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-4xl space-y-14 px-4 py-12">
      <header class="grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <p class="cd-section-label cd-muted">About us</p>
          <h1 class="mt-3 text-5xl font-bold md:text-6xl">About {{ brand.name }}</h1>
          <p class="mt-4 text-lg">{{ brand.tagline }}</p>
          <p class="mt-4 max-w-xl cd-muted">
            {{ brand.name }} is a fast-food kitchen built around bold flavour and quick service. Every dish is
            cooked to order and served hot, whether you are eating in, grabbing takeaway or having it delivered.
          </p>
        </div>
        <app-brand-mark [size]="112" class="hidden sm:block" />
      </header>

      <section aria-labelledby="ways-heading" appReveal>
        <p class="cd-section-label cd-muted">How to enjoy</p>
        <h2 id="ways-heading" class="mt-2 text-3xl font-bold sm:text-4xl">Three ways to eat</h2>
        <div class="mt-6 grid gap-4 sm:grid-cols-3">
          <article class="cd-card flex flex-col p-5">
            <span class="grid size-11 place-items-center rounded-full bg-mustard text-charcoal" aria-hidden="true">
              <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 11h16M5 11a7 7 0 0 1 14 0M4 15h16M6 19h12" />
              </svg>
            </span>
            <h3 class="mt-4 text-2xl font-bold">Dine-in</h3>
            <p class="mt-1 text-sm cd-muted">
              Order at the counter and tell us your table number — we cook it fresh and bring it to your table.
            </p>
          </article>
          <article class="cd-card flex flex-col p-5">
            <span class="grid size-11 place-items-center rounded-full bg-mustard text-charcoal" aria-hidden="true">
              <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M6 8h12l1 12H5L6 8Zm3 0V6a3 3 0 0 1 6 0v2" />
              </svg>
            </span>
            <h3 class="mt-4 text-2xl font-bold">Takeaway</h3>
            <p class="mt-1 text-sm cd-muted">
              Order online or at the counter and collect your food when it is ready. Pay when you pick it up.
            </p>
          </article>
          <article class="cd-card flex flex-col p-5">
            <span class="grid size-11 place-items-center rounded-full bg-mustard text-charcoal" aria-hidden="true">
              <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" /><circle cx="7" cy="18" r="1.6" /><circle cx="17" cy="18" r="1.6" />
              </svg>
            </span>
            <h3 class="mt-4 text-2xl font-bold">Delivery</h3>
            <p class="mt-1 text-sm cd-muted">
              Order online for delivery and pay when your order arrives. You can follow your order's status
              from the tracking page after checkout.
            </p>
          </article>
        </div>
      </section>

      <section aria-labelledby="ordering-heading" appReveal>
        <p class="cd-section-label cd-muted">Ordering online</p>
        <h2 id="ordering-heading" class="mt-2 text-3xl font-bold sm:text-4xl">What happens after you order</h2>
        <ol class="mt-6 space-y-4">
          @for (step of steps; track step.title; let i = $index) {
            <li class="cd-card flex gap-4 p-5">
              <span class="font-display text-4xl font-bold leading-none text-link">0{{ i + 1 }}</span>
              <div>
                <h3 class="text-xl font-bold">{{ step.title }}</h3>
                <p class="mt-1 text-sm cd-muted">{{ step.copy }}</p>
              </div>
            </li>
          }
        </ol>
      </section>

      <section class="rounded-3xl bg-panel p-6 text-on-panel sm:p-10" appReveal>
        <p class="cd-section-label text-mustard">Hungry already?</p>
        <h2 class="mt-2 text-4xl font-bold">Ready when you are</h2>
        <p class="mt-2 max-w-xl">Browse the full menu, choose your extras and order for takeaway or delivery.</p>
        <div class="mt-6 flex flex-wrap gap-3">
          <a routerLink="/menu" appButton variant="primary" size="lg">View the menu</a>
          <a routerLink="/" appButton variant="secondary" size="lg">Back to home</a>
        </div>
      </section>
    </div>
  `,
})
export class About {
  protected readonly brand = BRAND;

  protected readonly steps = [
    { title: 'Choose your dishes', copy: 'Browse by category, open a dish and pick your size and extras.' },
    { title: 'Checkout as a guest', copy: 'Tell us your name and mobile number, pick takeaway or delivery, and add a promo code if you have one.' },
    { title: 'Cooked to order', copy: 'Our kitchen prepares your order fresh once it is confirmed.' },
    { title: 'Collect, receive and track', copy: 'Pay on receipt and follow your order status from the tracking page.' },
  ];
}
