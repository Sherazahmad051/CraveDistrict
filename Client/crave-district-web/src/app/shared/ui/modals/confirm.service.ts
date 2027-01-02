import { Injectable, signal } from '@angular/core';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
}

export interface ConfirmRequest extends Required<ConfirmOptions> {}

/**
 * Promise-based confirmation dialog used instead of window.confirm(). One dialog is rendered once by
 * the app shell; opening a new request resolves the previous one as cancelled.
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly current = signal<ConfirmRequest | null>(null);
  readonly request = this.current.asReadonly();
  private resolver: ((confirmed: boolean) => void) | null = null;

  confirm(options: ConfirmOptions): Promise<boolean> {
    this.resolver?.(false);
    return new Promise<boolean>(resolve => {
      this.resolver = resolve;
      this.current.set({
        confirmLabel: 'Confirm',
        cancelLabel: 'Cancel',
        tone: 'primary',
        ...options,
      });
    });
  }

  respond(confirmed: boolean): void {
    const resolver = this.resolver;
    this.resolver = null;
    this.current.set(null);
    resolver?.(confirmed);
  }
}
