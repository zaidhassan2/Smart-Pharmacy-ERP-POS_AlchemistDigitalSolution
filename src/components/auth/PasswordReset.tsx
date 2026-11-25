import { useState } from "react";
import { ArrowLeft, KeyRound, MailCheck, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/lib/api-client";

const PASSWORD_RULES = "Minimum 12 characters with uppercase, lowercase, number and symbol.";

function isStrongPassword(value: string): boolean {
  return (
    value.length >= 12 &&
    /[a-z]/.test(value) &&
    /[A-Z]/.test(value) &&
    /\d/.test(value) &&
    /[^A-Za-z0-9]/.test(value)
  );
}

export function ForgotPasswordForm({
  onSubmit,
  onBack,
  busy,
}: {
  onSubmit: (email: string) => Promise<{ message: string; devToken?: string | undefined }>;
  onBack: () => void;
  busy?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ message: string; devToken?: string | undefined } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const result = await onSubmit(email.trim());
      setDone(result);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (done) {
    return (
      <div className="space-y-3 text-xs">
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-emerald-800">
          <MailCheck className="mt-0.5 size-4 shrink-0" />
          <span>{done.message}</span>
        </div>
        {done.devToken && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-800">
            <p className="font-bold">Development mode</p>
            <p className="mt-1 break-all font-mono text-[10px]">Reset token: {done.devToken}</p>
          </div>
        )}
        <Button type="button" variant="outline" className="w-full rounded-xl" onClick={onBack}>
          <ArrowLeft className="size-3.5 mr-1" /> Back to sign in
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3 text-xs">
      <p className="text-slate-500">
        Enter the email address on your staff account. If it exists, a password reset link will be
        generated.
      </p>
      <div className="space-y-1">
        <Label className="text-xs font-semibold text-slate-700">Account Email</Label>
        <Input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-9 rounded-xl"
          placeholder="you@pharmacy.pk"
        />
      </div>
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
          {error}
        </div>
      )}
      <Button
        type="submit"
        disabled={busy}
        className="w-full h-10 rounded-xl bg-slate-900 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {busy ? "Sending…" : "Send Reset Link"}
      </Button>
      <button
        type="button"
        onClick={onBack}
        className="flex w-full items-center justify-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="size-3" /> Back to sign in
      </button>
    </form>
  );
}

export function ResetPasswordForm({
  token,
  onSubmit,
  onDone,
}: {
  token: string;
  onSubmit: (token: string, newPassword: string) => Promise<void>;
  onDone: () => void;
}) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (!isStrongPassword(password)) {
      setError(PASSWORD_RULES);
      return;
    }
    setBusy(true);
    try {
      await onSubmit(token, password);
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="space-y-3 text-xs">
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-emerald-800">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          <span>
            Password updated. All existing sessions were signed out; sign in with your new password.
          </span>
        </div>
        <Button
          type="button"
          className="w-full rounded-xl bg-slate-900 text-xs font-bold text-white hover:bg-slate-800"
          onClick={onDone}
        >
          Go to sign in
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3 text-xs">
      <p className="text-slate-500">Choose a new password for your staff account.</p>
      <div className="space-y-1">
        <Label className="text-xs font-semibold text-slate-700">New Password</Label>
        <div className="relative">
          <KeyRound className="absolute left-3 top-2.5 size-4 text-slate-400" />
          <Input
            type="password"
            required
            minLength={12}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="pl-9 h-9 rounded-xl"
            placeholder="••••••••••••"
          />
        </div>
      </div>
      <div className="space-y-1">
        <Label className="text-xs font-semibold text-slate-700">Confirm Password</Label>
        <Input
          type="password"
          required
          minLength={12}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="h-9 rounded-xl"
          placeholder="••••••••••••"
        />
      </div>
      <p className="text-[10px] text-slate-400">{PASSWORD_RULES}</p>
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
          {error}
        </div>
      )}
      <Button
        type="submit"
        disabled={busy}
        className="w-full h-10 rounded-xl bg-slate-900 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {busy ? "Updating…" : "Reset Password"}
      </Button>
    </form>
  );
}
