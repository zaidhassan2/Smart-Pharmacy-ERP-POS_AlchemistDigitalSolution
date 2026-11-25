import { useEffect, useState } from "react";
import { errorMessage } from "@/lib/api-client";
import { BrandLogo } from "@/components/common/BrandLogo";
import {
  Shield,
  UserCheck,
  Lock,
  Store,
  KeyRound,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  CreditCard,
  Building2,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ForgotPasswordForm, ResetPasswordForm } from "@/components/auth/PasswordReset";
import type { Role } from "@/types/pharmacy";

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: (role: Role, initialView: string) => void;
  /** When provided, credentials are verified by the backend. */
  onAuthenticate?: ((email: string, password: string) => Promise<Role>) | undefined;
  /** When provided (API mode), enables the forgot/reset password flow. */
  onForgotPassword?:
    ((email: string) => Promise<{ message: string; devToken?: string | undefined }>) | undefined;
  onResetPassword?: ((token: string, newPassword: string) => Promise<void>) | undefined;
  /** Open directly on the forgot-password form (e.g. #forgot-password link). */
  initialMode?: "login" | "forgot" | undefined;
  apiMode?: boolean;
}

export function LoginModal({
  isOpen,
  onClose,
  onLogin,
  onAuthenticate,
  onForgotPassword,
  onResetPassword,
  initialMode = "login",
  apiMode = false,
}: LoginModalProps) {
  const [activeTab, setActiveTab] = useState<Role>("admin");
  const [mode, setMode] = useState<"login" | "forgot" | "reset">("login");
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Reset the internal view each time the modal opens.
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode === "forgot" && onForgotPassword ? "forgot" : "login");
      setResetToken(null);
      setAuthError(null);
    }
  }, [isOpen, initialMode, onForgotPassword]);

  // Admin form state
  const [adminEmail, setAdminEmail] = useState(
    apiMode ? "admin@mediflow.local" : "sarah.khan@mediflow.pk",
  );
  const [adminPassword, setAdminPassword] = useState(apiMode ? "" : "pharmacy2026@drap");
  const [adminLicense, setAdminLicense] = useState("DRAP-LHR-9941");

  // Cashier form state
  const [cashierId, setCashierId] = useState(apiMode ? "cashier@mediflow.local" : "CASHIER-01");
  const [cashierPin, setCashierPin] = useState(apiMode ? "" : "1234");
  const [counterTerminal, setCounterTerminal] = useState("Counter #1 - Main Outpatient");

  const handleAdminSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAuthError(null);
    if (onAuthenticate) {
      setSubmitting(true);
      try {
        const role = await onAuthenticate(adminEmail.trim(), adminPassword);
        onLogin(role, role === "admin" ? "dashboard" : "pos");
        onClose();
      } catch (error) {
        setAuthError(errorMessage(error));
      } finally {
        setSubmitting(false);
      }
      return;
    }
    onLogin("admin", "dashboard");
    onClose();
  };

  const handleCashierSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAuthError(null);
    if (onAuthenticate) {
      setSubmitting(true);
      try {
        const role = await onAuthenticate(cashierId.trim(), cashierPin);
        onLogin(role, role === "admin" ? "dashboard" : "pos");
        onClose();
      } catch (error) {
        setAuthError(errorMessage(error));
      } finally {
        setSubmitting(false);
      }
      return;
    }
    onLogin("cashier", "pos");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg rounded-3xl border border-slate-200/80 bg-white p-0 shadow-2xl overflow-hidden sm:max-w-md">
        {/* Top Header Banner */}
        <div className="relative bg-gradient-to-br from-slate-900 via-deep-blue to-brand-blue px-6 pt-7 pb-6 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <BrandLogo size="sm" iconOnly theme="dark" />
              <div>
                <h3 className="text-base font-bold tracking-tight text-white">MediFlow ERP</h3>
                <p className="text-[11px] text-cyan-200">Staff Authentication Portal</p>
              </div>
            </div>
            <span className="rounded-full bg-cyan-400/20 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-200 border border-cyan-400/30">
              DRAP Verified
            </span>
          </div>

          <p className="mt-3 text-xs text-slate-300 leading-relaxed">
            Select your assigned role portal to access clinical inventory, procurement, or counter
            billing.
          </p>
        </div>

        {/* Dual Login Tabs */}
        <div className="p-6">
          {mode === "forgot" && onForgotPassword && (
            <ForgotPasswordForm
              busy={submitting}
              onBack={() => setMode("login")}
              onSubmit={async (email) => {
                setSubmitting(true);
                try {
                  const result = await onForgotPassword(email);
                  if (result.devToken && onResetPassword) {
                    setResetToken(result.devToken);
                    setMode("reset");
                  }
                  return result;
                } finally {
                  setSubmitting(false);
                }
              }}
            />
          )}
          {mode === "reset" && resetToken && onResetPassword && (
            <ResetPasswordForm
              token={resetToken}
              onSubmit={onResetPassword}
              onDone={() => {
                setMode("login");
                setResetToken(null);
              }}
            />
          )}
          {mode === "login" && (
            <Tabs
              value={activeTab}
              onValueChange={(val) => setActiveTab(val as Role)}
              className="w-full"
            >
              <TabsList className="grid w-full grid-cols-2 rounded-2xl bg-slate-100 p-1">
                <TabsTrigger
                  value="admin"
                  className="flex items-center gap-2 rounded-xl py-2 text-xs font-bold transition-all data-[state=active]:bg-white data-[state=active]:text-brand-blue data-[state=active]:shadow-xs"
                >
                  <Shield className="size-3.5" />
                  <span>Admin Login</span>
                </TabsTrigger>
                <TabsTrigger
                  value="cashier"
                  className="flex items-center gap-2 rounded-xl py-2 text-xs font-bold transition-all data-[state=active]:bg-white data-[state=active]:text-emerald-700 data-[state=active]:shadow-xs"
                >
                  <CreditCard className="size-3.5" />
                  <span>Cashier POS</span>
                </TabsTrigger>
              </TabsList>

              {/* TAB 1: ADMIN LOGIN */}
              <TabsContent value="admin" className="mt-4 space-y-4 outline-hidden">
                <div className="rounded-2xl border border-sky-100 bg-sky-50/60 p-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="flex size-7 items-center justify-center rounded-lg bg-brand-blue text-white">
                        <Shield className="size-3.5" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-slate-900">Dr. Sarah Khan, RPh</p>
                        <p className="text-[10px] text-slate-500">
                          Chief Pharmacist & Administrator
                        </p>
                      </div>
                    </div>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[9px] font-bold text-brand-blue border border-sky-200">
                      Full Access
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center gap-2 text-[10px] text-slate-600">
                    <CheckCircle2 className="size-3 text-emerald-600 shrink-0" />
                    <span>Access: Inventory, AI Invoices, Purchase Orders, P&L, Expiry</span>
                  </div>
                </div>

                <form onSubmit={handleAdminSubmit} className="space-y-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-700">
                      DRAP Pharmacy License
                    </Label>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-2.5 size-4 text-slate-400" />
                      <Input
                        value={adminLicense}
                        onChange={(e) => setAdminLicense(e.target.value)}
                        className="pl-9 h-9 text-xs rounded-xl"
                        placeholder="e.g. DRAP-LHR-9941"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-700">
                      Administrator Email / ID
                    </Label>
                    <div className="relative">
                      <UserCheck className="absolute left-3 top-2.5 size-4 text-slate-400" />
                      <Input
                        type="email"
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        className="pl-9 h-9 text-xs rounded-xl"
                        placeholder="admin@mediflow.pk"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-700">
                      Security Password
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 size-4 text-slate-400" />
                      <Input
                        type="password"
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        className="pl-9 h-9 text-xs rounded-xl"
                        placeholder="••••••••••••"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-10 mt-2 rounded-xl bg-slate-900 text-xs font-bold text-white shadow-md hover:bg-slate-800 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <span>{submitting ? "Signing in..." : "Sign In to Admin Portal"}</span>
                    <ArrowRight className="size-4" />
                  </Button>
                </form>

                {/* 1-Click Quick Sign-In */}
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => handleAdminSubmit()}
                    className="text-[11px] font-semibold text-brand-blue hover:underline inline-flex items-center gap-1"
                  >
                    <Sparkles className="size-3" />
                    <span>Quick Sign-In as Admin</span>
                  </button>
                </div>
              </TabsContent>

              {/* TAB 2: CASHIER LOGIN */}
              <TabsContent value="cashier" className="mt-4 space-y-4 outline-hidden">
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-600 text-white">
                        <CreditCard className="size-3.5" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-slate-900">Bilal Ahmed</p>
                        <p className="text-[10px] text-slate-500">
                          Sales Counter Operator · Terminal #1
                        </p>
                      </div>
                    </div>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[9px] font-bold text-emerald-700 border border-emerald-200">
                      POS Counter
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center gap-2 text-[10px] text-slate-600">
                    <CheckCircle2 className="size-3 text-emerald-600 shrink-0" />
                    <span>Access: FEFO Counter Billing, Receipt Printing, Customer Returns</span>
                  </div>
                </div>

                <form onSubmit={handleCashierSubmit} className="space-y-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-700">Counter Station</Label>
                    <Input
                      value={counterTerminal}
                      onChange={(e) => setCounterTerminal(e.target.value)}
                      className="h-9 text-xs rounded-xl"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-700">
                      Cashier Username / Badge ID
                    </Label>
                    <div className="relative">
                      <UserCheck className="absolute left-3 top-2.5 size-4 text-slate-400" />
                      <Input
                        value={cashierId}
                        onChange={(e) => setCashierId(e.target.value)}
                        className="pl-9 h-9 text-xs rounded-xl"
                        placeholder="CASHIER-01"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-700">
                      4-Digit Terminal PIN
                    </Label>
                    <div className="relative">
                      <KeyRound className="absolute left-3 top-2.5 size-4 text-slate-400" />
                      <Input
                        type="password"
                        maxLength={apiMode ? undefined : 4}
                        value={cashierPin}
                        onChange={(e) => setCashierPin(e.target.value)}
                        className="pl-9 h-9 text-xs tracking-widest rounded-xl"
                        placeholder={apiMode ? "Account password" : "1234"}
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-10 mt-2 rounded-xl bg-emerald-600 text-xs font-bold text-white shadow-md hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <span>{submitting ? "Signing in..." : "Open POS Counter Terminal"}</span>
                    <ArrowRight className="size-4" />
                  </Button>
                </form>

                {/* 1-Click Quick Sign-In */}
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => handleCashierSubmit()}
                    className="text-[11px] font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
                  >
                    <Sparkles className="size-3" />
                    <span>Quick Sign-In as Cashier</span>
                  </button>
                </div>
              </TabsContent>
            </Tabs>
          )}

          {mode === "login" && onForgotPassword && (
            <div className="mt-3 text-center">
              <button
                type="button"
                onClick={() => setMode("forgot")}
                className="text-[11px] font-semibold text-brand-blue hover:underline"
              >
                Forgot password?
              </button>
            </div>
          )}

          {authError && mode === "login" && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
              {authError}
            </div>
          )}

          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>Pharmacy DRAP Reg: #PH-2024-LHR</span>
            <button onClick={onClose} className="hover:text-slate-800 font-medium">
              Close
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
