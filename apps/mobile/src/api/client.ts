import { Platform } from 'react-native';

import { useAuthStore } from '../store/authStore';

export const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000/api/v1';

/**
 * Base used by a deployed web build. nginx serves the API from the same origin
 * as the web export (deploy/nixos/scholaris.nix), so a relative URL keeps the
 * bundle independent of the domain it ends up deployed under.
 */
export const RELATIVE_API_BASE_URL = '/api/v1';

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue>;

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiRequestOptions {
  method?: HttpMethod;
  query?: QueryParams;
  /**
   * JSON body, or a `FormData` for multipart uploads. When a `FormData` is
   * passed it is forwarded as-is so the platform can add the multipart
   * boundary to `Content-Type`.
   */
  body?: unknown | FormData;
  /**
   * Bearer token. When omitted, the token held by the auth store is used.
   * Pass `null` to force an unauthenticated request.
   */
  token?: string | null;
  signal?: AbortSignal;
}

/**
 * Normalized API error. The HTTP stack returns `{ message, errors }`; the
 * client flattens both into a single Error subclass so screens can branch on
 * `status` (404 = not found, 401 = unauthenticated, ...).
 */
/**
 * Unwraps the `{ data: ... }` envelope used by the API. A bare resource is
 * accepted too so the client keeps working against older/proxied deployments.
 */
export function unwrapData<T>(payload: T | { data: T }): T {
  if (
    payload &&
    typeof payload === 'object' &&
    'data' in payload &&
    (payload as { data?: unknown }).data
  ) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }
}

/**
 * Reads `EXPO_PUBLIC_API_URL` (inlined by Metro for `EXPO_PUBLIC_*` vars) and
 * otherwise picks the base for the running platform.
 *
 * A deployed web build has no host of its own: nginx serves the API from the
 * same origin as the export, so a relative base is the only value that survives
 * a domain change. Web *development* must still set the variable, because the
 * Expo dev server does not proxy `/api` to the Go server.
 *
 * The trailing slash is stripped so path joins are predictable.
 */
export function getApiBaseUrl(): string {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env;
  const raw = env?.EXPO_PUBLIC_API_URL?.trim();
  if (raw) return raw.replace(/\/+$/, '');
  if (Platform.OS === 'web') return RELATIVE_API_BASE_URL;
  return DEFAULT_API_BASE_URL;
}

/** Serializes query params, dropping empty values so URLs stay clean. */
export function buildQueryString(params?: QueryParams): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.append(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * `FormData` may be absent in some test/SSR environments, and the global can
 * differ between React Native and react-native-web. Duck-typing keeps the
 * multipart detection reliable on both.
 */
function isFormData(value: unknown): value is FormData {
  if (typeof FormData !== 'undefined' && value instanceof FormData) return true;
  return isRecord(value) && typeof value.append === 'function';
}

function extractErrorMessage(payload: unknown, status: number): string {
  if (isRecord(payload) && typeof payload.message === 'string' && payload.message) {
    return payload.message;
  }
  if (typeof payload === 'string' && payload) {
    return payload;
  }
  return `Request failed with status ${status}.`;
}

function extractValidationErrors(payload: unknown): Record<string, string[]> | undefined {
  if (!isRecord(payload)) return undefined;
  const errors = payload.errors;
  if (!isRecord(errors)) return undefined;
  const normalized: Record<string, string[]> = {};
  for (const [field, value] of Object.entries(errors)) {
    if (Array.isArray(value)) {
      normalized[field] = value.map((entry) => String(entry));
    } else if (value !== undefined && value !== null) {
      normalized[field] = [String(value)];
    }
  }
  return normalized;
}

/**
 * Small typed fetch wrapper for the JSON REST API. Throws `ApiError` for any
 * non-2xx response or network failure; returns the parsed body otherwise.
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = 'GET', query, body, signal } = options;
  const storedToken = useAuthStore.getState().token;
  const token = options.token === undefined ? storedToken : options.token;

  const headers: Record<string, string> = { Accept: 'application/json' };
  const multipart = body !== undefined && isFormData(body);
  // For multipart uploads the boundary is generated by the platform; setting
  // `Content-Type` here would drop it and the server would reject the body.
  if (body !== undefined && !multipart) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}${buildQueryString(query)}`, {
      method,
      headers,
      body: body === undefined ? undefined : multipart ? body : JSON.stringify(body),
      signal,
    });
  } catch {
    throw new ApiError('Unable to reach the server. Please check your connection.', 0);
  }

  const text = await response.text();
  let payload: unknown;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = undefined;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      extractErrorMessage(payload, response.status),
      response.status,
      extractValidationErrors(payload),
    );
  }

  return payload as T;
}
