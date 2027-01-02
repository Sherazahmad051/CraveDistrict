import { Directive, computed, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'brand' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

/**
 * Shared button look for native <button> and <a> elements. Native elements keep their keyboard,
 * disabled and form behaviour; this directive only supplies the design-system classes.
 */
@Directive({
  selector: 'button[appButton], a[appButton]',
  host: {
    '[class]': 'classes()',
  },
})
export class ButtonDirective {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  readonly block = input(false);

  protected readonly classes = computed(() => {
    const base = 'inline-flex items-center justify-center gap-2 rounded-full font-semibold leading-tight '
      + 'transition-colors duration-150 select-none '
      + 'disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50';
    const sizes: Record<ButtonSize, string> = {
      sm: 'min-h-9 px-3.5 text-sm',
      md: 'min-h-11 px-5 text-sm',
      lg: 'min-h-13 px-6 text-base',
    };
    const variants: Record<ButtonVariant, string> = {
      primary: 'bg-ember text-white hover:bg-ember-strong',
      brand: 'bg-mustard text-charcoal hover:bg-mustard-strong',
      secondary: 'border border-line-strong bg-surface text-ink hover:bg-surface-2',
      ghost: 'text-ink hover:bg-surface-2',
      danger: 'bg-danger-fill text-white hover:opacity-90',
    };
    return [base, sizes[this.size()], variants[this.variant()], this.block() ? 'w-full' : ''].join(' ');
  });
}
