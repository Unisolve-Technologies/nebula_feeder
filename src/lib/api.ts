import { ApiError } from "./http";

// Dev: Vite proxies /api to the backend (see vite.config.ts), so no CORS.
// Prod: set VITE_NEBULA_API_URL to the backend origin.
const BASE_URL = import.meta.env.VITE_NEBULA_API_URL ?? "";

interface Envelope<T> {
  success: boolean;
  data: T | null;
  error: { code: string; message: string; details?: unknown } | null;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
  /** Extra request headers, e.g. Idempotency-Key. */
  headers?: Record<string, string>;
  /** Bearer access token for authenticated endpoints. */
  token?: string | null;
}

/** Calls the Nebula API, unwraps `{ success, data, error }`, throws ApiError on failure. */
export async function api<T>(
  path: string,
  { method = "GET", body, signal, token, headers }: RequestOptions = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      signal,
      headers: {
        ...headers,
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") throw cause;
    // status 0 = never reached the server.
    throw new ApiError(0, "Cannot reach the server", { code: "NETWORK_ERROR" });
  }

  const envelope = (await res.json().catch(() => null)) as Envelope<T> | null;
  if (!res.ok || !envelope?.success) {
    const retryAfter = Number(res.headers.get("Retry-After"));
    throw new ApiError(res.status, envelope?.error?.message ?? res.statusText, {
      code: envelope?.error?.code,
      details: envelope?.error?.details,
      retryAfter: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
    });
  }
  return envelope.data as T;
}

/**
 * Authenticated file download (e.g. a CSV). The body is a file, not the JSON envelope, so it
 * is read as a blob. A failure still comes back as the envelope, so check `ok` first.
 */
export async function apiDownload(
  path: string,
  { signal, token }: { signal?: AbortSignal; token?: string | null } = {},
): Promise<{ blob: Blob; disposition: string | null }> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      signal,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") throw cause;
    throw new ApiError(0, "Cannot reach the server", { code: "NETWORK_ERROR" });
  }
  if (!res.ok) {
    const envelope = (await res.json().catch(() => null)) as Envelope<unknown> | null;
    const retryAfter = Number(res.headers.get("Retry-After"));
    throw new ApiError(res.status, envelope?.error?.message ?? res.statusText, {
      code: envelope?.error?.code,
      details: envelope?.error?.details,
      retryAfter: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
    });
  }
  return { blob: await res.blob(), disposition: res.headers.get("Content-Disposition") };
}
