import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthStore } from '../auth/auth.store';
import { NotificationService } from '../services/notification.service';
import { isApiRequest } from '../configuration/app-config';

/**
 * Surface API/network failures that screens cannot always explain themselves.
 * Validation errors (400/409) stay inline with the form, so they are not toasted.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notifications = inject(NotificationService);
  const auth = inject(AuthStore);

  return next(req).pipe(catchError((error: unknown) => {
    if (error instanceof HttpErrorResponse && isApiRequest(req.url)) {
      if (error.status === 401 && !req.url.endsWith('/auth/login')) {
        auth.clear();
        notifications.error('Your session has expired. Sign in again.');
      } else if (error.status === 403) {
        notifications.error('You do not have permission to do that.');
      } else if (error.status === 0) {
        notifications.error('The server could not be reached. Check that the API is running.');
      } else if (error.status >= 500) {
        notifications.error('Something went wrong on the server. Please try again.');
      }
    }
    return throwError(() => error);
  }));
};
