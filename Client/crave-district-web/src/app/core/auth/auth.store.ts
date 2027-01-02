import { Injectable, computed, signal } from '@angular/core';

const ROLE_CLAIMS = [
  'role',
  'roles',
  'http://schemas.microsoft.com/ws/2008/06/identity/claims/role',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/role',
] as const;

export interface AuthSession {
  token: string;
  roles: string[];
  subject: string | null;
  expiresAt: number | null;
}

function decodePayload(token: string): Record<string, unknown> {
  try {
    const segment = token.split('.')[1];
    if (!segment) return {};
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(segment.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function readRoles(payload: Record<string, unknown>): string[] {
  const values = ROLE_CLAIMS.flatMap(key => {
    const value = payload[key];
    if (Array.isArray(value)) return value;
    return typeof value === 'string' ? value.split(/[ ,]+/) : [];
  });
  const roles = values
    .filter((value): value is string => typeof value === 'string')
    .map(value => value.trim())
    .filter(value => value.length > 0);
  return [...new Set(roles)];
}

/**
 * In-memory authentication state. Tokens are deliberately never persisted to
 * localStorage/sessionStorage: a page reload asks the API to exchange the HttpOnly
 * refresh cookie for a fresh access token (see AuthService.restore).
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly session = signal<AuthSession | null>(null);

  readonly token = computed(() => this.session()?.token ?? null);
  readonly roles = computed(() => this.session()?.roles ?? []);
  readonly subject = computed(() => this.session()?.subject ?? null);
  /** Access-token expiry as epoch milliseconds, or null when the token has no `exp` claim. */
  readonly expiresAt = computed(() => this.session()?.expiresAt ?? null);
  readonly isAuthenticated = computed(() => {
    const session = this.session();
    return !!session && (session.expiresAt === null || session.expiresAt > Date.now());
  });

  setToken(token: string): void {
    const payload = decodePayload(token);
    const expiresAt = typeof payload['exp'] === 'number' ? payload['exp'] * 1000 : null;
    this.session.set({
      token,
      roles: readRoles(payload),
      subject: typeof payload['sub'] === 'string' ? payload['sub'] : null,
      expiresAt,
    });
  }

  clear(): void {
    this.session.set(null);
  }

  hasRole(role: string): boolean {
    return this.roles().includes(role);
  }

  hasAnyRole(roles: readonly string[]): boolean {
    const current = this.roles();
    return roles.some(role => current.includes(role));
  }
}
