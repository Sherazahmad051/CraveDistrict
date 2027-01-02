import { environment } from '../../../environments/environment';

/** Single source for runtime URLs and non-secret UI constants. */
export const APP_CONFIG = {
  appName: 'Crave District',
  apiBaseUrl: environment.apiBaseUrl,
  hubBaseUrl: environment.hubBaseUrl,
  locale: 'en-PK',
  currency: 'PKR',
  timeZone: 'Asia/Karachi',
  cartStorageKey: 'crave-cart',
  maxLineQuantity: 50,
  catalogPageSize: 100,
  maxTableLength: 10,
  kitchenClockTickMs: 30_000,
  trackingRefreshMs: 15_000,
} as const;

const trimTrailingSlash = (value: string): string => value.replace(/\/+$/, '');

/** Build an API URL such as `/api/v1/products` from the configured base. */
export function apiUrl(path: string): string {
  return `${trimTrailingSlash(APP_CONFIG.apiBaseUrl)}${path}`;
}

/** Build a SignalR hub URL from the configured hub base. */
export function hubUrl(path: string): string {
  return `${trimTrailingSlash(APP_CONFIG.hubBaseUrl)}${path}`;
}

/** True when a request targets this app's API and may receive the bearer token. */
export function isApiRequest(url: string): boolean {
  const base = trimTrailingSlash(APP_CONFIG.apiBaseUrl);
  return base ? url.startsWith(`${base}/api/`) : url.startsWith('/api/');
}
