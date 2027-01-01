import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Public self-registration is intentionally not offered: staff accounts are
 * created by an Administrator under Admin > Users. This screen explains that
 * rule and is ready to become the registration form if the API adds one.
 */
@Component({
  selector: 'app-register',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-lg space-y-4 px-4 py-12">
      <h1 class="text-4xl font-bold">Staff accounts</h1>
      <p>Public registration is not available. Ask an administrator to create your staff account in Admin &gt; Users.</p>
      <a routerLink="/pos/login" class="inline-block rounded-full bg-ember px-6 py-3 font-semibold text-white">Staff sign in</a>
    </section>
  `,
})
export class Register {}
