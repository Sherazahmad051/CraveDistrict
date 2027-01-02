import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { APP_CONFIG, apiUrl } from '../../../core/configuration/app-config';
import { SignalRService } from '../../../core/realtime/signalr.service';
import { Badge } from '../../../shared/ui/badges/badge';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { ErrorState } from '../../../shared/ui/states/error-state';
import { OrderApi } from '../../orders/order-api';
import type { KitchenTicket } from '../kitchen.models';
import { KitchenOrderDetails } from '../order-details/order-details';
import { kitchenStatusLabel, nextKitchenStatus } from '../preparation-status/preparation-status';

const SOUND_KEY = 'crave-kitchen-sound';

const COLUMNS = [
  { status: 'Confirmed', empty: 'No new tickets.' },
  { status: 'Preparing', empty: 'Nothing on the line.' },
  { status: 'Ready', empty: 'Nothing waiting.' },
] as const;

function readSoundPreference(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Kitchen display: New / Preparing / Ready columns fed by the kitchen endpoint and kept fresh by
 * SignalR. Shows a live/reconnect notice, column counts and empty states, guards one status
 * update at a time, and can optionally beep (generated with Web Audio, no audio files) when a
 * ticket that needs cooking arrives.
 */
@Component({
  selector: 'app-order-board',
  imports: [KitchenOrderDetails, Badge, ButtonDirective, ErrorState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-3 sm:p-4 lg:p-6">
      <header class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="text-3xl font-bold sm:text-4xl">Kitchen orders</h1>
          <p class="mt-1 text-sm cd-muted">Start a ticket when you begin cooking, then mark it ready.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <app-badge [tone]="live() ? 'success' : 'warning'">{{ live() ? 'Live' : 'Not live' }}</app-badge>
          <span class="cd-sr-only" role="status">{{ live() ? 'Live updates connected.' : 'Live updates disconnected.' }}</span>
          <button type="button" appButton [variant]="soundEnabled() ? 'primary' : 'secondary'"
                  [attr.aria-pressed]="soundEnabled()" (click)="toggleSound()">
            {{ soundEnabled() ? 'Sound on' : 'Sound off' }}
          </button>
          <button type="button" appButton variant="secondary" [disabled]="orders.isLoading()" (click)="orders.reload()">
            {{ orders.isLoading() ? 'Refreshing...' : 'Refresh' }}
          </button>
        </div>
      </header>

      @if (!live()) {
        <p class="mt-3 rounded-xl bg-warning-bg px-4 py-3 text-sm font-medium text-warning-ink" role="status">
          Not live — new orders will not appear automatically. Press Refresh to reload the board.
        </p>
      }

      @if (message()) {
        <p class="mt-3 rounded-xl bg-danger-bg px-4 py-3 text-sm font-medium text-danger-ink" role="alert">{{ message() }}</p>
      }

      @if (orders.isLoading() && !orders.hasValue()) {
        <p class="cd-sr-only" role="status">Loading kitchen orders...</p>
        <div class="mt-4 grid gap-4 md:grid-cols-3" aria-hidden="true">
          @for (n of [1, 2, 3]; track n) {
            <div class="space-y-3">
              <div class="cd-skeleton h-10 w-40"></div>
              <div class="cd-skeleton h-44"></div>
            </div>
          }
        </div>
      } @else if (orders.error() && !orders.hasValue()) {
        <div class="mt-4">
          <app-error-state title="Could not load orders. Sign in again."
                           message="Check your connection and press Try again. If you were signed out, sign in again."
                           (retry)="orders.reload()" />
        </div>
      } @else {
        @if (orders.error()) {
          <div class="mt-4">
            <app-error-state title="The board could not be refreshed" message="Showing the last loaded tickets."
                             (retry)="orders.reload()" />
          </div>
        }

        <div class="mt-4 grid gap-4 md:grid-cols-3">
          @for (group of grouped(); track group.status) {
            <section class="min-w-0 rounded-2xl border border-line bg-surface-2 p-3"
                     [attr.aria-labelledby]="'kitchen-col-' + group.status">
              <h2 [id]="'kitchen-col-' + group.status" class="flex items-center justify-between gap-2 px-1 text-2xl font-bold">
                <span>{{ group.title }}</span>
                <span class="rounded-full bg-panel px-3 py-1 font-sans text-base font-bold tabular-nums text-on-panel">
                  {{ group.tickets.length }}<span class="cd-sr-only"> tickets</span>
                </span>
              </h2>
              <div class="mt-3 space-y-3">
                @for (o of group.tickets; track o.number) {
                  <app-kitchen-order-details [ticket]="o" [ageMinutes]="minutes(o)"
                                             [busy]="busyNumber() === o.number" [locked]="busyNumber() !== null"
                                             (advance)="advance(o)" />
                } @empty {
                  <p class="rounded-xl border border-dashed border-line-strong px-4 py-8 text-center text-sm cd-muted">
                    {{ group.empty }}
                  </p>
                }
              </div>
            </section>
          }
        </div>
      }
    </div>
  `,
})
export class OrderBoard {
  private readonly api = inject(OrderApi);
  private readonly realtime = inject(SignalRService);
  protected readonly orders = httpResource<KitchenTicket[]>(() => apiUrl('/api/v1/kitchen/orders'));
  protected readonly live = this.realtime.connected;
  protected readonly message = signal('');
  protected readonly busyNumber = signal<string | null>(null);
  protected readonly soundEnabled = signal(readSoundPreference());
  private readonly now = signal(Date.now());
  private known = new Set<string>();
  private primed = false;
  private audio: AudioContext | null = null;

  protected readonly grouped = computed(() => {
    const list = this.orders.value() ?? [];
    return COLUMNS.map(column => ({
      status: column.status,
      title: kitchenStatusLabel(column.status),
      empty: column.empty,
      tickets: list.filter(ticket => ticket.status === column.status),
    }));
  });

  constructor() {
    const unsubscribe = this.realtime.subscribe(() => this.orders.reload());
    const timer = setInterval(() => this.now.set(Date.now()), APP_CONFIG.kitchenClockTickMs);

    // Beep only for tickets that were not on the board at the previous load and still need cooking.
    // The first load only primes the list, so existing tickets never trigger a sound on sign-in.
    effect(() => {
      // Reading `.value()` while the resource is in an error state throws, so only read loaded lists.
      if (!this.orders.hasValue()) return;
      const list = this.orders.value();
      if (!list) return;
      const unseen = list.filter(ticket => !this.known.has(ticket.number));
      this.known = new Set(list.map(ticket => ticket.number));
      if (!this.primed) {
        this.primed = true;
        return;
      }
      const needsCooking = unseen.some(ticket => ticket.status === 'Confirmed' || ticket.status === 'Preparing');
      if (needsCooking && this.soundEnabled()) this.beep();
    });

    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      unsubscribe();
      const audio = this.audio;
      this.audio = null;
      if (audio && audio.state !== 'closed') void audio.close().catch(() => undefined);
    });
  }

  protected minutes(ticket: KitchenTicket): number {
    return Math.max(0, Math.floor((this.now() - Date.parse(ticket.createdAt)) / 60_000));
  }

  protected advance(ticket: KitchenTicket): void {
    const next = nextKitchenStatus(ticket.status);
    if (!next || this.busyNumber() !== null) return;
    this.busyNumber.set(ticket.number);
    this.message.set('');
    this.api.updateStatus(ticket.number, next).subscribe({
      next: () => {
        this.busyNumber.set(null);
        this.orders.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.busyNumber.set(null);
        this.message.set(
          error.status === 401
            ? 'Session expired. Sign in again.'
            : error.error?.detail ?? 'The ticket could not be updated. Try again.',
        );
        this.orders.reload();
      },
    });
  }

  protected toggleSound(): void {
    const next = !this.soundEnabled();
    this.soundEnabled.set(next);
    try {
      localStorage.setItem(SOUND_KEY, next ? '1' : '0');
    } catch {
      // Storage can be blocked; the toggle still works for this visit.
    }
    if (next) {
      this.ensureAudio();
      this.beep();
    }
  }

  private ensureAudio(): void {
    if (this.audio) {
      if (this.audio.state === 'suspended') void this.audio.resume().catch(() => undefined);
      return;
    }
    try {
      const Ctor = window.AudioContext
        ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) this.audio = new Ctor();
    } catch {
      this.audio = null;
    }
  }

  /** Short generated two-tone chime; silently skipped when the browser blocks audio. */
  private beep(): void {
    const audio = this.audio;
    if (!audio) return;
    try {
      if (audio.state === 'suspended') void audio.resume().catch(() => undefined);
      const start = audio.currentTime;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, start);
      oscillator.frequency.setValueAtTime(1175, start + 0.16);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.15, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.38);
    } catch {
      // Audio unavailable; the board still updates visually.
    }
  }
}
