import type { AdminProfile } from "@/api/adminAuth/types";

export interface AdminSession {
  accessToken: string;
  refreshToken: string;
  /** Epoch ms when the access token expires. */
  expiresAt: number;
  admin: AdminProfile;
}

const KEY = "nebula.admin.session";

// "Keep me logged in" persists across browser restarts (localStorage);
// otherwise the session dies with the tab (sessionStorage).
const stores = () => [window.localStorage, window.sessionStorage];

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** For useSyncExternalStore. Also reacts to sign-in/out in other tabs. */
export function subscribeAdminSession(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function saveAdminSession(session: AdminSession, remember: boolean) {
  try {
    clearAdminSession();
    (remember ? window.localStorage : window.sessionStorage).setItem(
      KEY,
      JSON.stringify(session),
    );
  } catch {
    // Storage blocked (private mode etc.): the user simply has to sign in again.
  }
  notify();
}

// useSyncExternalStore needs a referentially stable snapshot, so cache by raw string.
let cachedRaw: string | null = null;
let cachedSession: AdminSession | null = null;

export function readAdminSession(): AdminSession | null {
  try {
    const raw =
      stores()
        .map((store) => store.getItem(KEY))
        .find(Boolean) ?? null;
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

/** Swap in a rotated token pair, keeping the session in the storage it already lives in. */
export function updateAdminTokens(
  tokens: Pick<AdminSession, "accessToken" | "refreshToken" | "expiresAt">,
) {
  try {
    for (const store of stores()) {
      const raw = store.getItem(KEY);
      if (raw) {
        store.setItem(KEY, JSON.stringify({ ...JSON.parse(raw), ...tokens }));
        break;
      }
    }
  } catch {
    // Storage unavailable: the next request will fail and sign the admin out.
  }
  notify();
}

export function clearAdminSession() {
  try {
    stores().forEach((store) => store.removeItem(KEY));
  } catch {
    // Nothing to clear if storage is unavailable.
  }
  notify();
}
