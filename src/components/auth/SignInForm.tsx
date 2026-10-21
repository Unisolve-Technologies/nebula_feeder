import { describeLoginError, useAdminLogin } from "@/api/adminAuth/mutations";
import Label from "@/components/form/Label";
import Checkbox from "@/components/form/input/Checkbox";
import Input from "@/components/form/input/InputField";
import Button from "@/components/ui/button/Button";
import { EyeCloseIcon, EyeIcon } from "@/icons";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";

export default function SignInForm() {
  const navigate = useNavigate();
  const login = useAdminLogin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);

  const error = login.isError ? describeLoginError(login.error) : null;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (login.isPending) return;
    login.mutate(
      { email, password, remember },
      { onSuccess: () => navigate("/", { replace: true }) },
    );
  };

  return (
    <div className="flex flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <div className="mb-5 sm:mb-8">
          <h1 className="mb-2 text-title-sm font-semibold text-gray-800 sm:text-title-md dark:text-white/90">
            Admin Sign In
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Enter your email and password to sign in!
          </p>
        </div>

        <form onSubmit={onSubmit} noValidate>
          <div className="space-y-6">
            {error?.message && (
              <p
                role="alert"
                className="rounded-lg bg-error-50 px-4 py-3 text-sm text-error-600 dark:bg-error-500/15 dark:text-error-500"
              >
                {error.message}
              </p>
            )}
            <div>
              <Label htmlFor="admin-email">
                Email <span className="text-error-500">*</span>
              </Label>
              <Input
                id="admin-email"
                type="email"
                autoComplete="username"
                placeholder="admin@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={Boolean(error?.fields.email)}
                hint={error?.fields.email}
                required
              />
            </div>
            <div>
              <Label htmlFor="admin-password">
                Password <span className="text-error-500">*</span>
              </Label>
              <div className="relative">
                <Input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  error={Boolean(error?.fields.password)}
                  hint={error?.fields.password}
                  required
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-e-4 top-5.5 z-30 -translate-y-1/2 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeIcon className="size-5 fill-gray-500 dark:fill-gray-400" />
                  ) : (
                    <EyeCloseIcon className="size-5 fill-gray-500 dark:fill-gray-400" />
                  )}
                </button>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Checkbox checked={remember} onChange={setRemember} />
              <span className="block text-theme-sm font-normal text-gray-700 dark:text-gray-400">
                Keep me logged in
              </span>
            </div>
            <Button
              className="w-full"
              size="sm"
              disabled={login.isPending || !email || !password}
            >
              {login.isPending ? "Signing in…" : "Sign in"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
