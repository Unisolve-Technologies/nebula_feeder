import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { NO_LONGER_ACCESS } from "./access";
import { ApiError } from "./http";
import { toast } from "./toast";

const isClientError = (error: unknown) =>
  error instanceof ApiError && error.status >= 400 && error.status < 500;

const isForbidden = (error: unknown) => error instanceof ApiError && error.status === 403;

/** The signed-in admin's profile: its menu and permissions are rebuilt from this. */
const ME_KEY = ["admin", "me"] as const;

let lastNotice = 0;

// A 403 usually means the super admin changed this account's access. Say so once, then re-read the
// profile so the menu and the screens match what the account may do now.
function onForbidden(notify: boolean) {
  if (notify && Date.now() - lastNotice > 5000) {
    lastNotice = Date.now();
    toast(NO_LONGER_ACCESS, "error");
  }
  void queryClient.invalidateQueries({ queryKey: ME_KEY });
}

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      // The profile call itself is the way out of this; do not loop on it.
      if (isForbidden(error) && query.queryKey[0] !== "admin") onForbidden(true);
    },
  }),
  mutationCache: new MutationCache({
    // Mutations show their own 403 wording; they only need the profile refreshed.
    onError: (error) => {
      if (isForbidden(error)) onForbidden(false);
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      // Retrying a 4xx can never succeed; transient failures get two retries.
      retry: (failureCount, error) => !isClientError(error) && failureCount < 2,
      refetchOnWindowFocus: true,
    },
    mutations: { retry: false },
  },
});
