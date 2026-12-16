import { useAuthStore } from '../store/authStore';

export const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000/api/v1';

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue>;

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiRequestOptions {
  method?: HttpMethod;
  query?: QueryParams;
  body?: unknown;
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
 * falls back to the local API. The trailing slash is stripped so path joins
 * are predictable.
 */
export function getApiBaseUrl(): string {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env;
  const raw = env?.EXPO_PUBLIC_API_URL?.trim();
  const base = raw ? raw : DEFAULT_API_BASE_URL;
  return base.replace(/\/+$/, '');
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
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}${buildQueryString(query)}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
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
