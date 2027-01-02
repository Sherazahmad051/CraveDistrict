import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SessionMenu } from '../../shared/ui/session-menu/session-menu';
import { ThemeToggle } from '../../shared/ui/theme-toggle/theme-toggle';
import { BRAND } from '../../shared/utilities/brand';
import type { NavLink } from '../../shared/utilities/navigation';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SessionMenu, ThemeToggle],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLayout {
  readonly links = input<NavLink[]>([]);
  protected readonly brand = BRAND;
}
