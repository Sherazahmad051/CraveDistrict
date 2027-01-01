import { Injectable, signal } from '@angular/core';

export type NotificationKind = 'success' | 'error' | 'info' | 'warning';

export interface AppNotification {
  id: number;
  kind: NotificationKind;
  message: string;
}

/** Small signal-based toast queue rendered once by the app shell. */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private nextId = 0;
  readonly items = signal<AppNotification[]>([]);

  notify(kind: NotificationKind, message: string, durationMs = kind === 'error' ? 7000 : 4500): void {
    const item: AppNotification = { id: ++this.nextId, kind, message };
    this.items.update(items => [...items.slice(-3), item]);
    if (durationMs > 0) setTimeout(() => this.dismiss(item.id), durationMs);
  }

  success(message: string): void {
    this.notify('success', message);
  }

  error(message: string): void {
    this.notify('error', message);
  }

  info(message: string): void {
    this.notify('info', message);
  }

  warning(message: string): void {
    this.notify('warning', message);
  }

  dismiss(id: number): void {
    this.items.update(items => items.filter(item => item.id !== id));
  }
}
