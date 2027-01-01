import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BRAND } from '../../shared/utilities/brand';
import type { NavLink } from '../../shared/utilities/navigation';

@Component({
  selector: 'app-pos-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './pos-layout.html',
  styleUrl: './pos-layout.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PosLayout {
  readonly links = input<NavLink[]>([]);
  protected readonly brand = BRAND;
}
