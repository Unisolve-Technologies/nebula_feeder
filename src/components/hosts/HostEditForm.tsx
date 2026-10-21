import { useState } from "react";
import { useNavigate } from "react-router";
import { hostsApi } from "@/api/hosts/api";
import { useEditHost, useRevealKyc } from "@/api/hosts/hooks";
import type { HostDetail, HostEditBody, UploadPurpose } from "@/api/hosts/types";
import { useLanguages, useStates, useDistricts } from "@/api/reference/hooks";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Label from "@/components/form/Label";
import MultiSelect from "@/components/form/MultiSelect";
import Button from "@/components/ui/button/Button";
import { useCan } from "@/hooks/useCan";
import { describeError } from "@/lib/errors";
import {
  normalizeAadhaar,
  normalizeIfsc,
  normalizePan,
  validateAadhaar,
  validateBankAccount,
  validateDob,
  validateIfsc,
  validateNickName,
  validatePan,
} from "@/lib/validators";
import { MB, validateImage } from "@/lib/imageFiles";
import FileField from "./FileField";

const selectClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 shadow-theme-xs focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 focus:outline-hidden disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

// Server error codes that belong to one field.
const CODE_TO_FIELD: Record<string, string> = {
  NICKNAME_TAKEN: "nickName",
  DUPLICATE_AADHAR: "aadharNumber",
  DUPLICATE_PAN: "panNumber",
  DUPLICATE_BANK_ACCOUNT: "bankAccountNumber",
};

type FileKey = "profilePic" | "aadharImage" | "panImage" | "passbookImage";
const FILES: { key: FileKey; purpose: UploadPurpose; bodyKey: keyof HostEditBody; label: string; max: number }[] = [
  { key: "profilePic", purpose: "profile_pic", bodyKey: "profilePicKey", label: "Profile picture", max: 5 * MB },
  { key: "aadharImage", purpose: "aadhar", bodyKey: "aadharImageKey", label: "Aadhaar image", max: 8 * MB },
  { key: "panImage", purpose: "pan", bodyKey: "panImageKey", label: "PAN image", max: 8 * MB },
  { key: "passbookImage", purpose: "passbook", bodyKey: "bankPassbookImageKey", label: "Passbook image", max: 8 * MB },
];

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && <p className="mt-1.5 text-xs text-error-500">{error}</p>}
    </div>
  );
}

export default function HostEditForm({ host }: { host: HostDetail }) {
  const navigate = useNavigate();
  const can = useCan();
  const edit = useEditHost(host.userId);
  const reveal = useRevealKyc(host.userId);
  const languages = useLanguages();
  const states = useStates();
  const k = host.kyc;

  const [firstName, setFirstName] = useState(host.firstName);
  const [lastName, setLastName] = useState(host.lastName);
  const [nickName, setNickName] = useState(host.nickName);
  const [gender, setGender] = useState<string>(host.gender);
  const [stateId, setStateId] = useState(host.state.id);
  const [districtId, setDistrictId] = useState(host.district.id);
  const [spoken, setSpoken] = useState<string[]>(host.spokenLanguages);
  const [dob, setDob] = useState(k.dob ?? "");
  const [note, setNote] = useState(k.note ?? "");
  const [panName, setPanName] = useState(k.pan.name ?? "");
  const [holder, setHolder] = useState(k.bank.holderName ?? "");
  const [ifsc, setIfsc] = useState(k.bank.ifscCode ?? "");
  // The three numbers are only editable after the audited reveal fills them in.
  const [aadhar, setAadhar] = useState("");
  const [pan, setPan] = useState("");
  const [account, setAccount] = useState("");
  const [files, setFiles] = useState<Record<FileKey, File | null>>({
    profilePic: null,
    aadharImage: null,
    panImage: null,
    passbookImage: null,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);

  const districts = useDistricts(stateId);
  const real = reveal.data;
  const canViewIdentity = can("hosts.kyc");

  const openIdentity = () =>
    reveal.mutate(undefined, {
      onSuccess: (data) => {
        setAadhar(data.aadhar.number ?? "");
        setPan(data.pan.number ?? "");
        setAccount(data.bank.accountNumber ?? "");
      },
    });

  /** Only the fields that changed. Returns the body plus which approvals it would reset. */
  function buildBody() {
    const body: HostEditBody = {};
    const resets: string[] = [];
    if (firstName.trim() !== host.firstName) body.firstName = firstName.trim();
    if (lastName.trim() !== host.lastName) body.lastName = lastName.trim();
    if (nickName.trim() !== host.nickName) body.nickName = nickName.trim();
    if (gender !== host.gender) body.gender = gender as HostEditBody["gender"];
    if (stateId !== host.state.id || districtId !== host.district.id) {
      body.stateId = stateId;
      body.districtId = districtId;
    }
    if ([...spoken].sort().join() !== [...host.spokenLanguages].sort().join()) body.spokenLanguages = spoken;
    if (dob && dob !== (k.dob ?? "")) body.dob = dob;
    if (note.trim() !== (k.note ?? "")) body.kycNote = note.trim() || null;

    if (real) {
      if (normalizeAadhaar(aadhar) !== (real.aadhar.number ?? "")) body.aadharNumber = normalizeAadhaar(aadhar);
      if (normalizePan(pan) !== (real.pan.number ?? "")) body.panNumber = normalizePan(pan);
      if (account.trim() !== (real.bank.accountNumber ?? "")) body.bankAccountNumber = account.trim();
    }
    if (panName.trim() !== (k.pan.name ?? "")) body.panName = panName.trim();
    if (holder.trim() !== (k.bank.holderName ?? "")) body.bankAccountHolderName = holder.trim();
    if (normalizeIfsc(ifsc) !== (k.bank.ifscCode ?? "")) body.ifscCode = normalizeIfsc(ifsc);

    if (body.aadharNumber !== undefined || files.aadharImage) resets.push("Aadhaar");
    if (body.panNumber !== undefined || body.panName !== undefined || files.panImage) resets.push("PAN");
    if (
      body.bankAccountNumber !== undefined ||
      body.bankAccountHolderName !== undefined ||
      body.ifscCode !== undefined ||
      files.passbookImage
    )
      resets.push("Bank");
    return { body, resets };
  }

  function validate(body: HostEditBody) {
    const e: Record<string, string> = {};
    const check = (field: string, message: string | null) => message && (e[field] = message);
    if (body.firstName !== undefined && !body.firstName) e.firstName = "Required.";
    if (body.lastName !== undefined && !body.lastName) e.lastName = "Required.";
    if (body.nickName !== undefined) check("nickName", validateNickName(body.nickName));
    if (body.stateId !== undefined && !body.districtId) e.districtId = "Pick a district of the selected state.";
    if (body.spokenLanguages !== undefined && body.spokenLanguages.length === 0) e.spokenLanguages = "Pick at least one language.";
    if (body.dob !== undefined) check("dob", validateDob(body.dob));
    if (body.aadharNumber !== undefined) check("aadharNumber", validateAadhaar(body.aadharNumber));
    if (body.panNumber !== undefined) check("panNumber", validatePan(body.panNumber));
    if (body.bankAccountNumber !== undefined) check("bankAccountNumber", validateBankAccount(body.bankAccountNumber));
    if (body.ifscCode !== undefined) check("ifscCode", validateIfsc(body.ifscCode));
    for (const f of FILES) {
      const file = files[f.key];
      if (file) check(f.key, validateImage(file, f.max));
    }
    return e;
  }

  async function save(body: HostEditBody) {
    setSaving(true);
    setFormError(null);
    try {
      // Upload replaced images first, then send their keys with the other changes.
      const next: HostEditBody = { ...body };
      for (const f of FILES) {
        const file = files[f.key];
        if (file) (next as Record<string, unknown>)[f.bodyKey] = await hostsApi.uploadFile(host.userId, f.purpose, file);
      }
      await edit.mutateAsync(next);
      navigate(`/hosts/${host.userId}`);
    } catch (error) {
      const view = describeError(error, "Could not save the changes.");
      const fieldErrors = { ...view.fields };
      const codeField = view.code && CODE_TO_FIELD[view.code];
      if (codeField) fieldErrors[codeField] = view.message;
      setErrors(fieldErrors);
      setFormError(Object.keys(fieldErrors).length ? "Please fix the highlighted fields." : view.message);
    } finally {
      setSaving(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const { body, resets } = buildBody();
    const hasFiles = FILES.some((f) => files[f.key]);
    if (Object.keys(body).length === 0 && !hasFiles) {
      setFormError("Nothing has changed.");
      return;
    }
    const found = validate(body);
    setErrors(found);
    if (Object.keys(found).length) {
      setFormError("Please fix the highlighted fields.");
      return;
    }
    setFormError(null);
    if (resets.length) setConfirmReset(resets);
    else void save(body);
  }

  const stateOptions = states.data ?? [];
  const languageOptions = (languages.data ?? [])
    .filter((l) => l.isActive || spoken.includes(l.code))
    .map((l) => ({ value: l.code, text: l.name }));

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <section className="space-y-5 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
        <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Profile</h3>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="First name" htmlFor="firstName" error={errors.firstName}>
            <Input id="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} error={!!errors.firstName} />
          </Field>
          <Field label="Last name" htmlFor="lastName" error={errors.lastName}>
            <Input id="lastName" value={lastName} onChange={(e) => setLastName(e.target.value)} error={!!errors.lastName} />
          </Field>
          <Field label="Nick name" htmlFor="nickName" error={errors.nickName}>
            <Input id="nickName" value={nickName} onChange={(e) => setNickName(e.target.value)} error={!!errors.nickName} />
          </Field>
          <Field label="Gender" htmlFor="gender">
            <select id="gender" className={selectClass} value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </Field>
          <Field label="State" htmlFor="stateId">
            <select
              id="stateId"
              className={selectClass}
              value={stateId}
              onChange={(e) => {
                setStateId(e.target.value);
                setDistrictId(""); // a district of the new state is required
              }}
            >
              {stateOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.isActive === false ? " (inactive)" : ""}
                </option>
              ))}
              {!stateOptions.some((s) => s.id === host.state.id) && <option value={host.state.id}>{host.state.name}</option>}
            </select>
          </Field>
          <Field label="District" htmlFor="districtId" error={errors.districtId}>
            <select
              id="districtId"
              className={selectClass}
              value={districtId}
              disabled={districts.isPending}
              onChange={(e) => setDistrictId(e.target.value)}
            >
              <option value="" disabled>
                {districts.isPending ? "Loading…" : "Select a district"}
              </option>
              {(districts.data ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <MultiSelect label="Spoken languages" options={languageOptions} value={spoken} onChange={setSpoken} />
            {errors.spokenLanguages && <p className="mt-1.5 text-xs text-error-500">{errors.spokenLanguages}</p>}
          </div>
          <Field label="Date of birth" htmlFor="dob" error={errors.dob}>
            <Input id="dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} error={!!errors.dob} />
          </Field>
        </div>
        <FileField
          id="profilePic"
          label="Profile picture"
          file={files.profilePic}
          hasCurrent={!!host.profilePicUrl}
          error={errors.profilePic}
          hint="JPEG, PNG or WebP, up to 5 MB."
          onChange={(f) => setFiles((s) => ({ ...s, profilePic: f }))}
        />
      </section>

      <section className="space-y-5 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
        <div>
          <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Identity and bank</h3>
          <p className="mt-1 text-sm text-warning-600 dark:text-orange-400">
            Changing any Aadhaar, PAN or bank detail or image resets that document to “not verified”.
          </p>
        </div>

        {!real ? (
          <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
            {canViewIdentity ? (
              <>
                <p className="mb-3 text-sm text-gray-600 dark:text-gray-400">
                  The Aadhaar, PAN and account numbers are hidden. Opening them loads the real values, and{" "}
                  <strong>viewing is logged against your account</strong>.
                </p>
                <Button type="button" size="sm" variant="outline" disabled={reveal.isPending} onClick={openIdentity}>
                  {reveal.isPending ? "Loading…" : "Show and edit numbers"}
                </Button>
                {reveal.isError && (
                  <p role="alert" className="mt-2 text-sm text-error-600 dark:text-error-500">
                    {describeError(reveal.error).message}
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-gray-600 dark:text-gray-400">
                You do not have permission to view or change the numbers (hosts.kyc). Masked: Aadhaar{" "}
                {k.aadhar.number ?? "—"}, PAN {k.pan.number ?? "—"}, account {k.bank.accountNumber ?? "—"}.
              </p>
            )}
          </div>
        ) : null}

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Aadhaar number" htmlFor="aadharNumber" error={errors.aadharNumber}>
            <Input id="aadharNumber" inputMode="numeric" autoComplete="off" disabled={!real} value={aadhar} onChange={(e) => setAadhar(e.target.value)} error={!!errors.aadharNumber} />
          </Field>
          <Field label="PAN number" htmlFor="panNumber" error={errors.panNumber}>
            <Input id="panNumber" autoComplete="off" disabled={!real} value={pan} onChange={(e) => setPan(e.target.value)} error={!!errors.panNumber} />
          </Field>
          <Field label="Name on PAN" htmlFor="panName" error={errors.panName}>
            <Input id="panName" value={panName} onChange={(e) => setPanName(e.target.value)} error={!!errors.panName} />
          </Field>
          <Field label="Bank account number" htmlFor="bankAccountNumber" error={errors.bankAccountNumber}>
            <Input id="bankAccountNumber" inputMode="numeric" autoComplete="off" disabled={!real} value={account} onChange={(e) => setAccount(e.target.value)} error={!!errors.bankAccountNumber} />
          </Field>
          <Field label="Account holder name" htmlFor="holder" error={errors.bankAccountHolderName}>
            <Input id="holder" value={holder} onChange={(e) => setHolder(e.target.value)} error={!!errors.bankAccountHolderName} />
          </Field>
          <Field label="IFSC" htmlFor="ifscCode" error={errors.ifscCode}>
            <Input id="ifscCode" value={ifsc} onChange={(e) => setIfsc(e.target.value)} error={!!errors.ifscCode} />
          </Field>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <FileField id="aadharImage" label="Aadhaar image" file={files.aadharImage} hasCurrent={k.aadhar.hasImage} error={errors.aadharImage} hint="Up to 8 MB." onChange={(f) => setFiles((s) => ({ ...s, aadharImage: f }))} />
          <FileField id="panImage" label="PAN image" file={files.panImage} hasCurrent={k.pan.hasImage} error={errors.panImage} hint="Up to 8 MB." onChange={(f) => setFiles((s) => ({ ...s, panImage: f }))} />
          <FileField id="passbookImage" label="Passbook image" file={files.passbookImage} hasCurrent={k.bank.hasPassbook} error={errors.passbookImage} hint="Up to 8 MB." onChange={(f) => setFiles((s) => ({ ...s, passbookImage: f }))} />
        </div>

        <div>
          <Label htmlFor="kycNote">Message to the host (KYC note)</Label>
          <TextArea rows={3} value={note} onChange={setNote} placeholder="Shown to the host in their app. Leave empty to clear." />
        </div>
      </section>

      {formError && (
        <p role="alert" className="text-sm text-error-600 dark:text-error-500">
          {formError}
        </p>
      )}
      <div className="flex gap-3">
        <Button size="sm" disabled={saving}>
          {saving ? "Saving…" : "Save changes"}
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => navigate(`/hosts/${host.userId}`)}>
          Cancel
        </Button>
      </div>

      <ConfirmDialog
        isOpen={confirmReset !== null}
        title="Reset verification?"
        description={`Saving these changes marks ${confirmReset?.join(", ")} as “not verified”. It will need to be verified again.`}
        confirmLabel="Save anyway"
        loading={saving}
        onCancel={() => setConfirmReset(null)}
        onConfirm={() => {
          setConfirmReset(null);
          void save(buildBody().body);
        }}
      />
    </form>
  );
}
