import type { AccessModule } from "@/api/access/api";
import Button from "@/components/ui/button/Button";
import { Checkbox } from "@/components/ui/checkbox";
import { SENSITIVE_WARNING, nonSensitiveKeys, toggleKey } from "@/lib/access";
import { cn } from "@/utils";

export function SensitiveWarning({ id }: { id?: string }) {
  return (
    <p id={id} role="note" className="mt-1 rounded-md bg-error-50 px-2 py-1.5 text-xs font-medium text-error-700 dark:bg-error-500/10 dark:text-error-400">
      {SENSITIVE_WARNING}
    </p>
  );
}

interface ModulePickerProps {
  modules: AccessModule[];
  selected: string[];
  onChange: (keys: string[]) => void;
  disabled?: boolean;
}

/** The modules an admin is given, as checkbox cards. A sensitive module is never pre-selected. */
export function ModulePicker({ modules, selected, onChange, disabled }: ModulePickerProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {selected.length} of {modules.length} selected
        </p>
        <Button type="button" size="sm" variant="outline" className="!px-3 !py-2" disabled={disabled} onClick={() => onChange(nonSensitiveKeys(modules))}>
          Select all non-sensitive
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {modules.map((m) => {
          const checked = selected.includes(m.key);
          const warnId = `warn-${m.key}`;
          return (
            <label
              key={m.key}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border p-3",
                checked ? "border-brand-500 bg-brand-50/50 dark:bg-brand-500/10" : "border-gray-200 dark:border-gray-800",
                m.sensitive && "border-error-300 dark:border-error-500/40",
                disabled && "cursor-not-allowed opacity-60",
              )}
            >
              <Checkbox checked={checked} disabled={disabled} aria-describedby={m.sensitive ? warnId : undefined} onCheckedChange={(c) => onChange(toggleKey(selected, m.key, c === true))} />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-gray-800 dark:text-white/90">{m.label}</span>
                <span className="block text-xs text-gray-500 dark:text-gray-400">{m.description}</span>
                {m.sensitive && <SensitiveWarning id={warnId} />}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

interface PermissionPickerProps {
  modules: AccessModule[];
  selected: string[];
  onChange: (keys: string[]) => void;
  /** Selected keys the server refused or the catalog no longer holds. */
  invalid?: string[];
  disabled?: boolean;
}

/** The permissions of a role, grouped by module, with a select-all toggle per module. */
export function PermissionPicker({ modules, selected, onChange, invalid = [], disabled }: PermissionPickerProps) {
  return (
    <div className="space-y-4">
      {modules.map((m) => {
        const keys = m.permissions.map((p) => p.key);
        const picked = keys.filter((k) => selected.includes(k));
        const all = picked.length === keys.length;
        return (
          <fieldset key={m.key} className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
            <legend className="px-1 text-sm font-semibold text-gray-800 dark:text-white/90">{m.label}</legend>
            <label className="mb-2 flex cursor-pointer items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
              <Checkbox
                checked={all}
                indeterminate={picked.length > 0 && !all}
                disabled={disabled}
                onCheckedChange={(c) => onChange(c === true ? [...new Set([...selected, ...keys])] : selected.filter((k) => !keys.includes(k)))}
              />
              Select all in {m.label}
            </label>
            {m.sensitive && <SensitiveWarning />}
            <ul className="mt-2 space-y-2">
              {m.permissions.map((p) => {
                const bad = invalid.includes(p.key);
                return (
                  <li key={p.key}>
                    <label className={cn("flex cursor-pointer items-start gap-2", bad && "rounded-md bg-error-50 p-1 dark:bg-error-500/10")}>
                      <Checkbox checked={selected.includes(p.key)} disabled={disabled} aria-invalid={bad} onCheckedChange={(c) => onChange(toggleKey(selected, p.key, c === true))} />
                      <span>
                        <span className="block font-mono text-xs text-gray-800 dark:text-white/90">{p.key}</span>
                        <span className="block text-xs text-gray-500 dark:text-gray-400">{p.description}</span>
                        {bad && <span className="block text-xs text-error-600 dark:text-error-500">You do not hold this permission</span>}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        );
      })}
    </div>
  );
}
