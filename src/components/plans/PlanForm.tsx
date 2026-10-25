import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { plansApi } from "@/api/plans/api";
import { useCreatePlan, useUpdatePlan } from "@/api/plans/hooks";
import type { NewPlanBody, Plan, PlanPatchBody } from "@/api/plans/types";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { confirmLeave, useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { MB, validateImage } from "@/lib/imageFiles";
import { describePlanError } from "@/lib/planErrors";
import { defaultRuleDraft, isDefaultRule, ruleBody, validateRule, type RuleDraft } from "@/lib/ruleDraft";
import { PlanMoneyPreview } from "./PlanBits";
import RuleFields from "./RuleFields";

const MAX_AMOUNT = 1_000_000;
const POPULAR_TEXT_MAX = 30;

/** Rupees with at most 2 decimals, above 0, up to 1,000,000. */
function parseAmount(v: string): number | null {
  if (!/^\d+(\.\d{1,2})?$/.test(v.trim())) return null;
  const n = Number(v);
  return n > 0 && n <= MAX_AMOUNT ? n : null;
}

const parseInteger = (v: string) => (/^-?\d+$/.test(v.trim()) ? Number(v) : null);

interface FormState {
  name: string;
  planAmount: string;
  creditAmount: string;
  isPopular: boolean;
  popularText: string;
  isAds: boolean;
  limited: boolean;
  claimLimit: string;
  isActive: boolean;
  sortOrder: string;
}

const initialState = (plan?: Plan): FormState => ({
  name: plan?.name ?? "",
  planAmount: plan ? String(plan.planAmount) : "",
  creditAmount: plan ? String(plan.creditAmount) : "",
  isPopular: plan?.isPopular ?? false,
  popularText: plan?.popularText ?? "",
  isAds: plan?.isAds ?? false,
  limited: plan ? plan.claimLimit !== null : false,
  claimLimit: plan?.claimLimit != null ? String(plan.claimLimit) : "",
  isActive: plan?.isActive ?? true,
  sortOrder: plan ? String(plan.sortOrder) : "0",
});

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

const Check = ({ id, checked, onChange, children }: { id: string; checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) => (
  <label htmlFor={id} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
    <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {children}
  </label>
);

/** One form for both creating (no `plan`) and editing (with `plan`). */
export default function PlanForm({ plan }: { plan?: Plan }) {
  const navigate = useNavigate();
  const create = useCreatePlan();
  const update = useUpdatePlan(plan?.id ?? "");

  const initial = useMemo(() => initialState(plan), [plan]);
  const [form, setForm] = useState<FormState>(initial);
  const [rules, setRules] = useState<RuleDraft[]>([defaultRuleDraft()]);
  const [file, setFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const dirty =
    !saved &&
    (JSON.stringify(form) !== JSON.stringify(initial) ||
      file !== null ||
      removeImage ||
      (!plan && !(rules.length === 1 && isDefaultRule(rules[0]))));
  useUnsavedChanges(dirty);

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview]);
  const shownImage = removeImage ? null : (preview ?? plan?.imageUrl ?? null);

  const pay = parseAmount(form.planAmount);
  const get = parseAmount(form.creditAmount);

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    const name = form.name.trim();
    if (name.length < 2 || name.length > 60) e.name = "Name must be 2 to 60 characters.";
    const amountMsg = `Enter an amount above 0 and up to ${MAX_AMOUNT.toLocaleString("en-IN")}, with at most 2 decimals.`;
    if (pay === null) e.planAmount = amountMsg;
    if (get === null) e.creditAmount = amountMsg;
    if (form.isPopular && form.popularText.trim().length > POPULAR_TEXT_MAX)
      e.popularText = `At most ${POPULAR_TEXT_MAX} characters.`;
    if (form.limited) {
      const n = parseInteger(form.claimLimit);
      if (n === null || n < 1) e.claimLimit = "Enter a whole number of 1 or more.";
    }
    const order = parseInteger(form.sortOrder);
    if (order === null || order < -1000 || order > 100000) e.sortOrder = "Enter a whole number from -1000 to 100000.";
    if (file) {
      const problem = validateImage(file, 5 * MB);
      if (problem) e.image = problem;
    }
    if (!plan) {
      rules.forEach((r, i) => {
        for (const [k, v] of Object.entries(validateRule(r))) e[`rules.${i}.${k}`] = v;
      });
    }
    return e;
  }

  function buildCreate(imageKey: string | undefined): NewPlanBody {
    const body: NewPlanBody = {
      name: form.name.trim(),
      planAmount: pay!,
      creditAmount: get!,
      isPopular: form.isPopular,
      isAds: form.isAds,
      isActive: form.isActive,
      sortOrder: Number(form.sortOrder),
    };
    if (form.isPopular && form.popularText.trim()) body.popularText = form.popularText.trim();
    if (form.limited) body.claimLimit = Number(form.claimLimit);
    if (imageKey) body.planImageKey = imageKey;
    // Left at the default, the server adds "everybody, from now on, no end" itself.
    if (!(rules.length === 1 && isDefaultRule(rules[0]))) body.rules = rules.map(ruleBody);
    return body;
  }

  function buildPatch(imageKey: string | undefined): PlanPatchBody {
    const p = plan!;
    const body: PlanPatchBody = {};
    if (form.name.trim() !== p.name) body.name = form.name.trim();
    if (pay !== p.planAmount) body.planAmount = pay!;
    if (get !== p.creditAmount) body.creditAmount = get!;
    if (form.isPopular !== p.isPopular) body.isPopular = form.isPopular;
    const text = form.isPopular ? form.popularText.trim() : "";
    if (text !== (p.popularText ?? "")) body.popularText = text || null;
    if (form.isAds !== p.isAds) body.isAds = form.isAds;
    const limit = form.limited ? Number(form.claimLimit) : null;
    if (limit !== p.claimLimit) body.claimLimit = limit;
    if (form.isActive !== p.isActive) body.isActive = form.isActive;
    if (Number(form.sortOrder) !== p.sortOrder) body.sortOrder = Number(form.sortOrder);
    if (imageKey) body.planImageKey = imageKey;
    else if (removeImage && p.imageUrl) body.planImageKey = null;
    return body;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      setFormError("Please fix the highlighted fields.");
      return;
    }
    setFormError(null);

    setSaving(true);
    try {
      const imageKey = file ? await plansApi.uploadImage(file) : undefined;
      let id: string;
      if (plan) {
        const body = buildPatch(imageKey);
        if (Object.keys(body).length === 0) {
          setFormError("Nothing has changed.");
          return;
        }
        await update.mutateAsync(body);
        id = plan.id;
      } else {
        id = (await create.mutateAsync(buildCreate(imageKey))).id;
      }
      setSaved(true);
      navigate(`/plans/${id}`);
    } catch (error) {
      const view = describePlanError(error, "Could not save the plan.");
      const fields = { ...view.fields };
      // A rule-window problem belongs on the first rule's end date.
      if (fields.endsAt) {
        fields["rules.0.endsAt"] = fields.endsAt;
        delete fields.endsAt;
      }
      setErrors(fields);
      setFormError(Object.keys(fields).length ? "Please fix the highlighted fields." : view.message);
    } finally {
      setSaving(false);
    }
  }

  const err = (k: string) => errors[k];

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <section className="space-y-5 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
        <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Plan</h3>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" htmlFor="plan-name">
            <Input id="plan-name" value={form.name} onChange={(e) => set("name", e.target.value)} error={!!err("name")} hint={err("name") ?? "2 to 60 characters."} />
          </Field>
          <Field label="Sort order" htmlFor="plan-sort">
            <Input id="plan-sort" inputMode="numeric" value={form.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} error={!!err("sortOrder")} hint={err("sortOrder") ?? "Smaller shows first in the store."} />
          </Field>
          <Field label="User pays (₹)" htmlFor="plan-amount">
            <Input id="plan-amount" inputMode="decimal" value={form.planAmount} onChange={(e) => set("planAmount", e.target.value)} error={!!err("planAmount")} hint={err("planAmount") ?? "The rupees the user pays."} />
          </Field>
          <Field label="User receives, worth (₹)" htmlFor="plan-credit">
            <Input id="plan-credit" inputMode="decimal" value={form.creditAmount} onChange={(e) => set("creditAmount", e.target.value)} error={!!err("creditAmount")} hint={err("creditAmount") ?? "The rupees' worth of coins the wallet receives. Independent of what the user pays."} />
          </Field>
        </div>
        {pay !== null && get !== null && <PlanMoneyPreview pay={pay} get={get} />}
        {plan && (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Orders already placed keep the amounts they were created with.
          </p>
        )}

        <div>
          <Label htmlFor="plan-image">Picture</Label>
          <div className="flex flex-wrap items-center gap-4">
            {shownImage ? (
              <img src={shownImage} alt="" className="h-20 w-32 rounded-lg border border-gray-200 object-cover dark:border-gray-700" />
            ) : (
              <div className="flex h-20 w-32 items-center justify-center rounded-lg bg-gray-100 text-xs text-gray-400 dark:bg-white/5">No picture</div>
            )}
            <div className="space-y-2">
              <input
                id="plan-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setRemoveImage(false);
                }}
                className="block text-sm text-gray-500 file:me-4 file:rounded-lg file:border-0 file:bg-gray-100 file:px-4 file:py-2.5 file:text-sm file:text-gray-700 dark:text-gray-400 dark:file:bg-white/5 dark:file:text-gray-300"
              />
              {shownImage && (
                <button
                  type="button"
                  className="text-xs text-error-600 dark:text-error-500"
                  onClick={() => {
                    setFile(null);
                    setRemoveImage(true);
                  }}
                >
                  Remove picture
                </button>
              )}
            </div>
          </div>
          <p className={`mt-1.5 text-xs ${err("image") ? "text-error-500" : "text-gray-500 dark:text-gray-400"}`}>
            {err("image") ?? "JPEG, PNG or WebP, up to 5 MB."}
          </p>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
        <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">How it appears</h3>
        <Check id="plan-ads" checked={form.isAds} onChange={(v) => set("isAds", v)}>
          Show as banner (a poster in the app)
        </Check>
        <Check id="plan-popular" checked={form.isPopular} onChange={(v) => set("isPopular", v)}>
          Highlight with a ribbon, such as “Most Popular”
        </Check>
        {form.isPopular && (
          <div className="max-w-sm">
            <Label htmlFor="plan-popular-text">Ribbon text</Label>
            <Input id="plan-popular-text" value={form.popularText} onChange={(e) => set("popularText", e.target.value)} error={!!err("popularText")} hint={err("popularText") ?? `Up to ${POPULAR_TEXT_MAX} characters.`} />
          </div>
        )}
        <Check id="plan-limited" checked={form.limited} onChange={(v) => set("limited", v)}>
          Limit how many users can buy this
        </Check>
        {form.limited && (
          <div className="max-w-sm">
            <Label htmlFor="plan-limit">Total number of users</Label>
            <Input id="plan-limit" inputMode="numeric" value={form.claimLimit} onChange={(e) => set("claimLimit", e.target.value)} error={!!err("claimLimit")} hint={err("claimLimit") ?? "For example 1000 for a limited offer."} />
          </div>
        )}
        <Check id="plan-active" checked={form.isActive} onChange={(v) => set("isActive", v)}>
          Plan is switched on
        </Check>
      </section>

      {!plan && (
        <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <div>
            <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">When is it offered?</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              A plan is sold while <strong>any</strong> of its active rules is open. With no active rule it
              is not sold at all. Leave this as it is for “everybody, from now on, no end date”.
            </p>
          </div>
          {rules.map((rule, i) => (
            <div key={i} className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Rule {i + 1}</span>
                {rules.length > 1 && (
                  <button type="button" className="text-xs text-error-600 dark:text-error-500" onClick={() => setRules((rs) => rs.filter((_, j) => j !== i))}>
                    Remove
                  </button>
                )}
              </div>
              <RuleFields
                idPrefix={`rule-${i}`}
                value={rule}
                onChange={(next) => setRules((rs) => rs.map((r, j) => (j === i ? next : r)))}
                errors={Object.fromEntries(
                  Object.entries(errors)
                    .filter(([k]) => k.startsWith(`rules.${i}.`))
                    .map(([k, v]) => [k.slice(`rules.${i}.`.length), v]),
                )}
              />
            </div>
          ))}
          <Button type="button" size="sm" variant="outline" onClick={() => setRules((rs) => [...rs, defaultRuleDraft()])}>
            Add another rule
          </Button>
        </section>
      )}

      {formError && (
        <p role="alert" className="text-sm text-error-600 dark:text-error-500">
          {formError}
        </p>
      )}
      <div className="flex gap-3">
        <Button size="sm" disabled={saving}>
          {saving ? "Saving…" : plan ? "Save changes" : "Create plan"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={saving}
          onClick={() => confirmLeave(dirty) && navigate(plan ? `/plans/${plan.id}` : "/plans")}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
