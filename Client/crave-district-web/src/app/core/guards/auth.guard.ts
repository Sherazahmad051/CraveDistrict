import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { AuthStore } from '../auth/auth.store';

/** Require a signed-in session, otherwise send the user to the given login screen. */
export function createAuthGuard(loginUrl: string): CanActivateFn {
  return (): boolean | UrlTree => {
    const store = inject(AuthStore);
    return store.isAuthenticated() ? true : inject(Router).createUrlTree([loginUrl]);
  };
}

export const authGuard: CanActivateFn = createAuthGuard('/pos/login');
export const staffGuard: CanActivateFn = createAuthGuard('/pos/login');
export const kitchenGuard: CanActivateFn = createAuthGuard('/kitchen/login');
export const adminGuard: CanActivateFn = createAuthGuard('/admin/login');
