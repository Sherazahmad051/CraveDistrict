import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { SessionMenu } from '../../shared/ui/session-menu/session-menu';
import { ThemeToggle } from '../../shared/ui/theme-toggle/theme-toggle';
import { BRAND } from '../../shared/utilities/brand';
import type { NavLink } from '../../shared/utilities/navigation';
import { CartStore } from '../../features/storefront/cart/cart.store';

@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SessionMenu, ThemeToggle, DecimalPipe],
  templateUrl: './public-layout.html',
  styleUrl: './public-layout.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicLayout {
  readonly links = input<NavLink[]>([]);
  protected readonly brand = BRAND;
  protected readonly cart = inject(CartStore);
  private readonly router = inject(Router);

  /** Sticky mobile cart bar is hidden on the cart and checkout screens themselves. */
  protected readonly showCartBar = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(event => !event.urlAfterRedirects.startsWith('/cart') && !event.urlAfterRedirects.startsWith('/checkout')),
    ),
    { initialValue: !this.router.url.startsWith('/cart') && !this.router.url.startsWith('/checkout') },
  );
}
