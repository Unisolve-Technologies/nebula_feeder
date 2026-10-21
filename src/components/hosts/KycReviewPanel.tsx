import { useEffect, useState } from "react";
import { useReviewKyc, useRevealKyc } from "@/api/hosts/hooks";
import type { HostDetail, HostKyc, KycReviewBody } from "@/api/hosts/types";
import Checkbox from "@/components/form/input/Checkbox";
import Label from "@/components/form/Label";
import TextArea from "@/components/form/input/TextArea";
import Button from "@/components/ui/button/Button";
import { useCan } from "@/hooks/useCan";
import { describeError, isStateConflict } from "@/lib/errors";
import { formatDate, formatIST } from "@/lib/format";

const KYC_NOT_SUBMITTED = "KYC_NOT_SUBMITTED";

function DocImage({ url, label }: { url: string | null | undefined; label: string }) {
  if (!url) return <span className="text-gray-400">No image</span>;
  return (
    <a href={url} target="_blank" rel="noreferrer noopener" className="inline-block">
      {/* Signed, short-lived link: never log it, never put it in a URL of ours. */}
      <img
        src={url}
        alt={label}
        referrerPolicy="no-referrer"
        className="h-24 w-36 rounded-lg border border-gray-200 object-cover dark:border-gray-700"
      />
    </a>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:gap-4">
      <dt className="w-40 shrink-0 text-sm text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="text-sm text-gray-800 dark:text-white/90">{children}</dd>
    </div>
  );
}

/** Real numbers and images. Lives only in this component's state; gone on hide or leave. */
function DocumentsView({ host, revealed }: { host: HostDetail; revealed: HostKyc | undefined }) {
  const k = host.kyc;
  const dash = "—";
  return (
    <dl className="divide-y divide-gray-100 dark:divide-white/5">
      <Row label="Date of birth">{formatDate(revealed?.dob ?? k.dob)}</Row>
      <Row label="Aadhaar number">{revealed ? (revealed.aadhar.number ?? dash) : (k.aadhar.number ?? dash)}</Row>
      <Row label="Aadhaar image">
        {revealed ? <DocImage url={revealed.aadhar.imageUrl} label="Aadhaar" /> : k.aadhar.hasImage ? "Uploaded" : dash}
      </Row>
      <Row label="PAN number">{revealed ? (revealed.pan.number ?? dash) : (k.pan.number ?? dash)}</Row>
      <Row label="Name on PAN">{(revealed ? revealed.pan.name : k.pan.name) ?? dash}</Row>
      <Row label="PAN image">
        {revealed ? <DocImage url={revealed.pan.imageUrl} label="PAN card" /> : k.pan.hasImage ? "Uploaded" : dash}
      </Row>
      <Row label="Bank account">
        {revealed ? (revealed.bank.accountNumber ?? dash) : (k.bank.accountNumber ?? dash)}
      </Row>
      <Row label="Account holder">{(revealed ? revealed.bank.holderName : k.bank.holderName) ?? dash}</Row>
      <Row label="IFSC">{(revealed ? revealed.bank.ifscCode : k.bank.ifscCode) ?? dash}</Row>
      <Row label="Passbook image">
        {revealed ? (
          <DocImage url={revealed.bank.passbookUrl} label="Bank passbook" />
        ) : k.bank.hasPassbook ? (
          "Uploaded"
        ) : (
          dash
        )}
      </Row>
    </dl>
  );
}

function ReviewForm({ host }: { host: HostDetail }) {
  const k = host.kyc;
  const review = useReviewKyc(host.userId);
  const [aadhar, setAadhar] = useState(k.aadhar.isApproved);
  const [pan, setPan] = useState(k.pan.isApproved);
  const [bank, setBank] = useState(k.bank.isApproved);
  const [note, setNote] = useState(k.note ?? "");
  const [message, setMessage] = useState<string | null>(null);

  // A document can only be approved once the host has submitted it.
  const submitted = {
    aadhar: k.aadhar.number != null,
    pan: k.pan.number != null,
    bank: k.bank.accountNumber != null,
  };

  const body: KycReviewBody = {};
  if (aadhar !== k.aadhar.isApproved) body.isAadharApproved = aadhar;
  if (pan !== k.pan.isApproved) body.isPancardApproved = pan;
  if (bank !== k.bank.isApproved) body.isBankApproved = bank;
  if (note.trim() !== (k.note ?? "")) body.kycNote = note.trim() || null;
  const dirty = Object.keys(body).length > 0;

  const save = () => {
    setMessage(null);
    review.mutate(body, {
      onError: (error) => {
        const view = describeError(error, "Could not save the review.");
        setMessage(
          isStateConflict(error)
            ? "This host was already updated by someone else. The latest details are shown."
            : view.code === KYC_NOT_SUBMITTED
              ? "The host has not submitted that document yet."
              : view.message,
        );
      },
    });
  };

  const toggles = [
    ["Aadhaar verified", aadhar, setAadhar, submitted.aadhar, k.aadhar.isApproved],
    ["PAN verified", pan, setPan, submitted.pan, k.pan.isApproved],
    ["Bank verified", bank, setBank, submitted.bank, k.bank.isApproved],
  ] as const;

  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Verification happens outside this system. Record the result here.
      </p>
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        {toggles.map(([label, checked, set, isSubmitted, wasApproved]) => (
          <div key={label} title={isSubmitted ? undefined : "The host has not submitted this document"}>
            <Checkbox
              label={isSubmitted ? label : `${label} (not submitted)`}
              checked={checked}
              disabled={!isSubmitted && !wasApproved}
              onChange={set}
            />
          </div>
        ))}
      </div>

      <div className="rounded-xl border-2 border-brand-200 bg-brand-25 p-4 dark:border-brand-500/30 dark:bg-brand-500/5">
        <Label htmlFor="kyc-note" className="text-base text-gray-800 dark:text-white/90">
          Message to the host
        </Label>
        <p className="mb-3 text-sm text-gray-600 dark:text-gray-400">
          The host reads this in their app. Say exactly what to fix, for example “PAN name does not
          match the bank account holder”. Leave empty to clear it.
        </p>
        <TextArea rows={4} value={note} onChange={setNote} placeholder="Write a note for the host" />
      </div>

      {message && (
        <p role="alert" className="text-sm text-error-600 dark:text-error-500">
          {message}
        </p>
      )}
      <Button size="sm" disabled={!dirty || review.isPending} onClick={save}>
        {review.isPending ? "Saving…" : "Save review"}
      </Button>
    </div>
  );
}

export default function KycReviewPanel({ host }: { host: HostDetail }) {
  const can = useCan();
  const reveal = useRevealKyc(host.userId);
  const [expiredFor, setExpiredFor] = useState<number | null>(null);

  // Signed image links stop working after expiresInSec; say so instead of showing broken images.
  const expiresInSec = reveal.data?.expiresInSec;
  const loadedAt = reveal.submittedAt;
  useEffect(() => {
    if (!expiresInSec || !loadedAt) return;
    const timer = setTimeout(() => setExpiredFor(loadedAt), expiresInSec * 1000);
    return () => clearTimeout(timer);
  }, [expiresInSec, loadedAt]);
  const expired = expiredFor !== null && expiredFor === loadedAt;

  // KYC opens only after approval (form 2).
  if (host.status !== "approved" || !host.kyc.open) return null;

  const showReal = can("hosts.kyc");
  const revealed = reveal.data;
  const error = reveal.isError ? describeError(reveal.error, "Could not load the documents.") : null;

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">KYC</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {host.kyc.submittedAt ? `Submitted ${formatIST(host.kyc.submittedAt)}` : "Not submitted yet"}
          </p>
        </div>
        {showReal && (
          <div className="flex gap-2">
            {revealed ? (
              <>
                <Button size="sm" variant="outline" disabled={reveal.isPending} onClick={() => reveal.mutate()}>
                  {reveal.isPending ? "Reloading…" : "Reload"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => reveal.reset()}>
                  Hide documents
                </Button>
              </>
            ) : (
              <Button size="sm" variant="outline" disabled={reveal.isPending} onClick={() => reveal.mutate()}>
                {reveal.isPending ? "Loading…" : "View documents"}
              </Button>
            )}
          </div>
        )}
      </div>

      {showReal && !revealed && (
        <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
          Viewing the real numbers and images is logged against your account.
        </p>
      )}
      {error && (
        <p role="alert" className="mb-3 text-sm text-error-600 dark:text-error-500">
          {error.message}
        </p>
      )}
      {revealed && expired && (
        <p role="status" className="mb-3 text-sm text-warning-600 dark:text-orange-400">
          The image links have expired. Use Reload to get fresh ones.
        </p>
      )}

      <DocumentsView host={host} revealed={revealed} />

      {can("hosts.review") && (
        <div className="mt-6 border-t border-gray-100 pt-5 dark:border-white/5">
          <h4 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">Review</h4>
          <ReviewForm
            key={`${host.kyc.aadhar.isApproved}${host.kyc.pan.isApproved}${host.kyc.bank.isApproved}|${host.kyc.note ?? ""}|${host.kyc.submittedAt ?? ""}`}
            host={host}
          />
        </div>
      )}
    </section>
  );
}
