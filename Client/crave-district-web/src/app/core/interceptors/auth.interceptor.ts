import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService, isAuthEndpoint } from '../auth/auth.service';
import { isApiRequest } from '../configuration/app-config';

/**
 * Attaches the in-memory bearer token to API requests and transparently recovers from an expired
 * access token: on 401 it refreshes once (single-flight, shared by concurrent failures) and retries
 * the request with the new token. A failed refresh (401) ends the session; transient refresh
 * failures keep the session and let the original error surface.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiRequest(req.url) || isAuthEndpoint(req.url)) return next(req);

  const auth = inject(AuthService);
  const token = auth.token();
  if (!token) return next(req);

  return next(withBearer(req, token)).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) return throwError(() => error);
      return auth.refresh().pipe(
        catchError((refreshError: unknown) => {
          if (refreshError instanceof HttpErrorResponse && refreshError.status === 401) {
            auth.handleSessionExpired();
          }
          return throwError(() => error);
        }),
        switchMap(() => {
          const fresh = auth.token();
          if (!fresh) {
            auth.handleSessionExpired();
            return throwError(() => error);
          }
          return next(withBearer(req, fresh)).pipe(
            catchError((retryError: unknown) => {
              // The refreshed token was rejected too: the session cannot continue.
              if (retryError instanceof HttpErrorResponse && retryError.status === 401) {
                auth.handleSessionExpired();
              }
              return throwError(() => retryError);
            }),
          );
        }),
      );
    }),
  );
};

function withBearer(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}
