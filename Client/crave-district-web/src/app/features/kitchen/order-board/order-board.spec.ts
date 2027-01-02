import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiUrl } from '../../../core/configuration/app-config';
import { SignalRService } from '../../../core/realtime/signalr.service';
import type { KitchenTicket } from '../kitchen.models';
import { OrderBoard } from './order-board';

const BOARD_URL = apiUrl('/api/v1/kitchen/orders');
const NOW = Date.now();

function minutesAgo(minutes: number): string {
  return new Date(NOW - minutes * 60_000).toISOString();
}

const newTicket: KitchenTicket = {
  number: 'CD-270102-0001', status: 'Confirmed', type: 'Takeaway', tableNumber: null, createdAt: minutesAgo(5),
  items: [{ name: 'Zinger Burger', variant: 'Regular', addons: 'Extra Cheese', quantity: 2 }],
};
const cookingTicket: KitchenTicket = {
  number: 'CD-270102-0002', status: 'Preparing', type: 'DineIn', tableNumber: '7', createdAt: minutesAgo(20),
  items: [{ name: 'Zinger Burger', variant: 'Large', addons: '', quantity: 1 }],
};
const readyTicket: KitchenTicket = {
  number: 'CD-270102-0003', status: 'Ready', type: 'Takeaway', tableNumber: null, createdAt: minutesAgo(2),
  items: [{ name: 'Cola', variant: 'Regular', addons: '', quantity: 1 }],
};

describe('OrderBoard (kitchen display)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<OrderBoard>;
  let connected: ReturnType<typeof signal<boolean>>;
  let notify: () => void;
  const unsubscribe = vi.fn();

  beforeEach(() => {
    connected = signal(false);
    notify = () => undefined;
    unsubscribe.mockClear();
    localStorage.removeItem('crave-kitchen-sound');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [OrderBoard],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: SignalRService,
          useValue: {
            connected,
            subscribe: (handler: () => void) => {
              notify = handler;
              return unsubscribe;
            },
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(OrderBoard);
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  function text(): string {
    return (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
  }

  function buttons(): HTMLButtonElement[] {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'));
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return buttons().find(button => button.textContent?.replace(/\s+/g, ' ').trim() === label);
  }

  function sections(): HTMLElement[] {
    return Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('section'));
  }

  async function load(tickets: KitchenTicket[]): Promise<void> {
    fixture.detectChanges();
    http.expectOne(BOARD_URL).flush(tickets);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('shows loading skeletons, then three columns with counts, tickets and prepared actions', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cd-skeleton')).not.toBeNull();

    http.expectOne(BOARD_URL).flush([newTicket, cookingTicket, readyTicket]);
    await fixture.whenStable();
    fixture.detectChanges();

    const [newColumn, preparingColumn, readyColumn] = sections();
    expect(sections()).toHaveLength(3);

    expect(newColumn.querySelector('h2')!.textContent).toContain('New');
    expect(newColumn.querySelector('h2')!.textContent).toContain('1');
    expect(newColumn.textContent).toContain('CD-270102-0001');
    expect(newColumn.textContent).toContain('Takeaway');
    expect(newColumn.textContent).toContain('2×');
    expect(newColumn.textContent).toContain('Zinger Burger');
    expect(newColumn.textContent).toContain('(Regular)');
    expect(newColumn.textContent).toContain('+ Extra Cheese');
    expect(newColumn.textContent).toContain('5 min');
    expect(newColumn.querySelector('article')!.className).toContain('border-line');
    expect(Array.from(newColumn.querySelectorAll('button')).map(b => b.textContent?.trim())).toEqual(['Start preparing']);

    expect(preparingColumn.querySelector('h2')!.textContent).toContain('Preparing');
    expect(preparingColumn.textContent).toContain('Dine-in · Table 7');
    expect(preparingColumn.textContent).toContain('20 min');
    expect(preparingColumn.querySelector('article')!.className).toContain('border-ember');
    expect(Array.from(preparingColumn.querySelectorAll('button')).map(b => b.textContent?.trim())).toEqual(['Mark ready']);

    expect(readyColumn.querySelector('h2')!.textContent).toContain('Ready');
    expect(readyColumn.textContent).toContain('Ready for pickup or hand-off.');
    expect(readyColumn.querySelectorAll('button')).toHaveLength(0);
  });

  it('shows empty placeholders in columns without tickets', async () => {
    await load([newTicket]);
    expect(text()).toContain('Nothing on the line.');
    expect(text()).toContain('Nothing waiting.');
    expect(text()).not.toContain('No new tickets.');
  });

  it('shows a Live badge when connected and a reconnect notice when not live', async () => {
    connected.set(false);
    await load([]);
    expect(text()).toContain('Not live');
    expect(text()).toContain('new orders will not appear automatically.');
    expect(text()).toContain('Live updates disconnected.');

    connected.set(true);
    fixture.detectChanges();
    expect(text()).toContain('Live updates connected.');
    expect(text()).not.toContain('new orders will not appear automatically.');
    expect(text()).not.toContain('Not live');
  });

  it('shows a retryable error state when the board fails to load', async () => {
    fixture.detectChanges();
    http.expectOne(BOARD_URL).flush({}, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Could not load orders. Sign in again.');
    (alert.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(BOARD_URL).flush([newTicket]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('CD-270102-0001');
  });

  it('advances one ticket at a time, locks the other actions and reloads after success', async () => {
    await load([newTicket, cookingTicket]);

    findButton('Start preparing')!.click();
    fixture.detectChanges();

    const request = http.expectOne(apiUrl('/api/v1/orders/CD-270102-0001/status/Preparing'));
    expect(request.request.method).toBe('POST');

    const saving = findButton('Saving...')!;
    expect(saving.disabled).toBe(true);
    expect(saving.getAttribute('aria-busy')).toBe('true');
    const other = findButton('Mark ready')!;
    expect(other.disabled).toBe(true);

    // Repeated taps while the update is in flight are ignored.
    saving.click();
    other.click();
    http.expectNone(apiUrl('/api/v1/orders/CD-270102-0001/status/Preparing'));
    http.expectNone(apiUrl('/api/v1/orders/CD-270102-0002/status/Ready'));

    request.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    http.expectOne(BOARD_URL).flush([{ ...newTicket, status: 'Preparing' }, cookingTicket]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(findButton('Saving...')).toBeUndefined();
    expect(findButton('Start preparing')).toBeUndefined();
    expect(findButton('Mark ready')!.disabled).toBe(false);
    expect(sections()[1].querySelector('h2')!.textContent).toContain('2');
  });

  it('shows the server detail when an update fails and reloads the board', async () => {
    await load([newTicket]);

    findButton('Start preparing')!.click();
    fixture.detectChanges();
    http.expectOne(apiUrl('/api/v1/orders/CD-270102-0001/status/Preparing'))
      .flush({ detail: 'Cannot change Ready to Preparing.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Cannot change Ready to Preparing.');
    http.expectOne(BOARD_URL).flush([newTicket]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(findButton('Start preparing')!.disabled).toBe(false);
  });

  it('toggles the opt-in new-order sound, remembers it and reloads on a SignalR push', async () => {
    await load([newTicket]);

    const toggle = findButton('Sound off')!;
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    toggle.click();
    fixture.detectChanges();

    expect(localStorage.getItem('crave-kitchen-sound')).toBe('1');
    const on = findButton('Sound on')!;
    expect(on.getAttribute('aria-pressed')).toBe('true');

    notify();
    fixture.detectChanges();
    const pushed: KitchenTicket = { ...newTicket, number: 'CD-270102-0009' };
    http.expectOne(BOARD_URL).flush([newTicket, pushed]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('CD-270102-0009');

    findButton('Sound on')!.click();
    fixture.detectChanges();
    expect(localStorage.getItem('crave-kitchen-sound')).toBe('0');
    expect(findButton('Sound off')).toBeDefined();
  });

  it('unsubscribes from realtime updates when the board is closed', async () => {
    await load([]);
    fixture.destroy();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});
