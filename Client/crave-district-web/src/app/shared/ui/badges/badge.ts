import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type BadgeTone = 'neutral' | 'brand' | 'dark' | 'success' | 'warning' | 'danger' | 'info';

/** Small status pill. Colours meet 4.5:1 against their own background in both themes. */
@Component({
  selector: 'app-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="classes()"><ng-content /></span>`,
})
export class Badge {
  readonly tone = input<BadgeTone>('neutral');

  protected readonly classes = computed(() => {
    const base = 'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap';
    const tones: Record<BadgeTone, string> = {
      neutral: 'bg-surface-2 text-ink',
      brand: 'bg-mustard text-charcoal',
      dark: 'bg-panel text-on-panel',
      success: 'bg-success-bg text-success-ink',
      warning: 'bg-warning-bg text-warning-ink',
      danger: 'bg-danger-bg text-danger-ink',
      info: 'bg-info-bg text-info-ink',
    };
    return `${base} ${tones[this.tone()]}`;
  });
}
