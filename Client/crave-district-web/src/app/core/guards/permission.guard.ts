import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { AuthStore } from '../auth/auth.store';

export type Permission =
  | 'pos.access'
  | 'kitchen.access'
  | 'admin.access'
  | 'catalog.manage'
  | 'inventory.manage'
  | 'reports.view'
  | 'users.manage'
  | 'settings.manage';

const ALL_PERMISSIONS: readonly Permission[] = [
  'pos.access',
  'kitchen.access',
  'admin.access',
  'catalog.manage',
  'inventory.manage',
  'reports.view',
  'users.manage',
  'settings.manage',
];

/** Client-side capability map. The API remains the source of truth for every action. */
const ROLE_PERMISSIONS: Readonly<Record<string, readonly Permission[]>> = {
  Administrator: ALL_PERMISSIONS,
  Manager: ['pos.access', 'kitchen.access', 'admin.access', 'catalog.manage', 'inventory.manage', 'reports.view'],
  Cashier: ['pos.access'],
  Kitchen: ['kitchen.access'],
};

export function permissionsForRoles(roles: readonly string[]): Set<Permission> {
  const granted = new Set<Permission>();
  for (const role of roles) {
    for (const permission of ROLE_PERMISSIONS[role] ?? []) granted.add(permission);
  }
  return granted;
}

/** Require a capability derived from the signed-in user's roles. */
export function permissionGuard(permission: Permission, fallback = '/pos/login'): CanActivateFn {
  return (): boolean | UrlTree => {
    const store = inject(AuthStore);
    const router = inject(Router);
    if (!store.isAuthenticated()) return router.createUrlTree([fallback]);
    return permissionsForRoles(store.roles()).has(permission) ? true : router.createUrlTree([fallback]);
  };
}
