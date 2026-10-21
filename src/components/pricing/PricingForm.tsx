import { useState } from "react";
import type { PriceList, PricingInput } from "@/api/pricing/api";
import { useSetPricing } from "@/api/pricing/hooks";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { describeError } from "@/lib/errors";
import { formatRupees } from "@/lib/format";

type Kind = "audio" | "video";
type Period = "day" | "night";
type Share = "host" | "admin";
type Amounts = Record<Kind, Record<Period, Record<Share, string>>>;

const KINDS: Kind[] = ["audio", "video"];
const PERIODS: Period[] = ["day", "night"];
const MAX = 100000;

const blank = (): Amounts => ({
  audio: { day: { host: "", admin: "" }, night: { host: "", admin: "" } },
  video: { day: { host: "", admin: "" }, night: { host: "", admin: "" } },
});

function fromActive(p: PriceList): Amounts {
  const s = (n: number) => String(n);
  const cell = (c: { host: number; admin: number }) => ({ host: s(c.host), admin: s(c.admin) });
  return {
    audio: { day: cell(p.audio.day), night: cell(p.audio.night) },
    video: { day: cell(p.video.day), night: cell(p.video.night) },
  };
}

/** Rupees with at most 2 decimals, 0 to 100000. */
function parseAmount(v: string): number | null {
  if (!/^\d+(\.\d{1,2})?$/.test(v.trim())) return null;
  const n = Number(v);
  return n >= 0 && n <= MAX ? n : null;
}

const toPaise = (n: number) => Math.round(n * 100);
const pairTotal = (host: string, admin: string) => {
  const h = parseAmount(host);
  const a = parseAmount(admin);
  return h === null || a === null ? null : (toPaise(h) + toPaise(a)) / 100;
};

export default function PricingForm({ active }: { active: PriceList | undefined }) {
  const save = useSetPricing();
  const [amounts, setAmounts] = useState<Amounts>(active ? fromActive(active) : blank());
  const [start, setStart] = useState(active?.night.start ?? "22:00");
  const [end, setEnd] = useState(active?.night.end ?? "06:00");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const set = (k: Kind, p: Period, s: Share, value: string) => {
    setSaved(false);
    setAmounts((a) => ({ ...a, [k]: { ...a[k], [p]: { ...a[k][p], [s]: value } } }));
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    const parsed = {} as Record<Kind, Record<Period, { host: number; admin: number }>>;
    for (const k of KINDS) {
      parsed[k] = {} as Record<Period, { host: number; admin: number }>;
      for (const p of PERIODS) {
        const host = parseAmount(amounts[k][p].host);
        const admin = parseAmount(amounts[k][p].admin);
        if (host === null) found[`${k}.${p}.host`] = "Enter an amount (up to 2 decimals).";
        if (admin === null) found[`${k}.${p}.admin`] = "Enter an amount (up to 2 decimals).";
        if (host === 0 && admin === 0) found[`${k}.${p}.admin`] = "Host and admin cannot both be 0.";
        parsed[k][p] = { host: host ?? 0, admin: admin ?? 0 };
      }
    }
    if (start === end) found["night.end"] = "Night start and end cannot be the same.";
    setErrors(found);
    setSaved(false);
    if (Object.keys(found).length) {
      setFormError("Please fix the highlighted fields.");
      return;
    }
    setFormError(null);

    const input: PricingInput = {
      audio: parsed.audio,
      video: parsed.video,
      night: { start, end },
      ...(note.trim() && { note: note.trim() }),
    };
    save.mutate(input, {
      onSuccess: () => {
        setSaved(true);
        setNote("");
      },
      onError: (error) => {
        const view = describeError(error, "Could not save the prices.");
        setErrors(view.fields);
        setFormError(view.message);
      },
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <p className="rounded-lg bg-blue-light-50 px-4 py-3 text-sm text-blue-light-600 dark:bg-blue-light-500/15 dark:text-blue-light-500">
        Applies to calls that <strong>start after saving</strong>. Calls already running keep their
        old price. The same price applies to every host.
      </p>

      <div className="grid gap-5 lg:grid-cols-2">
        {KINDS.flatMap((k) =>
          PERIODS.map((p) => {
            const total = pairTotal(amounts[k][p].host, amounts[k][p].admin);
            return (
              <fieldset
                key={`${k}-${p}`}
                className="rounded-xl border border-gray-200 p-4 dark:border-gray-700"
              >
                <legend className="px-2 text-sm font-semibold capitalize text-gray-800 dark:text-white/90">
                  {k} · {p}
                </legend>
                <div className="grid grid-cols-2 gap-4">
                  {(["host", "admin"] as const).map((s) => {
                    const id = `${k}-${p}-${s}`;
                    const err = errors[`${k}.${p}.${s}`];
                    return (
                      <div key={s}>
                        <Label htmlFor={id}>{s === "host" ? "Host share (₹/min)" : "Admin share (₹/min)"}</Label>
                        <Input
                          id={id}
                          inputMode="decimal"
                          value={amounts[k][p][s]}
                          onChange={(e) => set(k, p, s, e.target.value)}
                          error={!!err}
                          hint={err}
                        />
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 text-sm text-gray-600 dark:text-gray-400" aria-live="polite">
                  Caller pays per minute:{" "}
                  <strong className="text-gray-800 dark:text-white/90">
                    {total === null ? "—" : formatRupees(total)}
                  </strong>
                </p>
              </fieldset>
            );
          }),
        )}
      </div>

      <fieldset className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
        <legend className="px-2 text-sm font-semibold text-gray-800 dark:text-white/90">
          Night hours (Indian time, 24-hour)
        </legend>
        <div className="grid max-w-md grid-cols-2 gap-4">
          <div>
            <Label htmlFor="night-start">Starts</Label>
            <Input id="night-start" type="time" value={start} onChange={(e) => setStart(e.target.value)} error={!!errors["night.start"]} hint={errors["night.start"]} />
          </div>
          <div>
            <Label htmlFor="night-end">Ends</Label>
            <Input id="night-end" type="time" value={end} onChange={(e) => setEnd(e.target.value)} error={!!errors["night.end"]} hint={errors["night.end"]} />
          </div>
        </div>
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          May cross midnight, for example 22:00 to 06:00.
        </p>
      </fieldset>

      <div className="max-w-xl">
        <Label htmlFor="pricing-note">Note (optional, up to 300 characters)</Label>
        <Input id="pricing-note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why the prices changed" />
      </div>

      {formError && (
        <p role="alert" className="text-sm text-error-600 dark:text-error-500">
          {formError}
        </p>
      )}
      {saved && (
        <p role="status" className="text-sm text-success-600 dark:text-success-500">
          Prices saved. They apply to calls that start from now.
        </p>
      )}
      <Button size="sm" disabled={save.isPending}>
        {save.isPending ? "Saving…" : "Save new prices"}
      </Button>
    </form>
  );
}
