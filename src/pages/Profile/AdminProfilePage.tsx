import { useState } from "react";
import { useChangePassword } from "@/api/adminAuth/mutations";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import QueryStatus from "@/components/reference/QueryStatus";
import Button from "@/components/ui/button/Button";
import { useAdminMe } from "@/hooks/useCan";
import { describeError } from "@/lib/errors";

const MIN = 12;

function ChangePassword() {
  const change = useChangePassword();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setDone(false);
    const found: Record<string, string> = {};
    if (!current) found.currentPassword = "Enter your current password.";
    if (next.length < MIN) found.newPassword = `Use at least ${MIN} characters.`;
    if (confirm !== next) found.confirm = "The passwords do not match.";
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    change.mutate(
      { currentPassword: current, newPassword: next },
      {
        onSuccess: () => {
          setDone(true);
          setCurrent("");
          setNext("");
          setConfirm("");
        },
        onError: (error) => {
          const view = describeError(error, "Could not change the password.");
          if (view.code === "WRONG_PASSWORD") setErrors({ currentPassword: "That is not your current password." });
          else if (Object.keys(view.fields).length) setErrors(view.fields);
          else setFormError(view.message);
        },
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-md space-y-5">
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Changing your password signs out your other sessions.
      </p>
      <div>
        <Label htmlFor="current-password">Current password</Label>
        <Input id="current-password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} error={!!errors.currentPassword} hint={errors.currentPassword} />
      </div>
      <div>
        <Label htmlFor="new-password">New password</Label>
        <Input id="new-password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} error={!!errors.newPassword} hint={errors.newPassword ?? `At least ${MIN} characters.`} />
      </div>
      <div>
        <Label htmlFor="confirm-password">Confirm new password</Label>
        <Input id="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={!!errors.confirm} hint={errors.confirm} />
      </div>
      {formError && (
        <p role="alert" className="text-sm text-error-600 dark:text-error-500">
          {formError}
        </p>
      )}
      {done && (
        <p role="status" className="text-sm text-success-600 dark:text-success-500">
          Password changed.
        </p>
      )}
      <Button size="sm" disabled={change.isPending}>
        {change.isPending ? "Saving…" : "Change password"}
      </Button>
    </form>
  );
}

export default function AdminProfilePage() {
  const me = useAdminMe();
  return (
    <>
      <PageMeta title="My account | Nebula Admin" description="Your admin profile and password." />
      <PageBreadcrumb pageTitle="My account" />
      <div className="space-y-6">
        <section className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
          <h3 className="mb-4 text-base font-semibold text-gray-800 dark:text-white/90">Profile</h3>
          <QueryStatus
            isPending={me.isPending}
            isError={me.isError}
            error={me.error}
            isEmpty={false}
            emptyMessage=""
            onRetry={() => me.refetch()}
          >
            {me.data && (
              <dl className="grid gap-4 sm:grid-cols-2">
                <div><dt className="text-xs text-gray-500 dark:text-gray-400">Name</dt><dd className="text-sm text-gray-800 dark:text-white/90">{me.data.name ?? "—"}</dd></div>
                <div><dt className="text-xs text-gray-500 dark:text-gray-400">Email</dt><dd className="text-sm text-gray-800 dark:text-white/90">{me.data.email}</dd></div>
                <div><dt className="text-xs text-gray-500 dark:text-gray-400">Role</dt><dd className="text-sm capitalize text-gray-800 dark:text-white/90">{me.data.role.replace("_", " ")}</dd></div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-gray-500 dark:text-gray-400">Permissions</dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {me.data.permissions.length === 0 ? (
                      <span className="text-sm text-gray-500">None</span>
                    ) : (
                      me.data.permissions.map((p) => (
                        <span key={p} className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-700 dark:bg-white/5 dark:text-gray-300">{p}</span>
                      ))
                    )}
                  </dd>
                </div>
              </dl>
            )}
          </QueryStatus>
        </section>
        <section className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
          <h3 className="mb-4 text-base font-semibold text-gray-800 dark:text-white/90">Change password</h3>
          <ChangePassword />
        </section>
      </div>
    </>
  );
}
