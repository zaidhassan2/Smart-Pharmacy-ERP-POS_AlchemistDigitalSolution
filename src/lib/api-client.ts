/**
 * Central MediFlow API client.
 *
 * The UI runs in one of two explicit modes:
 *  - API mode: `VITE_API_BASE_URL` is set and every write goes to the backend.
 *  - Demo mode: no API URL is configured, so the bundled mock data is used.
 *
 * There is intentionally no silent fallback from API mode to mock data: an API
 * failure is surfaced to the user.
 */

const rawBaseUrl = (import.meta.env["VITE_API_BASE_URL"] as string | undefined) ?? "";

/**
 * The backend mounts all routes under /api/v1. Accept the common misconfiguration
 * of pointing VITE_API_BASE_URL at the bare host (or .../api) and normalize it,
 * so a missing suffix cannot silently produce 401s on public auth endpoints.
 */
export function normalizeApiBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  try {
    const url = new URL(trimmed);
    const path = url.pathname.replace(/\/+$/, "");
    if (path === "" || path === "/") url.pathname = "/api/v1";
    else if (path.endsWith("/api/v1")) url.pathname = path;
    else if (path.endsWith("/api")) url.pathname = `${path}/v1`;
    else url.pathname = `${path}/api/v1`;
    url.search = "";
    url.hash = "";
    return url.toString().replace(/\/+$/, "");
  } catch {
    return trimmed;
  }
}

export const API_BASE_URL = normalizeApiBaseUrl(rawBaseUrl);

export function isApiMode(): boolean {
  return API_BASE_URL.length > 0;
}

const CSRF_COOKIE = "mf_csrf";
// The mf_csrf cookie lives on the API domain; when the frontend is hosted on a
// different origin (e.g. separate Vercel deployments) document.cookie cannot
// read it, so the synchronizer token is also persisted in localStorage.
const CSRF_STORAGE_KEY = "mf_csrf_token";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let csrfToken: string | null = null;

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(CSRF_STORAGE_KEY, token);
    else window.localStorage.removeItem(CSRF_STORAGE_KEY);
  } catch {
    // Storage may be unavailable (private mode); memory token still works.
  }
}

export function getCsrfToken(): string | null {
  if (csrfToken) return csrfToken;
  if (typeof window !== "undefined") {
    try {
      const stored = window.localStorage.getItem(CSRF_STORAGE_KEY);
      if (stored) {
        csrfToken = stored;
        return stored;
      }
    } catch {
      // ignore storage errors
    }
  }
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${CSRF_COOKIE}=`));
  return match ? decodeURIComponent(match.slice(CSRF_COOKIE.length + 1)) : null;
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface RequestOptions {
  method?: Method | undefined;
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null> | undefined;
  headers?: Record<string, string> | undefined;
  signal?: AbortSignal | undefined;
}

interface Envelope<T> {
  success: boolean;
  data: T;
  meta?: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const url = new URL(`${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!isApiMode()) {
    throw new ApiError(
      0,
      "API_DISABLED",
      "The API is not configured (VITE_API_BASE_URL is unset).",
    );
  }

  const method = options.method ?? "GET";
  const headers = new Headers(options.headers);
  let body: BodyInit | undefined;

  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(options.body);
  }

  if (method !== "GET") {
    const token = getCsrfToken();
    if (token) headers.set("x-csrf-token", token);
  }

  let response: Response;
  const init: RequestInit = { method, headers, credentials: "include" };
  if (body !== undefined) init.body = body;
  if (options.signal) init.signal = options.signal;
  try {
    response = await fetch(buildUrl(path, options.query), init);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Cannot reach the MediFlow API. Check that the backend is running and CORS allows this origin.",
    );
  }

  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const envelope = payload as {
      error?: { code?: string; message?: string; details?: unknown };
    } | null;
    throw new ApiError(
      response.status,
      envelope?.error?.code ?? `HTTP_${response.status}`,
      envelope?.error?.message ?? `Request failed with status ${response.status}`,
      envelope?.error?.details,
    );
  }

  if (payload && typeof payload === "object" && "success" in payload) {
    return (payload as Envelope<T>).data;
  }
  return payload as T;
}

export function apiPage<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T[]; meta?: Envelope<T[]>["meta"] }> {
  return requestEnvelope<T[]>(path, options);
}

async function requestEnvelope<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T; meta?: Envelope<T>["meta"] }> {
  if (!isApiMode()) {
    throw new ApiError(
      0,
      "API_DISABLED",
      "The API is not configured (VITE_API_BASE_URL is unset).",
    );
  }
  const method = options.method ?? "GET";
  const headers = new Headers(options.headers);
  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(options.body);
  }
  if (method !== "GET") {
    const token = getCsrfToken();
    if (token) headers.set("x-csrf-token", token);
  }

  const init: RequestInit = { method, headers, credentials: "include" };
  if (body !== undefined) init.body = body;
  if (options.signal) init.signal = options.signal;
  const response = await fetch(buildUrl(path, options.query), init);
  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const envelope = payload as {
      error?: { code?: string; message?: string; details?: unknown };
    } | null;
    throw new ApiError(
      response.status,
      envelope?.error?.code ?? `HTTP_${response.status}`,
      envelope?.error?.message ?? `Request failed with status ${response.status}`,
      envelope?.error?.details,
    );
  }
  const envelope = payload as Envelope<T> | null;
  return { data: (envelope?.data ?? (payload as T)) as T, meta: envelope?.meta };
}

export const api = {
  get: <T>(path: string, query?: RequestOptions["query"], signal?: AbortSignal) =>
    request<T>(path, { method: "GET", query, signal }),
  post: <T>(path: string, body?: unknown, options: Omit<RequestOptions, "method" | "body"> = {}) =>
    request<T>(path, { ...options, method: "POST", body }),
  patch: <T>(path: string, body?: unknown, options: Omit<RequestOptions, "method" | "body"> = {}) =>
    request<T>(path, { ...options, method: "PATCH", body }),
  put: <T>(path: string, body?: unknown, options: Omit<RequestOptions, "method" | "body"> = {}) =>
    request<T>(path, { ...options, method: "PUT", body }),
  delete: <T>(path: string, options: Omit<RequestOptions, "method" | "body"> = {}) =>
    request<T>(path, { ...options, method: "DELETE" }),
  page: <T>(path: string, query?: RequestOptions["query"], signal?: AbortSignal) =>
    requestEnvelope<T[]>(path, { method: "GET", query, signal }),
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const details = error.details;
    if (Array.isArray(details)) {
      const first = details[0] as { path?: unknown; message?: unknown } | undefined;
      const field = Array.isArray(first?.path) ? first.path.join(".") : "";
      const message = typeof first?.message === "string" ? first.message : "";
      if (field && message) return `${error.message} (${field}: ${message})`;
      if (message) return `${error.message} (${message})`;
    }
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "Unexpected error";
}
