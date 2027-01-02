import { Injectable, effect, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'crave-theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Persists the visitor's colour-scheme preference, follows the OS setting while the mode is
 * `system`, and mirrors the resolved theme onto <html data-theme="light|dark">.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly modeState = signal<ThemeMode>(this.readMode());
  private readonly systemDark = signal(this.prefersDark());
  private readonly resolvedState = signal<ResolvedTheme>('light');

  readonly mode = this.modeState.asReadonly();
  /** The theme actually in effect after resolving `system` against the OS preference. */
  readonly resolved = this.resolvedState.asReadonly();

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia(DARK_QUERY);
      const onChange = (event: MediaQueryListEvent) => this.systemDark.set(event.matches);
      if (typeof query.addEventListener === 'function') query.addEventListener('change', onChange);
      else if (typeof query.addListener === 'function') query.addListener(onChange);
    }
    effect(() => {
      const resolved: ResolvedTheme = this.modeState() === 'system'
        ? (this.systemDark() ? 'dark' : 'light')
        : this.modeState() as ResolvedTheme;
      this.resolvedState.set(resolved);
      this.apply(resolved);
    });
  }

  setMode(mode: ThemeMode): void {
    this.modeState.set(mode);
    try { localStorage.setItem(STORAGE_KEY, mode); } catch { /* storage unavailable */ }
  }

  toggle(): void {
    this.setMode(this.resolved() === 'dark' ? 'light' : 'dark');
  }

  private prefersDark(): boolean {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia(DARK_QUERY).matches;
  }

  private readMode(): ThemeMode {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return value === 'dark' || value === 'system' ? value : 'light';
    } catch {
      return 'light';
    }
  }

  private apply(resolved: ResolvedTheme): void {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset['theme'] = resolved;
    document.documentElement.style.colorScheme = resolved;
  }
}
