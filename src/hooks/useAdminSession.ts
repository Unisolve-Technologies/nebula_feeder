import { useSyncExternalStore } from "react";
import {
  readAdminSession,
  subscribeAdminSession,
  type AdminSession,
} from "@/lib/adminSession";

/** The signed-in admin session, or null. Re-renders on sign-in/out, in any tab. */
export const useAdminSession = (): AdminSession | null =>
  useSyncExternalStore(subscribeAdminSession, readAdminSession);
