import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogApi } from '../../catalog/catalog-api';
import { ProductGrid } from '../../catalog/products/product-grid';
import { RevealDirective } from '../../../shared/directives/reveal.directive';
import { BrandMark } from '../../../shared/ui/brand-mark/brand-mark';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { EmptyState } from '../../../shared/ui/states/empty-state';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { BRAND } from '../../../shared/utilities/brand';

/**
 * Scrolling brand story. Every section reads from the live catalogue or states a capability the
 * kitchen actually offers (dine-in at the counter, takeaway, delivery, order tracking) so there is
 * no invented data or marketing filler. Motion is progressive: the hero renders immediately and
 * lower sections reveal only when the visitor allows motion.
 */
@Component({
  selector: 'app-home',
  imports: [RouterLink, ProductGrid, RevealDirective, BrandMark, ButtonDirective, EmptyState, ErrorState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Hero -->
    <section class="relative overflow-hidden bg-panel text-on-panel">
      <div class="pointer-events-none absolute inset-0" aria-hidden="true"
           style="background: radial-gradient(60% 80% at 88% 18%, rgba(215,53,42,0.36), transparent 62%), radial-gradient(46% 60% at 4% 100%, rgba(245,184,46,0.2), transparent 66%);"></div>
      <div class="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 sm:pt-20 md:pb-28 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <p class="cd-section-label text-mustard">Dine-in · Takeaway · Delivery</p>
          <h1 class="mt-4 text-6xl font-bold sm:text-7xl lg:text-8xl">
            {{ brand.heroLineOne }}<br />
            <span class="text-mustard">{{ brand.heroLineTwo }}</span>
          </h1>
          <p class="mt-5 max-w-lg text-lg">{{ brand.pitch }}</p>
          <div class="mt-8 flex flex-wrap gap-3">
            <a routerLink="/menu" appButton variant="primary" size="lg">View the menu</a>
            <a routerLink="/about" appButton variant="secondary" size="lg">Our story</a>
          </div>
          <ul class="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold" aria-label="Why order from us">
            @for (fact of heroFacts; track fact) {
              <li class="flex items-center gap-2">
                <span class="grid size-5 shrink-0 place-items-center rounded-full bg-mustard text-charcoal" aria-hidden="true">
                  <svg viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                    <path d="m5 13 4 4L19 7" />
                  </svg>
                </span>
                {{ fact }}
              </li>
            }
          </ul>
        </div>

        <div class="relative mx-auto hidden w-full max-w-sm sm:block" aria-hidden="true">
          <div class="absolute inset-0 rotate-6 rounded-[2.5rem] border border-mustard/30"></div>
          <div class="relative flex aspect-square items-center justify-center overflow-hidden rounded-[2.5rem]"
               style="background: radial-gradient(circle at 30% 22%, #3b2a21, #120e0c 72%); box-shadow: var(--cd-shadow-2);">
            <div class="absolute size-72 rounded-full border border-white/10"></div>
            <div class="absolute size-52 rounded-full border border-mustard/25"></div>
            <app-brand-mark [size]="168" />
            <span class="absolute left-5 top-6 -rotate-3 rounded-full bg-ember px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">Made to order</span>
            <span class="absolute bottom-6 right-5 rotate-2 rounded-full bg-mustard px-3 py-1 text-xs font-bold uppercase tracking-wider text-charcoal">Served hot</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Moving ticker: decorative, pauses for reduced-motion visitors via styles.css -->
    <div class="overflow-hidden border-y border-mustard-strong bg-mustard py-3 text-charcoal" aria-hidden="true">
      <div class="cd-marquee flex w-max items-center whitespace-nowrap font-display text-xl font-bold uppercase tracking-wide">
        @for (copy of copies; track copy) {
          <div class="flex items-center">
            @for (word of ticker; track word) {
              <span class="flex items-center">
                <span class="px-5">{{ word }}</span>
                <span class="inline-block size-2 rounded-full bg-ember"></span>
              </span>
            }
          </div>
        }
      </div>
    </div>

    <!-- How ordering works -->
    <section class="mx-auto max-w-6xl px-4 py-16 md:py-20" appReveal>
      <p class="cd-section-label cd-muted">How it works</p>
      <h2 class="mt-2 max-w-2xl text-4xl font-bold sm:text-5xl">From craving to counter in three steps</h2>
      <ol class="mt-10 grid gap-4 md:grid-cols-3">
        @for (step of steps; track step.number; let i = $index) {
          <li class="cd-card flex flex-col p-6" appReveal [appRevealDelay]="i * 90">
            <span class="font-display text-5xl font-bold leading-none text-link">{{ step.number }}</span>
            <h3 class="mt-4 text-2xl font-bold">{{ step.title }}</h3>
            <p class="mt-2 text-sm cd-muted">{{ step.copy }}</p>
          </li>
        }
      </ol>
    </section>

    <!-- Categories (live from the catalogue) -->
    <section class="bg-surface-2 py-16 md:py-20">
      <div class="mx-auto max-w-6xl px-4" appReveal>
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p class="cd-section-label cd-muted">Explore the menu</p>
            <h2 class="mt-2 text-4xl font-bold sm:text-5xl">What are you craving?</h2>
          </div>
          <a routerLink="/menu" class="cd-link text-sm">See the full menu</a>
        </div>

        @if (loading()) {
          <div class="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
            @for (n of skeletonChips; track n) {
              <div class="cd-skeleton h-[4.4rem]"></div>
            }
          </div>
        } @else if (catalogue.status() === 'error') {
          <div class="mt-6">
            <app-error-state title="The menu could not be loaded" [message]="catalogue.error()" (retry)="catalogue.retry()" />
          </div>
        } @else if (catalogue.categories().length) {
          <div class="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            @for (c of catalogue.categories(); track c.slug; let i = $index) {
              <a [routerLink]="['/menu', c.slug]" appReveal [appRevealDelay]="i * 35"
                 class="cd-card group flex items-center justify-between gap-3 p-4 transition-colors hover:border-ember">
                <span class="font-display text-2xl font-bold uppercase leading-tight">{{ c.name }}</span>
                <span class="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-lg text-ink transition-colors group-hover:bg-ember group-hover:text-white" aria-hidden="true">→</span>
              </a>
            }
          </div>
        } @else {
          <div class="mt-6">
            <app-empty-state eyebrow="Menu" title="Categories are on their way" message="The kitchen is updating the menu. Please check back soon." />
          </div>
        }
      </div>
    </section>

    <!-- Featured dishes (live from the catalogue) -->
    <section class="mx-auto max-w-6xl px-4 py-16 md:py-20" appReveal>
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="cd-section-label cd-muted">On the menu</p>
          <h2 class="mt-2 text-4xl font-bold sm:text-5xl">{{ hasFeatured() ? 'Featured dishes' : 'Straight from the kitchen' }}</h2>
        </div>
        <a routerLink="/menu" class="cd-link text-sm">All dishes</a>
      </div>

      <div class="mt-8">
        @if (loading()) {
          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
            @for (n of skeletonCards; track n) {
              <div class="cd-card p-4">
                <div class="cd-skeleton h-36"></div>
                <div class="cd-skeleton mt-4 h-5 w-2/3"></div>
                <div class="cd-skeleton mt-2 h-4 w-full"></div>
                <div class="cd-skeleton mt-2 h-4 w-1/2"></div>
              </div>
            }
          </div>
        } @else if (catalogue.status() === 'error') {
          <app-error-state title="Dishes could not be loaded" [message]="catalogue.error()" (retry)="catalogue.retry()" />
        } @else if (highlight().length) {
          <app-product-grid [products]="highlight()" />
          <div class="mt-8 flex justify-center">
            <a routerLink="/menu" appButton variant="primary" size="lg">Browse the full menu</a>
          </div>
        } @else {
          <app-empty-state eyebrow="Kitchen" title="The menu is being updated" message="New dishes are on their way. Check back soon.">
            <a routerLink="/menu" appButton variant="secondary">Open the menu</a>
          </app-empty-state>
        }
      </div>
    </section>

    <!-- Three ways to enjoy -->
    <section class="bg-panel py-16 text-on-panel md:py-20">
      <div class="mx-auto max-w-6xl px-4" appReveal>
        <p class="cd-section-label text-mustard">Three ways to enjoy</p>
        <h2 class="mt-2 max-w-2xl text-4xl font-bold sm:text-5xl">However you're eating today</h2>
        <div class="mt-10 grid gap-4 md:grid-cols-3">
          @for (way of ways; track way.title; let i = $index) {
            <article class="rounded-2xl border border-white/10 p-6" style="background: rgba(255,255,255,0.05)" appReveal [appRevealDelay]="i * 90">
              <span class="font-display text-4xl font-bold text-mustard">{{ way.number }}</span>
              <h3 class="mt-3 text-2xl font-bold">{{ way.title }}</h3>
              <p class="mt-2 text-sm">{{ way.copy }}</p>
            </article>
          }
        </div>
        <p class="mt-8 text-sm">
          Want the full picture?
          <a routerLink="/about" class="font-semibold text-mustard underline underline-offset-4">Read about {{ brand.name }}</a>
        </p>
      </div>
    </section>

    <!-- Closing call to action -->
    <section class="bg-mustard py-16 text-charcoal">
      <div class="mx-auto flex max-w-6xl flex-col items-start gap-8 px-4 md:flex-row md:items-center md:justify-between" appReveal>
        <div>
          <p class="cd-section-label">Hungry already?</p>
          <h2 class="mt-2 max-w-xl text-4xl font-bold sm:text-5xl">Your next favourite is on the menu.</h2>
          <p class="mt-3 max-w-xl">Browse the menu, customise your dish and order online for takeaway or delivery.</p>
        </div>
        <div class="flex flex-wrap gap-3">
          <a routerLink="/menu" appButton variant="primary" size="lg">Order now</a>
          <a routerLink="/about" appButton variant="secondary" size="lg">About {{ brand.name }}</a>
        </div>
      </div>
    </section>
  `,
})
export class Home {
  protected readonly brand = BRAND;
  protected readonly catalogue = inject(CatalogApi);

  protected readonly heroFacts = ['Cooked to order', 'Takeaway or delivery', 'Track your order'];
  protected readonly ticker = ['Cooked to order', 'Dine-in', 'Takeaway', 'Delivery', 'Big flavour, served hot'];
  protected readonly copies = [0, 1];
  protected readonly skeletonChips = [1, 2, 3, 4, 5, 6];
  protected readonly skeletonCards = [1, 2, 3];

  protected readonly steps = [
    { number: '01', title: 'Pick your crave', copy: 'Browse the menu, open a dish and choose your size and extras.' },
    { number: '02', title: 'We cook it fresh', copy: 'Your order goes to the kitchen and is prepared to order.' },
    { number: '03', title: 'Collect or get it delivered', copy: 'Pick up at the counter or have it delivered to your door, and follow your order status.' },
  ];

  protected readonly ways = [
    { number: '01', title: 'Dine-in', copy: 'Order at the counter, tell us your table number and we bring it to your table.' },
    { number: '02', title: 'Takeaway', copy: 'Order online or at the counter and collect it hot when it is ready.' },
    { number: '03', title: 'Delivery', copy: 'Order online for delivery and follow your order status while we cook.' },
  ];

  protected readonly loading = computed(() => {
    const status = this.catalogue.status();
    return status === 'idle' || status === 'loading';
  });

  protected readonly hasFeatured = computed(() => this.catalogue.products().some(product => product.featured));

  /** Featured dishes when the kitchen flags any; otherwise the first dishes of the live catalogue. */
  protected readonly highlight = computed(() => {
    const products = this.catalogue.products();
    const featured = products.filter(product => product.featured);
    return (featured.length ? featured : products).slice(0, 6);
  });
}
