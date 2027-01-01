import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BRAND } from '../../shared/utilities/brand';
import type { NavLink } from '../../shared/utilities/navigation';

@Component({
  selector: 'app-kitchen-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './kitchen-layout.html',
  styleUrl: './kitchen-layout.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KitchenLayout {
  readonly links = input<NavLink[]>([]);
  protected readonly brand = BRAND;
}
