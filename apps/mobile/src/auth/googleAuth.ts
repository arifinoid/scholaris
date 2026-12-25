import { getApiBaseUrl } from '../api/client';

/** Web route that receives the OAuth redirect. Must match `linking.config`. */
export const AUTH_CALLBACK_PATH = '/auth/callback';

export interface AuthFragment {
  token?: string;
  error?: string;
}

/**
 * The API origin for the Google routes.
 *
 * These routes live outside `/api/v1` (they need the framework's `web` session
 * middleware), so only the origin is used. A relative base means nginx serves
 * the API from the same origin as the web export.
 */
function resolveApiOrigin(webOrigin: string, apiBaseUrl: string): string {
  return apiBaseUrl.startsWith('/') ? webOrigin : new URL(apiBaseUrl).origin;
}

/**
 * Builds the API's Google OAuth entry point. The whole page navigates there;
 * the API redirects back to `return_to` with the result in the URL fragment.
 */
export function buildGoogleAuthUrl(
  webOrigin: string,
  apiBaseUrl: string = getApiBaseUrl(),
): string {
  const apiOrigin = resolveApiOrigin(webOrigin, apiBaseUrl);
  const returnTo = `${webOrigin}${AUTH_CALLBACK_PATH}`;
  return `${apiOrigin}/auth/google?return_to=${encodeURIComponent(returnTo)}`;
}

/**
 * Reads the token/error from an OAuth redirect fragment. The fragment is not
 * sent to the server, so the bearer token stays out of nginx logs.
 */
export function parseAuthFragment(hash: string): AuthFragment {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!raw) return {};
  const params = new URLSearchParams(raw);
  return {
    token: params.get('token') ?? undefined,
    error: params.get('error') ?? undefined,
  };
}

/**
 * Reads the current page's OAuth fragment. React Navigation does not parse
 * fragments on web (linking only sees `pathname + search`), so the callback
 * screen reads `window.location.hash` directly.
 */
export function readAuthFragment(): AuthFragment {
  if (typeof window === 'undefined' || !window.location) return {};
  return parseAuthFragment(window.location.hash);
}

/**
 * Strips the OAuth fragment from the current URL.
 *
 * The fragment carries a bearer token, so it must not survive in the address
 * bar or in browser history. `replaceState` rewrites the current entry instead
 * of adding one, so the token is also unreachable via the back button. No-op
 * off web and in environments without the history API.
 */
export function clearAuthFragment(): void {
  if (
    typeof window === 'undefined' ||
    !window.location ||
    !window.history ||
    !window.history.replaceState
  ) {
    return;
  }

  window.history.replaceState(null, '', window.location.pathname + window.location.search);
}

/** Hands the whole page to the API's Google endpoint. Web only. */
export function redirectToGoogleAuth(webOrigin: string = window.location.origin): void {
  window.location.assign(buildGoogleAuthUrl(webOrigin));
}
