import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';

@Component({
  selector: 'app-not-found',
  imports: [ButtonDirective, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-2xl px-4 py-20 text-center">
      <p class="font-display text-6xl font-bold text-ember" aria-hidden="true">404</p>
      <h1 class="mt-2 text-4xl font-bold">Page Not Found</h1>
      <p class="mt-3 cd-muted">The page you were looking for is not on the menu.</p>
      <a routerLink="/" appButton variant="primary" size="lg" class="mt-6">Back to home</a>
    </section>
  `,
})
export class NotFound {}
