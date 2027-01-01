import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { AuthStore } from '../auth/auth.store';

/** Role names issued by the API's ASP.NET Identity seed. */
export const ROLE_GROUPS = {
  pos: ['Administrator', 'Manager', 'Cashier'],
  kitchen: ['Administrator', 'Manager', 'Kitchen'],
  admin: ['Administrator', 'Manager'],
  staff: ['Administrator', 'Manager', 'Cashier', 'Kitchen'],
} as const;

/** Require a valid session carrying at least one of the allowed roles. */
export function roleGuard(allowedRoles: readonly string[], fallback = '/pos/login'): CanActivateFn {
  return (): boolean | UrlTree => {
    const store = inject(AuthStore);
    const router = inject(Router);
    if (!store.isAuthenticated()) return router.createUrlTree([fallback]);
    return store.hasAnyRole(allowedRoles) ? true : router.createUrlTree([fallback]);
  };
}
