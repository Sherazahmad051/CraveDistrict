import { Injectable, inject, signal } from '@angular/core';
import { HubConnection, HubConnectionBuilder } from '@microsoft/signalr';
import { AuthStore } from '../auth/auth.store';
import { hubUrl } from '../configuration/app-config';

/**
 * Owns the shared SignalR connection to the order hub. Components subscribe
 * with a reload callback; the connection starts with the first subscriber and
 * stops after the last one leaves.
 */
@Injectable({ providedIn: 'root' })
export class SignalRService {
  private readonly auth = inject(AuthStore);
  private readonly handlers = new Set<() => void>();
  private connection: HubConnection | null = null;

  readonly connected = signal(false);

  subscribe(handler: () => void): () => void {
    this.handlers.add(handler);
    if (!this.connection) this.open('/hubs/orders');
    return () => this.removeHandler(handler);
  }

  disconnect(): void {
    const hub = this.connection;
    this.connection = null;
    this.connected.set(false);
    if (hub) void hub.stop().catch(() => undefined);
  }

  private open(path: string): void {
    const hub = new HubConnectionBuilder()
      .withUrl(hubUrl(path), { accessTokenFactory: () => this.auth.token() ?? '' })
      .withAutomaticReconnect()
      .build();
    this.connection = hub;

    const notify = () => this.handlers.forEach(handler => handler());
    hub.on('OrdersChanged', notify);
    hub.onreconnecting(() => {
      if (this.connection === hub) this.connected.set(false);
    });
    hub.onreconnected(() => {
      if (this.connection !== hub) return;
      this.connected.set(true);
      notify();
    });
    hub.onclose(() => {
      if (this.connection === hub) this.connected.set(false);
    });

    void hub.start()
      .then(() => {
        if (this.connection !== hub) {
          void hub.stop().catch(() => undefined);
          return;
        }
        this.connected.set(true);
        notify();
      })
      .catch(() => {
        if (this.connection === hub) this.connected.set(false);
      });
  }

  private removeHandler(handler: () => void): void {
    this.handlers.delete(handler);
    if (this.handlers.size === 0) this.disconnect();
  }
}
