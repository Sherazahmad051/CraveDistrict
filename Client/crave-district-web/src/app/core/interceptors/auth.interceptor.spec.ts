import {
  HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiUrl } from '../configuration/app-config';
import { AuthStore } from '../auth/auth.store';
import { NotificationService } from '../services/notification.service';
import { authInterceptor } from './auth.interceptor';
import { errorInterceptor } from './error.interceptor';

const ROLE_CLAIM = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
const ORDERS = apiUrl('/api/v1/orders');
const USERS = apiUrl('/api/v1/admin/users');
const REFRESH = apiUrl('/api/v1/auth/refresh');
const LOGIN = apiUrl('/api/v1/auth/login');

function base64Url(value: string): string {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function tokenFor(roles: string[], nonce = 'n'): string {
  const payload = {
    sub: 'user-1', jti: nonce, [ROLE_CLAIM]: roles, exp: Math.floor(Date.now() / 1000) + 1800,
  };
  return `${base64Url('{"alg":"HS256","typ":"JWT"}')}.${base64Url(JSON.stringify(payload))}.signature`;
}

function unauthorized() {
  return { status: 401, statusText: 'Unauthorized' };
}

describe('authInterceptor + errorInterceptor', () => {
  let http: HttpTestingController;
  let client: HttpClient;
  let store: AuthStore;
  let notifications: NotificationService;
  let router: { url: string; navigateByUrl: ReturnType<typeof vi.fn<(url: string) => Promise<boolean>>> };

  beforeEach(() => {
    router = { url: '/pos/billing', navigateByUrl: vi.fn<(url: string) => Promise<boolean>>(() => Promise.resolve(true)) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
    store = TestBed.inject(AuthStore);
    notifications = TestBed.inject(NotificationService);
  });

  afterEach(() => http.verify());

  it('attaches the bearer token to API requests only, never to auth endpoints or foreign URLs', () => {
    const jwt = tokenFor(['Cashier']);
    store.setToken(jwt);

    client.get(ORDERS).subscribe();
    const orders = http.expectOne(ORDERS);
    expect(orders.request.headers.get('Authorization')).toBe(`Bearer ${jwt}`);
    orders.flush([]);

    client.post(LOGIN, { email: 'a@b.test', password: 'x' }).subscribe();
    const login = http.expectOne(LOGIN);
    expect(login.request.headers.has('Authorization')).toBe(false);
    login.flush({ accessToken: jwt });

    client.get('https://example.test/public.json').subscribe();
    const foreign = http.expectOne('https://example.test/public.json');
    expect(foreign.request.headers.has('Authorization')).toBe(false);
    foreign.flush({});
  });

  it('sends guest requests without a token and does not refresh or toast a 401', () => {
    let status = 0;
    client.get(ORDERS).subscribe({ error: (error: HttpErrorResponse) => { status = error.status; } });

    const request = http.expectOne(ORDERS);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({}, unauthorized());

    http.expectNone(REFRESH);
    expect(status).toBe(401);
    expect(notifications.items()).toEqual([]);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('refreshes once for concurrent 401s and retries every failed request with the new token', () => {
    const stale = tokenFor(['Administrator'], 'stale');
    const fresh = tokenFor(['Administrator'], 'fresh');
    store.setToken(stale);
    const results: unknown[] = [];

    client.get(ORDERS).subscribe(value => results.push(value));
    client.get(USERS).subscribe(value => results.push(value));
    const first = http.expectOne(ORDERS);
    const second = http.expectOne(USERS);
    expect(first.request.headers.get('Authorization')).toBe(`Bearer ${stale}`);
    expect(second.request.headers.get('Authorization')).toBe(`Bearer ${stale}`);
    first.flush({}, unauthorized());
    second.flush({}, unauthorized());

    // Both 401s share a single refresh call.
    const refresh = http.expectOne(REFRESH);
    expect(refresh.request.method).toBe('POST');
    expect(refresh.request.withCredentials).toBe(true);
    expect(refresh.request.headers.has('Authorization')).toBe(false);
    refresh.flush({ accessToken: fresh });

    const retried = http.match(request => request.headers.get('Authorization') === `Bearer ${fresh}`);
    expect(retried.map(request => request.request.url).sort()).toEqual([ORDERS, USERS].sort());
    for (const request of retried) {
      request.flush(request.request.url === ORDERS ? [{ id: 1 }] : [{ id: 'u1' }]);
    }

    expect(results).toEqual(expect.arrayContaining([[{ id: 1 }], [{ id: 'u1' }]]));
    expect(results).toHaveLength(2);
    expect(store.token()).toBe(fresh);
    expect(notifications.items()).toEqual([]);
  });

  it('ends the session with one notice when the refresh itself is rejected', () => {
    router.url = '/admin/users';
    store.setToken(tokenFor(['Administrator']));
    let received: HttpErrorResponse | undefined;

    client.get(USERS).subscribe({ error: (error: HttpErrorResponse) => { received = error; } });
    http.expectOne(USERS).flush({}, unauthorized());
    http.expectOne(REFRESH).flush({}, unauthorized());

    expect(received?.status).toBe(401);
    expect(store.token()).toBeNull();
    expect(notifications.items().map(item => item.message)).toEqual(['Your session has expired. Sign in again.']);
    expect(router.navigateByUrl).toHaveBeenCalledTimes(1);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/admin/login');
  });

  it('ends the session when the refreshed token is rejected as well', () => {
    store.setToken(tokenFor(['Cashier'], 'stale'));
    const fresh = tokenFor(['Cashier'], 'fresh');
    let received: HttpErrorResponse | undefined;

    client.get(ORDERS).subscribe({ error: (error: HttpErrorResponse) => { received = error; } });
    http.expectOne(ORDERS).flush({}, unauthorized());
    http.expectOne(REFRESH).flush({ accessToken: fresh });
    const retry = http.expectOne(ORDERS);
    expect(retry.request.headers.get('Authorization')).toBe(`Bearer ${fresh}`);
    retry.flush({}, unauthorized());

    expect(received?.status).toBe(401);
    expect(store.token()).toBeNull();
    expect(notifications.items().map(item => item.message)).toEqual(['Your session has expired. Sign in again.']);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/pos/login');
  });

  it('keeps the session and surfaces the original 401 when the refresh fails transiently', () => {
    const jwt = tokenFor(['Cashier']);
    store.setToken(jwt);
    let received: HttpErrorResponse | undefined;

    client.get(ORDERS).subscribe({ error: (error: HttpErrorResponse) => { received = error; } });
    http.expectOne(ORDERS).flush({}, unauthorized());
    http.expectOne(REFRESH).error(new ProgressEvent('error'));

    expect(received?.status).toBe(401);
    expect(store.token()).toBe(jwt);
    expect(notifications.items()).toEqual([]);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('does not refresh or clear the session on a 403', () => {
    const jwt = tokenFor(['Cashier']);
    store.setToken(jwt);
    let status = 0;

    client.get(USERS).subscribe({ error: (error: HttpErrorResponse) => { status = error.status; } });
    http.expectOne(USERS).flush({}, { status: 403, statusText: 'Forbidden' });

    http.expectNone(REFRESH);
    expect(status).toBe(403);
    expect(store.token()).toBe(jwt);
    expect(notifications.items().map(item => item.message)).toEqual(['You do not have permission to do that.']);
  });

  it('toasts server and network failures on normal API requests', () => {
    client.get(ORDERS).subscribe({ error: () => undefined });
    http.expectOne(ORDERS).flush({}, { status: 500, statusText: 'Server Error' });
    expect(notifications.items().map(item => item.message)).toEqual(['Something went wrong on the server. Please try again.']);

    client.get(ORDERS).subscribe({ error: () => undefined });
    http.expectOne(ORDERS).error(new ProgressEvent('error'));
    expect(notifications.items().map(item => item.message)).toEqual([
      'Something went wrong on the server. Please try again.',
      'The server could not be reached. Check that the API is running.',
    ]);
    http.expectNone(REFRESH);
  });

  it('keeps failed logins inline: no refresh, no toast, no navigation', () => {
    let status = 0;
    client.post(LOGIN, { email: 'a@b.test', password: 'wrong' }).subscribe({
      error: (error: HttpErrorResponse) => { status = error.status; },
    });
    http.expectOne(LOGIN).flush({}, unauthorized());

    http.expectNone(REFRESH);
    expect(status).toBe(401);
    expect(notifications.items()).toEqual([]);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
});
