import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Original flame-and-spark emblem used in the brand story and footer/header signatures. */
@Component({
  selector: 'app-brand-mark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 64 64" [attr.width]="size()" [attr.height]="size()" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="16" fill="#16110F"/>
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="15.25" fill="none" stroke="#F5B82E" stroke-opacity="0.35" stroke-width="1.5"/>
      <path d="M32 9c2.6 7.3 12.6 11.4 12.6 23.4C44.6 43.6 39 51 32 55c-7-4-12.6-11.4-12.6-22.6C19.4 25 25 21.6 26.4 15c2.8 2.2 4.4 4.6 5.6 7.2C32.8 17.6 32 13 32 9Z" fill="#D7352A"/>
      <path d="M32 30c1.5 4 6 6 6 11.2 0 4.5-2.6 8-6 10-3.4-2-6-5.5-6-10C26 36 30.5 34 32 30Z" fill="#F5B82E"/>
      <circle cx="32" cy="45" r="2.6" fill="#FFF6E9"/>
    </svg>
  `,
  host: { class: 'inline-block leading-none' },
})
export class BrandMark {
  readonly size = input(40);
}
