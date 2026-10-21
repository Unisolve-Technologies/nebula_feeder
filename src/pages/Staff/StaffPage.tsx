import { useState } from "react";
import type { StaffAccount } from "@/api/staff/api";
import { useCreateStaff, useResetStaffPassword, useSetStaffStatus, useStaffList } from "@/api/staff/hooks";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import QueryStatus from "@/components/reference/QueryStatus";
import ReferenceTable, { cellClass } from "@/components/reference/ReferenceTable";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { TableCell, TableRow } from "@/components/ui/table";
import { useAdminSession } from "@/hooks/useAdminSession";
import { describeError } from "@/lib/errors";
import { formatIST } from "@/lib/format";

const MIN_PASSWORD = 12;
const selectClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

function AddStaffDialog({ onClose }: { onClose: () => void }) {
  const create = useCreateStaff();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"admin" | "staff">("staff");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const submit = () => {
    const found: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) found.email = "Enter a valid email.";
    if (!name.trim()) found.name = "Enter a name.";
    if (password.length < MIN_PASSWORD) found.password = `Use at least ${MIN_PASSWORD} characters.`;
    setErrors(found);
    if (Object.keys(found).length) return;
    create.mutate(
      { email: email.trim(), name: name.trim(), role, password },
      {
        onSuccess: onClose,
        onError: (error) => {
          const view = describeError(error, "Could not create the account.");
          const fields = { ...view.fields };
          if (view.code === "EMAIL_TAKEN") fields.email = "An account with this email already exists.";
          setErrors(fields);
          setFormError(Object.keys(fields).length ? null : view.message);
        },
      },
    );
  };

  return (
    <ConfirmDialog
      isOpen
      title="Add an admin or staff account"
      description="You set the first password. Share it with them privately."
      confirmLabel="Create account"
      loading={create.isPending}
      error={formError}
      onCancel={onClose}
      onConfirm={submit}
    >
      <div className="space-y-4">
        <div>
          <Label htmlFor="staff-email">Email</Label>
          <Input id="staff-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={!!errors.email} hint={errors.email} />
        </div>
        <div>
          <Label htmlFor="staff-name">Name</Label>
          <Input id="staff-name" value={name} onChange={(e) => setName(e.target.value)} error={!!errors.name} hint={errors.name} />
        </div>
        <div>
          <Label htmlFor="staff-role">Role</Label>
          <select id="staff-role" className={selectClass} value={role} onChange={(e) => setRole(e.target.value as "admin" | "staff")}>
            <option value="staff">Staff</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div>
          <Label htmlFor="staff-password">Initial password</Label>
          <Input id="staff-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={!!errors.password} hint={errors.password ?? `At least ${MIN_PASSWORD} characters.`} />
        </div>
      </div>
    </ConfirmDialog>
  );
}

function ResetPasswordDialog({ account, onClose }: { account: StaffAccount; onClose: () => void }) {
  const reset = useResetStaffPassword();
  const [password, setPassword] = useState("");
  return (
    <ConfirmDialog
      isOpen
      title={`Reset password for ${account.email}`}
      description="They are signed out everywhere and must use the new password."
      confirmLabel="Reset password"
      destructive
      loading={reset.isPending}
      canConfirm={password.length >= MIN_PASSWORD}
      error={reset.isError ? describeError(reset.error).message : null}
      onCancel={onClose}
      onConfirm={() => reset.mutate({ id: account.id, newPassword: password }, { onSuccess: onClose })}
    >
      <Label htmlFor="reset-password">New password</Label>
      <Input id="reset-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} hint={`At least ${MIN_PASSWORD} characters.`} />
    </ConfirmDialog>
  );
}

export default function StaffPage() {
  const session = useAdminSession();
  const list = useStaffList();
  const setStatus = useSetStaffStatus();
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState<StaffAccount | null>(null);
  const [pending, setPending] = useState<StaffAccount | null>(null);

  const accounts = list.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <>
      <PageMeta title="Staff | Nebula Admin" description="Manage admin and staff accounts." />
      <PageBreadcrumb pageTitle="Staff" />
      <div className="rounded-2xl border border-gray-200 bg-white py-3 dark:border-gray-800 dark:bg-white/3">
        <div className="flex justify-end px-5 pb-3">
          <Button size="sm" onClick={() => setAdding(true)}>
            Add account
          </Button>
        </div>
        <QueryStatus
          isPending={list.isPending}
          isError={list.isError}
          error={list.error}
          isEmpty={accounts.length === 0}
          emptyMessage="No accounts yet."
          onRetry={() => list.refetch()}
        >
          <ReferenceTable headers={["Name", "Email", "Role", "Status", "Last sign-in", "Created", "Actions"]}>
            {accounts.map((a) => {
              const isSelf = a.id === session?.admin.id;
              const locked = isSelf || a.role === "super_admin";
              return (
                <TableRow key={a.id}>
                  <TableCell className={`${cellClass} font-medium`}>{a.name ?? "—"}</TableCell>
                  <TableCell className={cellClass}>{a.email}</TableCell>
                  <TableCell className={cellClass}>{a.role.replace("_", " ")}</TableCell>
                  <TableCell className={cellClass}>
                    <Badge size="sm" color={a.status === "active" ? "success" : "error"}>
                      {a.status}
                    </Badge>
                  </TableCell>
                  <TableCell className={cellClass}>{formatIST(a.lastLoginAt)}</TableCell>
                  <TableCell className={cellClass}>{formatIST(a.createdAt)}</TableCell>
                  <TableCell className={cellClass}>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="!px-3 !py-1.5"
                        disabled={locked || setStatus.isPending}
                        onClick={() => setPending(a)}
                      >
                        {a.status === "active" ? "Disable" : "Enable"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="!px-3 !py-1.5"
                        disabled={isSelf}
                        onClick={() => setResetting(a)}
                      >
                        Reset password
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </ReferenceTable>
          {list.hasNextPage && (
            <div className="flex justify-center px-5 pt-4">
              <Button size="sm" variant="outline" disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
                {list.isFetchingNextPage ? "Loading…" : "Load more"}
              </Button>
            </div>
          )}
        </QueryStatus>
      </div>

      {adding && <AddStaffDialog onClose={() => setAdding(false)} />}
      {resetting && <ResetPasswordDialog account={resetting} onClose={() => setResetting(null)} />}
      <ConfirmDialog
        isOpen={pending !== null}
        title={pending?.status === "active" ? "Disable this account?" : "Enable this account?"}
        description={
          pending?.status === "active"
            ? `${pending.email} is signed out everywhere immediately and cannot sign in.`
            : `${pending?.email} will be able to sign in again.`
        }
        confirmLabel={pending?.status === "active" ? "Disable" : "Enable"}
        destructive={pending?.status === "active"}
        loading={setStatus.isPending}
        error={setStatus.isError ? describeError(setStatus.error).message : null}
        onCancel={() => {
          setPending(null);
          setStatus.reset();
        }}
        onConfirm={() =>
          pending &&
          setStatus.mutate(
            { id: pending.id, status: pending.status === "active" ? "disabled" : "active" },
            { onSuccess: () => setPending(null) },
          )
        }
      />
    </>
  );
}
