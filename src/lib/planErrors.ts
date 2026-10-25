import { describeError, type ErrorView } from "./errors";
import { ApiError } from "./http";

const PICTURE_PROBLEM =
  "The picture was not uploaded or is not a real image. Choose it again.";

/** CLAIM_LIMIT_BELOW_USED carries { claimed, reserved } in `details`. */
function usedPlaces(details: unknown): { claimed: number; reserved: number } | null {
  const d = details as { claimed?: unknown; reserved?: unknown } | undefined;
  return typeof d?.claimed === "number" && typeof d?.reserved === "number"
    ? { claimed: d.claimed, reserved: d.reserved }
    : null;
}

/**
 * Friendly text for the plan endpoints' error codes. Field messages are keyed like
 * the form: `planAmount`, `claimLimit`, `image`, `rules.0.endsAt`.
 */
export function describePlanError(error: unknown, fallback: string): ErrorView {
  const view = describeError(error, fallback);
  if (!(error instanceof ApiError)) return view;

  switch (error.code) {
    case "CLAIM_LIMIT_BELOW_USED": {
      const used = usedPlaces(error.details);
      view.message = used
        ? `${used.claimed} users have bought it and ${used.reserved} are paying right now; the limit cannot be below ${used.claimed + used.reserved}.`
        : "The limit cannot be below the places already taken.";
      view.fields.claimLimit = view.message;
      break;
    }
    case "INVALID_WINDOW":
      view.message = "The end must be after the start.";
      view.fields.endsAt = view.message;
      break;
    case "BAD_REQUEST":
      view.message = PICTURE_PROBLEM;
      view.fields.image = PICTURE_PROBLEM;
      break;
    case "NOT_FOUND":
      view.message = "This plan no longer exists. Go back to the list to refresh it.";
      break;
  }
  return view;
}
