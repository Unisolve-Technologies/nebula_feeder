import { useState } from "react";
import { newIdempotencyKey } from "@/lib/payouts";

/**
 * One Idempotency-Key per dialog opening (the hook lives as long as the dialog is mounted).
 * Reuse `key` for every click and retry. Call `rotate()` only after the server definitely
 * rejected the request, so the admin can correct the input and try again.
 */
export function useIdempotencyKey() {
  const [key, setKey] = useState(newIdempotencyKey);
  return { key, rotate: () => setKey(newIdempotencyKey()) };
}
