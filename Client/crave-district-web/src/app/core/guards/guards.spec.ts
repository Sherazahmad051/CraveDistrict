import { TestBed } from '@angular/core/testing';
import {
  provideRouter, Router, UrlTree,
  type ActivatedRouteSnapshot, type CanActivateFn, type RouterStateSnapshot,
} from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthStore } from '../auth/auth.store';
import { adminGuard, authGuard, createAuthGuard, kitchenGuard, staffGuard } from './auth.guard';
import { permissionGuard, permissionsForRoles, type Permission } from './permission.guard';
import { ROLE_GROUPS, roleGuard } from './role.guard';

const ROLE_CLAIM = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
const ALL_PERMISSIONS: Permission[] = [
  'pos.access', 'kitchen.access', 'admin.access', 'catalog.manage',
  'inventory.manage', 'reports.view', 'users.manage', 'settings.manage',
];

function base64Url(value: string): string {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function tokenFor(roles: string[], expiresInSeconds = 3600): string {
  const payload = { sub: 'staff-1', [ROLE_CLAIM]: roles, exp: Math.floor(Date.now() / 1000) + expiresInSeconds };
  return `${base64Url('{"alg":"HS256","typ":"JWT"}')}.${base64Url(JSON.stringify(payload))}.signature`;
}

function run(guard: CanActivateFn): boolean | UrlTree {
  return TestBed.runInInjectionContext(
    () => guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  ) as boolean | UrlTree;
}

function redirectTarget(result: boolean | UrlTree): string {
  expect(result).toBeInstanceOf(UrlTree);
  return TestBed.inject(Router).serializeUrl(result as UrlTree);
}

function signIn(roles: string[], expiresInSeconds = 3600): void {
  TestBed.inject(AuthStore).setToken(tokenFor(roles, expiresInSeconds));
}

describe('permissionsForRoles', () => {
  it('grants every permission to Administrator', () => {
    expect([...permissionsForRoles(['Administrator'])].sort()).toEqual([...ALL_PERMISSIONS].sort());
  });

  it('gives Manager admin, POS, kitchen, catalogue, inventory and reports but not users or settings', () => {
    const granted = permissionsForRoles(['Manager']);

    expect(granted.has('admin.access')).toBe(true);
    expect(granted.has('pos.access')).toBe(true);
    expect(granted.has('kitchen.access')).toBe(true);
    expect(granted.has('catalog.manage')).toBe(true);
    expect(granted.has('inventory.manage')).toBe(true);
    expect(granted.has('reports.view')).toBe(true);
    expect(granted.has('users.manage')).toBe(false);
    expect(granted.has('settings.manage')).toBe(false);
  });

  it('gives Cashier only POS access and Kitchen only kitchen access', () => {
    expect([...permissionsForRoles(['Cashier'])]).toEqual(['pos.access']);
    expect([...permissionsForRoles(['Kitchen'])]).toEqual(['kitchen.access']);
  });

  it('unions permissions for several roles and ignores unknown roles', () => {
    expect([...permissionsForRoles(['Cashier', 'Kitchen'])]).toEqual(['pos.access', 'kitchen.access']);
    expect(permissionsForRoles(['Unknown']).size).toBe(0);
    expect(permissionsForRoles([]).size).toBe(0);
  });
});

describe('route guards', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('sends anonymous visitors to the area login', () => {
    expect(redirectTarget(run(staffGuard))).toBe('/pos/login');
    expect(redirectTarget(run(authGuard))).toBe('/pos/login');
    expect(redirectTarget(run(kitchenGuard))).toBe('/kitchen/login');
    expect(redirectTarget(run(adminGuard))).toBe('/admin/login');
    expect(redirectTarget(run(createAuthGuard('/custom/login')))).toBe('/custom/login');
  });

  it('sends anonymous visitors from a permission-guarded screen to the fallback', () => {
    expect(redirectTarget(run(permissionGuard('catalog.manage')))).toBe('/pos/login');
    expect(redirectTarget(run(permissionGuard('catalog.manage', '/admin/login')))).toBe('/admin/login');
  });

  it('lets Cashier into POS only', () => {
    signIn(['Cashier']);

    expect(run(staffGuard)).toBe(true);
    expect(run(roleGuard(ROLE_GROUPS.pos, '/pos/login'))).toBe(true);
    expect(run(createAuthGuard('/custom/login'))).toBe(true);
    expect(redirectTarget(run(roleGuard(ROLE_GROUPS.kitchen, '/kitchen/login')))).toBe('/kitchen/login');
    // adminGuard only checks the session; admin screens also compose the admin role and permission guards.
    expect(run(adminGuard)).toBe(true);
    expect(redirectTarget(run(roleGuard(ROLE_GROUPS.admin, '/admin/login')))).toBe('/admin/login');
    expect(redirectTarget(run(permissionGuard('admin.access', '/admin/products')))).toBe('/admin/products');
    expect(redirectTarget(run(permissionGuard('kitchen.access', '/admin/products')))).toBe('/admin/products');
  });

  it('lets Kitchen into the kitchen area only', () => {
    signIn(['Kitchen']);

    expect(run(kitchenGuard)).toBe(true);
    expect(run(roleGuard(ROLE_GROUPS.kitchen, '/kitchen/login'))).toBe(true);
    expect(run(permissionGuard('kitchen.access', '/admin/products'))).toBe(true);
    expect(run(staffGuard)).toBe(true);
    expect(redirectTarget(run(roleGuard(ROLE_GROUPS.pos)))).toBe('/pos/login');
    expect(run(adminGuard)).toBe(true);
    expect(redirectTarget(run(roleGuard(ROLE_GROUPS.admin, '/admin/login')))).toBe('/admin/login');
    expect(redirectTarget(run(permissionGuard('pos.access', '/admin/products')))).toBe('/admin/products');
  });

  it('lets Administrator into every area and capability', () => {
    signIn(['Administrator']);

    expect(run(staffGuard)).toBe(true);
    expect(run(kitchenGuard)).toBe(true);
    expect(run(adminGuard)).toBe(true);
    expect(run(roleGuard(ROLE_GROUPS.pos, '/pos/login'))).toBe(true);
    expect(run(roleGuard(ROLE_GROUPS.kitchen, '/kitchen/login'))).toBe(true);
    expect(run(roleGuard(ROLE_GROUPS.admin, '/admin/login'))).toBe(true);
    for (const permission of ALL_PERMISSIONS) {
      expect(run(permissionGuard(permission, '/admin/products'))).toBe(true);
    }
  });

  it('lets Manager into admin screens except users and settings', () => {
    signIn(['Manager']);

    expect(run(adminGuard)).toBe(true);
    expect(run(roleGuard(ROLE_GROUPS.admin, '/admin/login'))).toBe(true);
    expect(run(permissionGuard('catalog.manage', '/admin/products'))).toBe(true);
    expect(run(permissionGuard('inventory.manage', '/admin/products'))).toBe(true);
    expect(run(permissionGuard('reports.view', '/admin/products'))).toBe(true);
    expect(redirectTarget(run(permissionGuard('users.manage', '/admin/products')))).toBe('/admin/products');
    expect(redirectTarget(run(permissionGuard('settings.manage', '/admin/products')))).toBe('/admin/products');
  });

  it('treats an expired session as signed out', () => {
    signIn(['Administrator'], -60);

    expect(redirectTarget(run(staffGuard))).toBe('/pos/login');
    expect(redirectTarget(run(kitchenGuard))).toBe('/kitchen/login');
    expect(redirectTarget(run(adminGuard))).toBe('/admin/login');
    expect(redirectTarget(run(permissionGuard('admin.access', '/admin/products')))).toBe('/admin/products');
  });

  it('falls back to the default login URL when no fallback is given', () => {
    signIn(['Kitchen']);

    expect(redirectTarget(run(roleGuard(ROLE_GROUPS.pos)))).toBe('/pos/login');
  });
});
