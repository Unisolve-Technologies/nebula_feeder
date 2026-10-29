import { api, apiDownload } from "./api";
import {
  clearAdminSession,
  readAdminSession,
  updateAdminTokens,
} from "./adminSession";
import { ApiError } from "./http";

interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

type Options = Omit<NonNullable<Parameters<typeof api>[1]>, "token">;

// Refresh tokens are single-use and a replay revokes every session, so
// concurrent callers must share one in-flight refresh.
let refreshing: Promise<string> | null = null;

function refreshAccessToken(): Promise<string> {
  refreshing ??= (async () => {
    const session = readAdminSession();
    if (!session) throw new ApiError(401, "Signed out", { code: "UNAUTHORIZED" });
    try {
      const tokens = await api<TokenPair>("/api/v1/admin/auth/token/refresh", {
        method: "POST",
        body: { refreshToken: session.refreshToken },
      });
      updateAdminTokens({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresAt: Date.now() + tokens.expiresIn * 1000,
      });
      return tokens.accessToken;
    } catch (error) {
      // Only a rejected refresh token ends the session, not a network blip.
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
        clearAdminSession();
      }
      throw error;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** Authenticated Nebula admin call: attaches the token, refreshes it when needed. */
export async function adminApi<T>(path: string, options: Options = {}): Promise<T> {
  const session = readAdminSession();
  if (!session) throw new ApiError(401, "Signed out", { code: "UNAUTHORIZED" });

  // Refresh a little early to avoid sending a token that expires in flight.
  let token = session.accessToken;
  if (session.expiresAt - Date.now() < 30_000) token = await refreshAccessToken();

  try {
    return await api<T>(path, { ...options, token });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      try {
        return await api<T>(path, { ...options, token: await refreshAccessToken() });
      } catch (retryError) {
        // Still unauthorized with a fresh token: the session is no good.
        if (retryError instanceof ApiError && retryError.status === 401) {
          clearAdminSession();
        }
        throw retryError;
      }
    }
    throw error;
  }
}

/** Authenticated file download with the same token refresh as adminApi. */
export async function adminDownload(path: string, signal?: AbortSignal) {
  const session = readAdminSession();
  if (!session) throw new ApiError(401, "Signed out", { code: "UNAUTHORIZED" });

  let token = session.accessToken;
  if (session.expiresAt - Date.now() < 30_000) token = await refreshAccessToken();

  try {
    return await apiDownload(path, { signal, token });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      try {
        return await apiDownload(path, { signal, token: await refreshAccessToken() });
      } catch (retryError) {
        if (retryError instanceof ApiError && retryError.status === 401) clearAdminSession();
        throw retryError;
      }
    }
    throw error;
  }
}
