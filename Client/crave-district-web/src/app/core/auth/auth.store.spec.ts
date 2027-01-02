import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthStore } from './auth.store';

const ROLE_CLAIM = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';

function base64Url(value: string): string {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function token(payload: Record<string, unknown>): string {
  return `${base64Url('{"alg":"HS256","typ":"JWT"}')}.${base64Url(JSON.stringify(payload))}.signature`;
}

function futureSeconds(): number {
  return Math.floor(Date.now() / 1000) + 3600;
}

describe('AuthStore', () => {
  let store: AuthStore;

  beforeEach(() => {
    store = TestBed.inject(AuthStore);
  });

  it('starts signed out', () => {
    expect(store.isAuthenticated()).toBe(false);
    expect(store.token()).toBeNull();
    expect(store.roles()).toEqual([]);
    expect(store.subject()).toBeNull();
    expect(store.expiresAt()).toBeNull();
    expect(store.hasRole('Administrator')).toBe(false);
    expect(store.hasAnyRole(['Administrator', 'Manager'])).toBe(false);
  });

  it('reads the identity role claim, subject and future expiry from the token', () => {
    const exp = futureSeconds();
    const jwt = token({ sub: 'user-1', [ROLE_CLAIM]: 'Administrator', exp });

    store.setToken(jwt);

    expect(store.token()).toBe(jwt);
    expect(store.subject()).toBe('user-1');
    expect(store.roles()).toEqual(['Administrator']);
    expect(store.expiresAt()).toBe(exp * 1000);
    expect(store.isAuthenticated()).toBe(true);
    expect(store.hasRole('Administrator')).toBe(true);
    expect(store.hasRole('Cashier')).toBe(false);
    expect(store.hasAnyRole(['Cashier', 'Administrator'])).toBe(true);
    expect(store.hasAnyRole(['Cashier', 'Kitchen'])).toBe(false);
  });

  it('accepts role alias claims, splits strings and removes duplicates', () => {
    store.setToken(token({
      role: 'Cashier, Kitchen',
      roles: ['Cashier', 'Manager'],
      [ROLE_CLAIM]: ['Manager', '  ', ''],
      exp: futureSeconds(),
    }));

    expect(store.roles()).toEqual(['Cashier', 'Kitchen', 'Manager']);
    expect(store.hasAnyRole(['Kitchen'])).toBe(true);
  });

  it('treats an expired token as not authenticated', () => {
    store.setToken(token({ sub: 'user-2', [ROLE_CLAIM]: 'Manager', exp: Math.floor(Date.now() / 1000) - 60 }));

    expect(store.isAuthenticated()).toBe(false);
    expect(store.token()).not.toBeNull();
    expect(store.roles()).toEqual(['Manager']);
  });

  it('treats a token without an expiry claim as authenticated', () => {
    store.setToken(token({ sub: 'user-3' }));

    expect(store.isAuthenticated()).toBe(true);
    expect(store.subject()).toBe('user-3');
    expect(store.roles()).toEqual([]);
    expect(store.expiresAt()).toBeNull();
  });

  it('does not throw on a malformed token and exposes no claims', () => {
    expect(() => store.setToken('not-a-jwt')).not.toThrow();
    expect(store.token()).toBe('not-a-jwt');
    expect(store.roles()).toEqual([]);
    expect(store.subject()).toBeNull();
  });

  it('replaces the previous session when a new token is set', () => {
    store.setToken(token({ sub: 'first', [ROLE_CLAIM]: 'Cashier', exp: futureSeconds() }));
    store.setToken(token({ sub: 'second', [ROLE_CLAIM]: 'Kitchen', exp: futureSeconds() }));

    expect(store.subject()).toBe('second');
    expect(store.roles()).toEqual(['Kitchen']);
    expect(store.hasRole('Cashier')).toBe(false);
  });

  it('clears the session on clear()', () => {
    store.setToken(token({ sub: 'user-4', [ROLE_CLAIM]: 'Administrator', exp: futureSeconds() }));
    expect(store.isAuthenticated()).toBe(true);

    store.clear();

    expect(store.isAuthenticated()).toBe(false);
    expect(store.token()).toBeNull();
    expect(store.roles()).toEqual([]);
    expect(store.subject()).toBeNull();
    expect(store.expiresAt()).toBeNull();
    expect(store.hasAnyRole(['Administrator'])).toBe(false);
  });
});
