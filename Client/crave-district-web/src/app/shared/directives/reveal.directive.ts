import { AfterViewInit, Directive, ElementRef, OnDestroy, inject, input } from '@angular/core';

/**
 * Reveals an element once it scrolls into view by toggling `cd-reveal-visible` (defined in
 * styles.css). Motion only applies when the visitor has not asked for reduced motion; when
 * IntersectionObserver is unavailable the content is shown immediately.
 */
@Directive({
  selector: '[appReveal]',
})
export class RevealDirective implements AfterViewInit, OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Optional delay in milliseconds, used to stagger items inside a section. */
  readonly delay = input(0, { alias: 'appRevealDelay' });
  private observer: IntersectionObserver | null = null;

  ngAfterViewInit(): void {
    const element = this.host.nativeElement;
    const reducedMotion = typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      element.classList.add('cd-reveal', 'cd-reveal-visible');
      return;
    }

    element.classList.add('cd-reveal');
    if (this.delay() > 0) element.style.setProperty('--cd-reveal-delay', `${this.delay()}ms`);

    this.observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        element.classList.add('cd-reveal-visible');
        this.observer?.disconnect();
        this.observer = null;
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    this.observer.observe(element);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.observer = null;
  }
}
