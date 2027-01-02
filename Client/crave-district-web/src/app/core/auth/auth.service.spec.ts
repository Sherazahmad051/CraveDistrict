import { HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiUrl } from '../configuration/app-config';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { errorInterceptor } from '../interceptors/error.interceptor';
import { NotificationService } from '../services/notification.service';
import { AuthService, loginUrlFor } from './auth.service';
import { AuthStore } from './auth.store';

const ROLE_CLAIM = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';

function base64Url(value: string): string {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function tokenFor(roles: string[], expiresInSeconds = 1800, nonce = 'n'): string {
  const payload = {
    sub: 'user-1',
    jti: nonce,
    stamp: 'stamp-1',
    [ROLE_CLAIM]: roles,
    exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
  };
  return `${base64Url('{"alg":"HS256","typ":"JWT"}')}.${base64Url(JSON.stringify(payload))}.signature`;
}

const LOGIN = apiUrl('/api/v1/auth/login');
const REFRESH = apiUrl('/api/v1/auth/refresh');
const LOGOUT = apiUrl('/api/v1/auth/logout');
const CHANGE_PASSWORD = apiUrl('/api/v1/auth/change-password');

describe('AuthService', () => {
  let http: HttpTestingController;
  let service: AuthService;
  let store: AuthStore;
  let notifications: NotificationService;
  let router: { url: string; navigateByUrl: ReturnType<typeof vi.fn<(url: string) => Promise<boolean>>> };

  beforeEach(() => {
    vi.useRealTimers();
    router = { url: '/pos/billing', navigateByUrl: vi.fn<(url: string) => Promise<boolean>>(() => Promise.resolve(true)) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(AuthService);
    store = TestBed.inject(AuthStore);
    notifications = TestBed.inject(NotificationService);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  it('signs in with credentials and stores the access token in memory', () => {
    const jwt = tokenFor(['Cashier']);
    let response: unknown;
    service.login('cashier@crave.test', 'Secret-2027!').subscribe(value => { response = value; });

    const request = http.expectOne(LOGIN);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.has('Authorization')).toBe(false);
    expect(request.request.body).toEqual({ email: 'cashier@crave.test', password: 'Secret-2027!' });
    request.flush({ accessToken: jwt });

    expect(response).toEqual({ accessToken: jwt });
    expect(service.token()).toBe(jwt);
    expect(service.isAuthenticated()).toBe(true);
  });

  it('restore resolves to null and stays silent when there is no refresh cookie', () => {
    let result: unknown = 'pending';
    service.restore().subscribe(value => { result = value; });

    const request = http.expectOne(REFRESH);
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({});
    request.flush({ title: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(result).toBeNull();
    expect(store.token()).toBeNull();
    expect(notifications.items()).toEqual([]);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('restore exchanges the refresh cookie for a fresh access token', () => {
    const jwt = tokenFor(['Administrator']);
    let result: unknown;
    service.restore().subscribe(value => { result = value; });

    http.expectOne(REFRESH).flush({ accessToken: jwt });

    expect(result).toEqual({ accessToken: jwt });
    expect(store.token()).toBe(jwt);
    expect(notifications.items()).toEqual([]);
  });

  it('restore keeps an in-memory session without calling the API', () => {
    const jwt = tokenFor(['Administrator']);
    store.setToken(jwt);
    let result: unknown;
    service.restore().subscribe(value => { result = value; });

    expect(result).toEqual({ accessToken: jwt });
    http.expectNone(REFRESH);
  });

  it('restore resolves to null when the API cannot be reached', () => {
    let result: unknown = 'pending';
    service.restore().subscribe(value => { result = value; });
    http.expectOne(REFRESH).error(new ProgressEvent('error'));

    expect(result).toBeNull();
    expect(store.token()).toBeNull();
    expect(notifications.items()).toEqual([]);
  });

  it('refresh shares one request between concurrent callers and starts fresh afterwards', () => {
    const first = tokenFor(['Cashier'], 1800, 'first');
    const second = tokenFor(['Cashier'], 1800, 'second');
    const received: string[] = [];
    service.refresh().subscribe(value => received.push(value.accessToken));
    service.refresh().subscribe(value => received.push(value.accessToken));

    const request = http.expectOne(REFRESH);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({ accessToken: first });

    expect(received).toEqual([first, first]);
    expect(store.token()).toBe(first);

    service.refresh().subscribe(value => received.push(value.accessToken));
    http.expectOne(REFRESH).flush({ accessToken: second });
    expect(received).toEqual([first, first, second]);
    expect(store.token()).toBe(second);
  });

  it('refresh leaves the session in place on a server error and lets the caller see it', () => {
    store.setToken(tokenFor(['Cashier']));
    let status = 0;
    service.refresh().subscribe({ error: (error: HttpErrorResponse) => { status = error.status; } });

    http.expectOne(REFRESH).flush(null, { status: 503, statusText: 'Service Unavailable' });

    expect(status).toBe(503);
    expect(store.token()).not.toBeNull();
    expect(notifications.items()).toEqual([]);
  });

  it('logout clears the session, revokes the server cookie and goes to the area login', () => {
    router.url = '/admin/users';
    store.setToken(tokenFor(['Administrator']));

    service.logout();

    expect(store.token()).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledTimes(1);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/admin/login');
    const request = http.expectOne(LOGOUT);
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('logout picks the login of the current area and can skip navigation', () => {
    router.url = '/kitchen/orders';
    store.setToken(tokenFor(['Kitchen']));
    service.logout();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/kitchen/login');
    http.expectOne(LOGOUT).flush(null, { status: 204, statusText: 'No Content' });

    router.navigateByUrl.mockClear();
    router.url = '/menu';
    store.setToken(tokenFor(['Cashier']));
    service.logout(false);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    http.expectOne(LOGOUT).flush(null, { status: 204, statusText: 'No Content' });

    service.logout();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/pos/login');
    http.expectOne(LOGOUT).flush(null, { status: 204, statusText: 'No Content' });
  });

  it('logout swallows network failures without a toast', () => {
    store.setToken(tokenFor(['Cashier']));

    service.logout();

    http.expectOne(LOGOUT).error(new ProgressEvent('error'));
    expect(store.token()).toBeNull();
    expect(notifications.items()).toEqual([]);
  });

  it('changePassword posts with the bearer token and clears the session on success', () => {
    const jwt = tokenFor(['Cashier']);
    store.setToken(jwt);
    let completed = false;
    service.changePassword('Old-Pass-2027!', 'New-Pass-2027!').subscribe({ complete: () => { completed = true; } });

    const request = http.expectOne(CHANGE_PASSWORD);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('Authorization')).toBe(`Bearer ${jwt}`);
    expect(request.request.body).toEqual({ currentPassword: 'Old-Pass-2027!', newPassword: 'New-Pass-2027!' });
    request.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
    expect(store.token()).toBeNull();
    expect(notifications.items()).toEqual([]);
  });

  it('changePassword keeps the session and stays quiet on a validation error', () => {
    store.setToken(tokenFor(['Cashier']));
    let detail: string | undefined;
    service.changePassword('wrong', 'New-Pass-2027!').subscribe({
      error: (error: HttpErrorResponse) => { detail = (error.error as { detail?: string }).detail; },
    });

    http.expectOne(CHANGE_PASSWORD).flush(
      { detail: 'Current password is incorrect.' }, { status: 400, statusText: 'Bad Request' });

    expect(detail).toBe('Current password is incorrect.');
    expect(store.token()).not.toBeNull();
    expect(notifications.items()).toEqual([]);
  });

  it('handleSessionExpired clears, notifies and redirects once even if called repeatedly', () => {
    router.url = '/kitchen/orders';
    store.setToken(tokenFor(['Kitchen']));

    service.handleSessionExpired();
    service.handleSessionExpired();

    expect(store.token()).toBeNull();
    expect(notifications.items().map(item => item.message)).toEqual(['Your session has expired. Sign in again.']);
    expect(notifications.items()[0].kind).toBe('error');
    expect(router.navigateByUrl).toHaveBeenCalledTimes(1);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/kitchen/login');
  });

  it('handleSessionExpired does nothing for a guest', () => {
    service.handleSessionExpired();

    expect(notifications.items()).toEqual([]);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('maps URLs to the login screen of their area', () => {
    expect(loginUrlFor('/admin/users')).toBe('/admin/login');
    expect(loginUrlFor('/admin')).toBe('/admin/login');
    expect(loginUrlFor('/kitchen/orders?station=grill')).toBe('/kitchen/login');
    expect(loginUrlFor('/pos/billing')).toBe('/pos/login');
    expect(loginUrlFor('/account/password')).toBe('/pos/login');
    expect(loginUrlFor('/menu#top')).toBe('/pos/login');
    expect(loginUrlFor('/administrator-notes')).toBe('/pos/login');
  });

  it('refreshes shortly before the access token expires', () => {
    vi.useFakeTimers();
    const initial = tokenFor(['Cashier'], 120, 'first');
    const rotated = tokenFor(['Cashier'], 1800, 'second');
    service.login('cashier@crave.test', 'Secret-2027!').subscribe();
    http.expectOne(LOGIN).flush({ accessToken: initial });

    vi.advanceTimersByTime(58_000);
    http.expectNone(REFRESH);
    vi.advanceTimersByTime(3_000);

    const refresh = http.expectOne(REFRESH);
    expect(refresh.request.headers.has('Authorization')).toBe(false);
    refresh.flush({ accessToken: rotated });

    expect(store.token()).toBe(rotated);
    expect(notifications.items()).toEqual([]);
  });

  it('refreshes halfway through short-lived tokens instead of in a tight loop', () => {
    vi.useFakeTimers();
    service.login('cashier@crave.test', 'Secret-2027!').subscribe();
    http.expectOne(LOGIN).flush({ accessToken: tokenFor(['Cashier'], 12, 'short') });

    vi.advanceTimersByTime(5_000);
    http.expectNone(REFRESH);
    vi.advanceTimersByTime(2_000);
    http.expectOne(REFRESH).flush({ accessToken: tokenFor(['Cashier'], 12, 'short-2') });

    vi.advanceTimersByTime(5_000);
    http.expectNone(REFRESH);
    vi.advanceTimersByTime(2_000);
    const second = tokenFor(['Cashier'], 1800, 'long');
    http.expectOne(REFRESH).flush({ accessToken: second });

    expect(store.token()).toBe(second);
  });

  it('ends the session when the proactive refresh is rejected', () => {
    vi.useFakeTimers();
    router.url = '/pos/orders';
    service.login('cashier@crave.test', 'Secret-2027!').subscribe();
    http.expectOne(LOGIN).flush({ accessToken: tokenFor(['Cashier'], 12, 'short') });

    vi.advanceTimersByTime(7_000);
    http.expectOne(REFRESH).flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(store.token()).toBeNull();
    expect(notifications.items().map(item => item.message)).toEqual(['Your session has expired. Sign in again.']);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/pos/login');
  });

  it('keeps the session and retries later when a proactive refresh fails transiently', () => {
    vi.useFakeTimers();
    const initial = tokenFor(['Cashier'], 12, 'short');
    service.login('cashier@crave.test', 'Secret-2027!').subscribe();
    http.expectOne(LOGIN).flush({ accessToken: initial });

    vi.advanceTimersByTime(7_000);
    http.expectOne(REFRESH).error(new ProgressEvent('error'));

    expect(store.token()).toBe(initial);
    expect(notifications.items()).toEqual([]);
    expect(router.navigateByUrl).not.toHaveBeenCalled();

    vi.advanceTimersByTime(30_000);
    const fresh = tokenFor(['Cashier'], 1800, 'fresh');
    http.expectOne(REFRESH).flush({ accessToken: fresh });
    expect(store.token()).toBe(fresh);
  });

  it('logout stops the proactive refresh timer', () => {
    vi.useFakeTimers();
    service.login('cashier@crave.test', 'Secret-2027!').subscribe();
    http.expectOne(LOGIN).flush({ accessToken: tokenFor(['Cashier'], 12, 'short') });

    service.logout();
    http.expectOne(LOGOUT).flush(null, { status: 204, statusText: 'No Content' });

    vi.advanceTimersByTime(120_000);
    http.expectNone(REFRESH);
  });
});
