import type { AdminProfile } from "@/api/adminAuth/types";
import { queryClient } from "./queryClient";

export interface AdminSession {
  accessToken: string;
  refreshToken: string;
  /** Epoch ms when the access token expires. */
  expiresAt: number;
  admin: AdminProfile;
}

const KEY = "nebula.admin.session";

// sessionStorage only: tokens never reach localStorage, and the session ends
// with the tab. (Not memory-only, because a reload would sign the admin out.)
const store = () => window.sessionStorage;

// Earlier builds offered "keep me logged in" and wrote the session to localStorage.
try {
  window.localStorage.removeItem(KEY);
} catch {
  // Storage unavailable: nothing to remove.
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** For useSyncExternalStore. */
export function subscribeAdminSession(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function saveAdminSession(session: AdminSession) {
  try {
    store().setItem(KEY, JSON.stringify(session));
  } catch {
    // Storage blocked (private mode etc.): the admin simply has to sign in again.
  }
  notify();
}

// useSyncExternalStore needs a referentially stable snapshot, so cache by raw string.
let cachedRaw: string | null = null;
let cachedSession: AdminSession | null = null;

export function readAdminSession(): AdminSession | null {
  try {
    const raw = store().getItem(KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedSession = raw ? (JSON.parse(raw) as AdminSession) : null;
    }
  } catch {
    // Corrupt or unavailable storage is treated as signed out.
    cachedRaw = null;
    cachedSession = null;
  }
  return cachedSession;
}

/** Swap in a rotated token pair (refresh tokens are single-use). */
export function updateAdminTokens(
  tokens: Pick<AdminSession, "accessToken" | "refreshToken" | "expiresAt">,
) {
  const current = readAdminSession();
  if (current) saveAdminSession({ ...current, ...tokens });
}

export function clearAdminSession() {
  try {
    store().removeItem(KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
  // Cached server data (including anything sensitive) must not outlive the session.
  queryClient.clear();
  notify();
}
