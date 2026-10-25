import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { nowInputValue } from "@/lib/ist";
import type { RuleDraft } from "@/lib/ruleDraft";

interface RuleFieldsProps {
  /** Unique per rule on the page, so labels and ids stay distinct. */
  idPrefix: string;
  value: RuleDraft;
  onChange: (next: RuleDraft) => void;
  errors?: Record<string, string>;
}

const selectClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 focus:outline-hidden dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/** The fields of one visibility rule. All times are Indian time (IST), whatever the browser's zone. */
export default function RuleFields({ idPrefix, value, onChange, errors = {} }: RuleFieldsProps) {
  const set = <K extends keyof RuleDraft>(key: K, v: RuleDraft[K]) => onChange({ ...value, [key]: v });
  const id = (name: string) => `${idPrefix}-${name}`;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <Label htmlFor={id("audience")}>Who can buy it</Label>
        <select
          id={id("audience")}
          className={selectClass}
          value={value.audience}
          onChange={(e) => set("audience", e.target.value as RuleDraft["audience"])}
        >
          <option value="all">Everybody</option>
          <option value="new_users">New users only</option>
        </select>
        <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
          “New users” are people who have never completed a recharge.
        </p>
      </div>

      <div>
        <Label htmlFor={id("limit")}>Purchases per user</Label>
        <Input
          id={id("limit")}
          inputMode="numeric"
          placeholder="Unlimited"
          value={value.perUserLimit}
          onChange={(e) => set("perUserLimit", e.target.value)}
          error={!!errors.perUserLimit}
          hint={errors.perUserLimit ?? "1 = a one-time offer. Empty = unlimited."}
        />
      </div>

      <div>
        <Label htmlFor={id("starts")}>Opens (IST)</Label>
        <Input
          id={id("starts")}
          type="datetime-local"
          step={60}
          value={value.startsAt}
          onChange={(e) => set("startsAt", e.target.value)}
          error={!!errors.startsAt}
          hint={errors.startsAt ?? "Empty = already open."}
        />
        <button
          type="button"
          className="mt-1 text-xs text-brand-500 hover:text-brand-600 dark:text-brand-400"
          onClick={() => set("startsAt", nowInputValue())}
        >
          Set to now
        </button>
      </div>

      <div>
        <Label htmlFor={id("ends")}>Closes (IST)</Label>
        <label className="mb-2 flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
          <input
            type="checkbox"
            checked={value.noEnd}
            onChange={(e) => set("noEnd", e.target.checked)}
          />
          No end date
        </label>
        {!value.noEnd && (
          <Input
            id={id("ends")}
            type="datetime-local"
            step={60}
            min={value.startsAt || undefined}
            value={value.endsAt}
            onChange={(e) => set("endsAt", e.target.value)}
            error={!!errors.endsAt}
            hint={errors.endsAt}
          />
        )}
        {value.noEnd && errors.endsAt && <p className="mt-1.5 text-xs text-error-500">{errors.endsAt}</p>}
      </div>

      <label className="flex items-center gap-2 text-sm text-gray-700 sm:col-span-2 dark:text-gray-300">
        <input
          type="checkbox"
          checked={value.isActive}
          onChange={(e) => set("isActive", e.target.checked)}
        />
        Rule is active
      </label>
    </div>
  );
}
