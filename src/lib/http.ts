export class ApiError extends Error {
  readonly status: number;
  /** Stable machine-readable code from the API envelope, e.g. RATE_LIMITED. */
  readonly code?: string;
  /** Per-field validation problems: [{ in, path, message }]. */
  readonly details?: unknown;
  /** Seconds from the Retry-After header, when present. */
  readonly retryAfter?: number;

  constructor(
    status: number,
    message: string,
    extra: { code?: string; details?: unknown; retryAfter?: number } = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = extra.code;
    this.details = extra.details;
    this.retryAfter = extra.retryAfter;
  }
}

export async function http<T>(
  baseUrl: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  });
  if (!res.ok) {
    throw new ApiError(res.status, (await res.text()) || res.statusText);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
