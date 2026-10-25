import { useState } from "react";
import { useAddRule, useUpdateRule } from "@/api/plans/hooks";
import type { Plan, PlanRule } from "@/api/plans/types";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { describePlanError } from "@/lib/planErrors";
import {
  defaultRuleDraft,
  draftFromRule,
  ruleBody,
  ruleDiff,
  validateRule,
  type RuleDraft,
} from "@/lib/ruleDraft";
import RuleFields from "./RuleFields";

interface RuleDialogProps {
  plan: Plan;
  /** Editing this rule; omit to add a new one. */
  rule?: PlanRule;
  onClose: () => void;
}

export default function RuleDialog({ plan, rule, onClose }: RuleDialogProps) {
  const add = useAddRule(plan.id);
  const update = useUpdateRule(plan.id);
  const original = rule ? draftFromRule(rule) : null;
  const [draft, setDraft] = useState<RuleDraft>(original ?? defaultRuleDraft());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const saving = add.isPending || update.isPending;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const found = validateRule(draft);
    setErrors(found);
    if (Object.keys(found).length) return;

    const onError = (error: unknown) => {
      const view = describePlanError(error, "Could not save the rule.");
      setErrors(view.fields);
      setFormError(Object.keys(view.fields).length ? "Please fix the highlighted fields." : view.message);
    };

    if (rule && original) {
      const body = ruleDiff(draft, original);
      if (Object.keys(body).length === 0) {
        setFormError("Nothing has changed.");
        return;
      }
      update.mutate({ ruleId: rule.id, body }, { onSuccess: onClose, onError });
    } else {
      add.mutate(ruleBody(draft), { onSuccess: onClose, onError });
    }
  }

  return (
    <Modal isOpen onClose={saving ? () => undefined : onClose} showCloseButton={false} className="m-4 max-w-[640px] p-6">
      <form onSubmit={submit} noValidate className="space-y-5" aria-label={rule ? "Edit rule" : "Add rule"}>
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
          {rule ? "Edit rule" : "Add a rule"}
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          The plan is on sale while any active rule is open. Times are Indian time (IST). Rules are never
          deleted; switch one off to stop it.
        </p>
        <RuleFields idPrefix="rule-dialog" value={draft} onChange={setDraft} errors={errors} />
        {formError && (
          <p role="alert" className="text-sm text-error-600 dark:text-error-500">
            {formError}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button type="button" size="sm" variant="outline" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" disabled={saving}>
            {saving ? "Saving…" : rule ? "Save rule" : "Add rule"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
