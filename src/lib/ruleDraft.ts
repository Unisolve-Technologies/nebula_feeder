import type { Audience, PlanRule, RuleBody, RulePatchBody } from "@/api/plans/types";
import { isEndAfterStart, isValidInputValue, toApiValue, toInputValue } from "./ist";

/** What the rule form edits. Dates are IST picker values ("YYYY-MM-DDTHH:mm"), "" = not set. */
export interface RuleDraft {
  audience: Audience;
  startsAt: string;
  endsAt: string;
  /** "No end date" toggle. When on, endsAt is ignored and the rule never closes. */
  noEnd: boolean;
  /** "" = unlimited. */
  perUserLimit: string;
  isActive: boolean;
}

/** The server's default when no rule is sent: everybody, from now on, no end. */
export const defaultRuleDraft = (): RuleDraft => ({
  audience: "all",
  startsAt: "",
  endsAt: "",
  noEnd: true,
  perUserLimit: "",
  isActive: true,
});

export const isDefaultRule = (d: RuleDraft) => {
  const base = defaultRuleDraft();
  return (
    d.audience === base.audience &&
    d.startsAt === "" &&
    d.noEnd &&
    d.perUserLimit.trim() === "" &&
    d.isActive
  );
};

export const draftFromRule = (rule: PlanRule): RuleDraft => ({
  audience: rule.audience,
  startsAt: toInputValue(rule.startsAt),
  endsAt: toInputValue(rule.endsAt),
  noEnd: rule.endsAt === null,
  perUserLimit: rule.perUserLimit === null ? "" : String(rule.perUserLimit),
  isActive: rule.isActive,
});

/** Field errors keyed by `startsAt`, `endsAt`, `perUserLimit`. Empty object = valid. */
export function validateRule(d: RuleDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (d.startsAt && !isValidInputValue(d.startsAt)) errors.startsAt = "Enter a valid date and time.";
  if (!d.noEnd) {
    if (!d.endsAt) errors.endsAt = "Pick an end time, or choose “No end date”.";
    else if (!isValidInputValue(d.endsAt)) errors.endsAt = "Enter a valid date and time.";
    else if (!isEndAfterStart(d.startsAt, d.endsAt)) errors.endsAt = "The end must be after the start.";
  }
  const limit = d.perUserLimit.trim();
  if (limit !== "" && !(/^\d+$/.test(limit) && Number(limit) >= 1)) {
    errors.perUserLimit = "Enter a whole number of 1 or more, or leave empty for unlimited.";
  }
  return errors;
}

const endValue = (d: RuleDraft) => (d.noEnd ? null : toApiValue(d.endsAt));
const limitValue = (d: RuleDraft) => (d.perUserLimit.trim() === "" ? null : Number(d.perUserLimit));

/** A full rule for POST. */
export const ruleBody = (d: RuleDraft): RuleBody => ({
  audience: d.audience,
  startsAt: toApiValue(d.startsAt),
  endsAt: endValue(d),
  perUserLimit: limitValue(d),
  isActive: d.isActive,
});

/** Only what changed, for PATCH. `endsAt: null` removes the end date. */
export function ruleDiff(next: RuleDraft, original: RuleDraft): RulePatchBody {
  const body: RulePatchBody = {};
  if (next.audience !== original.audience) body.audience = next.audience;
  if (toApiValue(next.startsAt) !== toApiValue(original.startsAt)) body.startsAt = toApiValue(next.startsAt);
  if (endValue(next) !== endValue(original)) body.endsAt = endValue(next);
  if (limitValue(next) !== limitValue(original)) body.perUserLimit = limitValue(next);
  if (next.isActive !== original.isActive) body.isActive = next.isActive;
  return body;
}
