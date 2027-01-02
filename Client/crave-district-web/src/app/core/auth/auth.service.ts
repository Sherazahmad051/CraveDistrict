import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, OnDestroy, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  Observable, Subscription, catchError, finalize, of, shareReplay, tap, timer,
} from 'rxjs';
import { AuthStore } from './auth.store';
import { apiUrl } from '../configuration/app-config';
import { NotificationService } from '../services/notification.service';

export interface LoginResponse {
  accessToken: string;
}

/** Endpoints that authenticate with credentials in the body or the refresh cookie, never a bearer token. */
const AUTH_PATHS = ['/auth/login', '/auth/refresh', '/auth/logout'] as const;

/** Refresh this long before the access token expires, so in-flight requests never see an expired token. */
const REFRESH_LEAD_MS = 60_000;

/** Shortest wait before a timer-driven refresh (used when the token is already overdue). */
const MIN_REFRESH_DELAY_MS = 1_000;

/** Retry delay after a transient refresh failure (network or 5xx), keeping the session alive. */
const TRANSIENT_RETRY_MS = 30_000;

/** True for the login, refresh and logout endpoints (no bearer token, no generic error toast). */
export function isAuthEndpoint(url: string): boolean {
  const path = url.split('?')[0];
  return AUTH_PATHS.some(suffix => path.endsWith(suffix));
}

/** Login screen that belongs to the area of the given URL: admin and kitchen keep their own login. */
export function loginUrlFor(url: string): string {
  const path = url.split('?')[0].split('#')[0];
  if (path === '/admin' || path.startsWith('/admin/')) return '/admin/login';
  if (path === '/kitchen' || path.startsWith('/kitchen/')) return '/kitchen/login';
  return '/pos/login';
}

/**
 * Owns the access-token lifecycle: login, silent restore through the HttpOnly refresh cookie,
 * single-flight refresh (also used by the auth interceptor on 401), proactive refresh shortly before
 * expiry, logout and session-expiry handling. Access tokens live only in memory (AuthStore); the
 * refresh token only ever lives in the API's HttpOnly cookie.
 */
@Injectable({ providedIn: 'root' })
export class AuthService implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly store = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  private refreshInFlight: Observable<LoginResponse> | null = null;
  private refreshTimer: Subscription | null = null;

  readonly token = this.store.token;
  readonly roles = this.store.roles;
  readonly isAuthenticated = this.store.isAuthenticated;

  login(email: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(
      apiUrl('/api/v1/auth/login'), { email, password }, { withCredentials: true },
    ).pipe(tap(response => this.applyToken(response.accessToken)));
  }

  /**
   * App-start session restore. Resolves to the restored session, or null when there is no valid
   * refresh cookie. Never throws: a guest (or an unreachable API) simply stays signed out.
   */
  restore(): Observable<LoginResponse | null> {
    const current = this.store.token();
    if (current && this.store.isAuthenticated()) return of({ accessToken: current });
    return this.refresh().pipe(catchError(() => {
      this.clearRefreshTimer();
      this.store.clear();
      return of(null);
    }));
  }

  /**
   * Exchanges the refresh cookie for a new access token (rotating the cookie server-side).
   * Concurrent callers share one HTTP request. Errors are passed through untouched (the store is
   * kept on transient failures); the interceptor decides whether a 401 ends the session.
   */
  refresh(): Observable<LoginResponse> {
    if (!this.refreshInFlight) {
      const request$ = this.http.post<LoginResponse>(
        apiUrl('/api/v1/auth/refresh'), {}, { withCredentials: true },
      ).pipe(
        tap(response => this.applyToken(response.accessToken)),
        finalize(() => { this.refreshInFlight = null; }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
      this.refreshInFlight = request$;
    }
    return this.refreshInFlight;
  }

  /** Clears local state immediately, revokes the server-side refresh-token family and redirects to the area login. */
  logout(redirect = true): void {
    this.clearRefreshTimer();
    this.store.clear();
    this.http.post(apiUrl('/api/v1/auth/logout'), {}, { withCredentials: true })
      .pipe(catchError(() => of(null)))
      .subscribe();
    if (redirect) void this.router.navigateByUrl(loginUrlFor(this.router.url));
  }

  /**
   * Changes the signed-in user's password. On success every session (including this one) is revoked
   * server-side, so the local session is cleared and the caller sends the user to the login screen.
   */
  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http.post<void>(
      apiUrl('/api/v1/auth/change-password'), { currentPassword, newPassword }, { withCredentials: true },
    ).pipe(tap(() => {
      this.clearRefreshTimer();
      this.store.clear();
    }));
  }

  /**
   * Ends the local session after the API rejected a refresh (expired/revoked cookie). Safe to call
   * from every failing request: only the first call clears, notifies and navigates.
   */
  handleSessionExpired(): void {
    if (this.store.token() === null) return;
    this.clearRefreshTimer();
    this.store.clear();
    this.notifications.error('Your session has expired. Sign in again.');
    void this.router.navigateByUrl(loginUrlFor(this.router.url));
  }

  ngOnDestroy(): void {
    this.clearRefreshTimer();
  }

  private applyToken(accessToken: string): void {
    this.store.setToken(accessToken);
    this.scheduleRefresh();
  }

  /**
   * (Re)arms the proactive refresh timer. Normal tokens refresh REFRESH_LEAD_MS before expiry; a
   * token that lives less than twice that lead (e.g. a short Auth:AccessTokenMinutes override)
   * refreshes halfway through its remaining lifetime instead, so the timer never spins in a loop.
   */
  private scheduleRefresh(delayMs?: number): void {
    this.clearRefreshTimer();
    const expiresAt = this.store.expiresAt();
    if (this.store.token() === null || expiresAt === null) return;
    const remaining = expiresAt - Date.now();
    const lead = Math.min(REFRESH_LEAD_MS, Math.max(0, Math.floor(remaining / 2)));
    const delay = delayMs ?? Math.max(MIN_REFRESH_DELAY_MS, remaining - lead);
    this.refreshTimer = timer(delay).subscribe(() => {
      this.refreshTimer = null;
      this.backgroundRefresh();
    });
  }

  /** Refresh driven by the timer (not by a failing request): silent about transient failures. */
  private backgroundRefresh(): void {
    if (this.store.token() === null) return;
    this.refresh().subscribe({
      next: () => this.scheduleRefresh(),
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          this.handleSessionExpired();
        } else {
          // Network problem or server error: keep the session and try again shortly.
          this.scheduleRefresh(TRANSIENT_RETRY_MS);
        }
      },
    });
  }

  private clearRefreshTimer(): void {
    this.refreshTimer?.unsubscribe();
    this.refreshTimer = null;
  }
}
