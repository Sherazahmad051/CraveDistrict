import { Injectable, effect, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'crave-theme';

/**
 * Persists the user's colour-scheme preference and mirrors it onto
 * <html data-theme="..."> so component styles can opt into future themes.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly modeState = signal<ThemeMode>(this.readMode());
  readonly mode = this.modeState.asReadonly();

  constructor() {
    effect(() => this.apply(this.modeState()));
  }

  setMode(mode: ThemeMode): void {
    this.modeState.set(mode);
    try { localStorage.setItem(STORAGE_KEY, mode); } catch { /* storage unavailable */ }
  }

  toggle(): void {
    this.setMode(this.resolved() === 'dark' ? 'light' : 'dark');
  }

  private readMode(): ThemeMode {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return value === 'dark' || value === 'system' ? value : 'light';
    } catch {
      return 'light';
    }
  }

  private resolved(): 'light' | 'dark' {
    const mode = this.modeState();
    if (mode !== 'system') return mode;
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  private apply(mode: ThemeMode): void {
    if (typeof document === 'undefined') return;
    const resolved = mode === 'system' ? this.resolved() : mode;
    document.documentElement.dataset['theme'] = resolved;
    document.documentElement.style.colorScheme = resolved;
  }
}
