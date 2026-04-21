// Tiny runtime config module. The proxy base URL is user-configurable so the
// same static build can be hosted on GitHub Pages and talk to any Worker URL
// the user has deployed.

const PROXY_KEY = 'feelens:proxy_base';

// Dev default: Vite's built-in proxy forwards /proxy/binance → Binance.
// Prod default: same-origin /proxy/binance (works if you host frontend + worker
// on the same domain, e.g. Cloudflare Pages with Functions).
const DEFAULT_PROXY = '/proxy/binance';

export function getProxyBase(): string {
  if (typeof localStorage === 'undefined') return DEFAULT_PROXY;
  const stored = localStorage.getItem(PROXY_KEY);
  return (stored && stored.trim()) || DEFAULT_PROXY;
}

export function setProxyBase(url: string): void {
  const clean = url.trim().replace(/\/$/, '');
  if (clean) localStorage.setItem(PROXY_KEY, clean);
  else localStorage.removeItem(PROXY_KEY);
}

export function isDefaultProxy(): boolean {
  return getProxyBase() === DEFAULT_PROXY;
}
