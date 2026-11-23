import { useCallback, useEffect, useState } from "react";
import {
  Shield,
  Check,
  X,
  UserCheck,
  RefreshCw,
  UserPlus,
  KeyRound,
  Unlock,
  Power,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import type { Role } from "@/types/pharmacy";
import { errorMessage, userApi, type ApiStaffUser } from "@/lib/api-endpoints";

interface UserManagementViewProps {
  currentRole: Role;
  onRoleSwitch: (role: Role) => void;
  apiMode?: boolean;
  currentUserId?: string | undefined;
}

interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: "Active" | "Inactive";
  lastActive: string;
}

const DEMO_USERS: StaffUser[] = [
  {
    id: "u-1",
    name: "Dr. Sarah Khan, RPh",
    email: "sarah.khan@mediflow.pk",
    role: "admin",
    status: "Active",
    lastActive: "Active right now",
  },
  {
    id: "u-2",
    name: "Bilal Ahmed",
    email: "bilal.ahmed@mediflow.pk",
    role: "cashier",
    status: "Active",
    lastActive: "Today, 11:20 AM",
  },
  {
    id: "u-3",
    name: "Dr. Rabia Noor",
    email: "rabia.noor@mediflow.pk",
    role: "admin",
    status: "Active",
    lastActive: "Today, 09:45 AM",
  },
  {
    id: "u-4",
    name: "Hamid Ali",
    email: "hamid.ali@mediflow.pk",
    role: "cashier",
    status: "Inactive",
    lastActive: "3 days ago",
  },
];

const PASSWORD_HINT =
  "At least 12 characters with an uppercase letter, lowercase letter, number, and symbol.";

function isStrongPassword(value: string): boolean {
  return (
    value.length >= 12 &&
    /[a-z]/.test(value) &&
    /[A-Z]/.test(value) &&
    /[0-9]/.test(value) &&
    /[^A-Za-z0-9]/.test(value)
  );
}

export function UserManagementView({
  currentRole,
  onRoleSwitch,
  apiMode = false,
  currentUserId,
}: UserManagementViewProps) {
  const [users, setUsers] = useState<StaffUser[]>(apiMode ? [] : DEMO_USERS);
  const [loading, setLoading] = useState(apiMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<Role>("cashier");

  const [resetUser, setResetUser] = useState<StaffUser | null>(null);
  const [resetPassword, setResetPassword] = useState("");

  const loadUsers = useCallback(async () => {
    if (!apiMode) return;
    setLoading(true);
    setError(null);
    try {
      const rows = await userApi.list();
      setUsers(
        rows.map((user: ApiStaffUser) => ({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
          lastActive: user.lastActive,
        })),
      );
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [apiMode]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) {
      toast.error("Please enter staff member name and email.");
      return;
    }
    if (apiMode) {
      if (!isStrongPassword(newPassword)) {
        toast.error(PASSWORD_HINT);
        return;
      }
      setBusy(true);
      try {
        await userApi.create({
          name: newName.trim(),
          email: newEmail.trim(),
          password: newPassword,
          roleKey: newRole === "admin" ? "ADMIN_PHARMACIST" : "CASHIER",
        });
        toast.success(`Registered new staff user: ${newName.trim()}`);
        setIsAddUserOpen(false);
        setNewName("");
        setNewEmail("");
        setNewPassword("");
        await loadUsers();
      } catch (createError) {
        toast.error(errorMessage(createError));
      } finally {
        setBusy(false);
      }
      return;
    }
    const created: StaffUser = {
      id: `u-${Date.now()}`,
      name: newName.trim(),
      email: newEmail.trim(),
      role: newRole,
      status: "Active",
      lastActive: "Just now",
    };
    setUsers([...users, created]);
    setIsAddUserOpen(false);
    setNewName("");
    setNewEmail("");
    toast.success(`Registered new staff user: ${created.name}`);
  };

  const toggleActive = async (user: StaffUser) => {
    if (!apiMode) {
      setUsers(
        users.map((row) =>
          row.id === user.id
            ? { ...row, status: row.status === "Active" ? "Inactive" : "Active" }
            : row,
        ),
      );
      return;
    }
    setBusy(true);
    try {
      await userApi.update(user.id, { isActive: user.status !== "Active" });
      toast.success(`${user.name} ${user.status === "Active" ? "deactivated" : "reactivated"}.`);
      await loadUsers();
    } catch (updateError) {
      toast.error(errorMessage(updateError));
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUser) return;
    if (!isStrongPassword(resetPassword)) {
      toast.error(PASSWORD_HINT);
      return;
    }
    setBusy(true);
    try {
      await userApi.resetPassword(resetUser.id, resetPassword);
      toast.success(`Password reset for ${resetUser.name}. Active sessions were revoked.`);
      setResetUser(null);
      setResetPassword("");
    } catch (resetError) {
      toast.error(errorMessage(resetError));
    } finally {
      setBusy(false);
    }
  };

  const unlockUser = async (user: StaffUser) => {
    setBusy(true);
    try {
      await userApi.unlock(user.id);
      toast.success(`${user.name} unlocked.`);
    } catch (unlockError) {
      toast.error(errorMessage(unlockError));
    } finally {
      setBusy(false);
    }
  };

  const permissions = [
    { module: "Point of Sale (POS Billing)", admin: true, cashier: true },
    { module: "Sales History & Receipts", admin: true, cashier: true },
    { module: "Patient & Customer Lookup", admin: true, cashier: true },
    { module: "Customer Returns Processing", admin: true, cashier: true },
    { module: "Stock Availability Lookup", admin: true, cashier: true },
    { module: "Stock Creation & Deletion", admin: true, cashier: false },
    { module: "Purchase Order Management", admin: true, cashier: false },
    { module: "Supplier Management & Debit Notes", admin: true, cashier: false },
    { module: "AI Invoice Scanning Inward", admin: true, cashier: false },
    { module: "Financial & P&L Reports", admin: true, cashier: false },
    { module: "Pharmacy Settings & Audit Logs", admin: true, cashier: false },
    { module: "User & Role Administration", admin: true, cashier: false },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            User &amp; Role Permissions Management
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Role-based access control separating administrative workflows from sales-counter cashier
            tasks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!apiMode && (
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs">
              <span className="text-xs font-bold text-slate-500 pl-2">Active Role:</span>
              <Button
                size="sm"
                variant={currentRole === "admin" ? "default" : "outline"}
                onClick={() => {
                  onRoleSwitch("admin");
                  toast.success("Switched to Admin / Pharmacist role (Full Access).");
                }}
                className={`rounded-xl text-xs font-bold ${
                  currentRole === "admin" ? "bg-brand-blue text-white" : "text-slate-700"
                }`}
              >
                <Shield className="size-3.5 mr-1" /> Admin / Pharmacist
              </Button>
              <Button
                size="sm"
                variant={currentRole === "cashier" ? "default" : "outline"}
                onClick={() => {
                  onRoleSwitch("cashier");
                  toast.info("Switched to Cashier / Counter role (Restricted View).");
                }}
                className={`rounded-xl text-xs font-bold ${
                  currentRole === "cashier" ? "bg-emerald-600 text-white" : "text-slate-700"
                }`}
              >
                <UserCheck className="size-3.5 mr-1" /> Cashier / Counter
              </Button>
            </div>
          )}

          <Button
            size="sm"
            variant="outline"
            disabled={loading || busy}
            onClick={() => void loadUsers()}
            className="rounded-xl text-xs font-bold"
          >
            <RefreshCw className={`size-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>

          <Button
            size="sm"
            onClick={() => setIsAddUserOpen(true)}
            className="rounded-xl bg-slate-900 text-xs font-bold text-white hover:bg-slate-800"
          >
            <UserPlus className="size-4 mr-1.5" />
            Add Staff Member
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Users List */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-3.5 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Staff Accounts ({users.length})
          </h3>
          {loading && <span className="text-[10px] font-semibold text-slate-500">Loading…</span>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 text-[10px] font-bold uppercase text-slate-500">
                <th className="py-3 pl-6">Staff Member</th>
                <th className="py-3">Email Address</th>
                <th className="py-3">Assigned Role</th>
                <th className="py-3">Account Status</th>
                <th className="py-3">Last Session</th>
                <th className="py-3 pr-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {users.length === 0 && !loading && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No staff accounts found.
                  </td>
                </tr>
              )}
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="py-3.5 pl-6 font-bold text-slate-900">{u.name}</td>
                  <td className="py-3.5 text-slate-600">{u.email}</td>
                  <td className="py-3.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        u.role === "admin"
                          ? "bg-sky-50 text-brand-blue border border-sky-200"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      }`}
                    >
                      {u.role === "admin" ? "Admin / Pharmacist" : "Cashier / Sales Counter"}
                    </span>
                  </td>
                  <td className="py-3.5">
                    <Badge
                      variant="outline"
                      className={`font-bold text-[10px] ${u.status === "Active" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-100 text-slate-500"}`}
                    >
                      {u.status}
                    </Badge>
                  </td>
                  <td className="py-3.5 text-slate-500">{u.lastActive}</td>
                  <td className="py-3.5 pr-6 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy || !apiMode}
                        onClick={() => setResetUser(u)}
                        className="h-7 text-xs font-bold text-slate-600 hover:bg-slate-100"
                      >
                        <KeyRound className="size-3.5 mr-1" /> Reset
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy || !apiMode}
                        onClick={() => void unlockUser(u)}
                        className="h-7 text-xs font-bold text-brand-blue hover:bg-sky-soft"
                      >
                        <Unlock className="size-3.5 mr-1" /> Unlock
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy || (apiMode && u.id === currentUserId)}
                        onClick={() => void toggleActive(u)}
                        className={`h-7 text-xs font-bold ${
                          u.status === "Active"
                            ? "text-rose-700 hover:bg-rose-50"
                            : "text-emerald-700 hover:bg-emerald-50"
                        }`}
                      >
                        <Power className="size-3.5 mr-1" />
                        {u.status === "Active" ? "Deactivate" : "Activate"}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Permissions Matrix */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-3.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Role Permission Matrix
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 text-[10px] font-bold uppercase text-slate-500">
                <th className="py-3 pl-6">Pharmacy Operation / Module</th>
                <th className="py-3 text-center">Admin / Pharmacist</th>
                <th className="py-3 text-center">Cashier / Sales Counter</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {permissions.map((p, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="py-2.5 pl-6 font-semibold text-slate-800">{p.module}</td>
                  <td className="py-2.5 text-center">
                    {p.admin ? (
                      <span className="inline-flex size-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                        <Check className="size-3 stroke-[3]" />
                      </span>
                    ) : (
                      <span className="inline-flex size-5 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                        <X className="size-3" />
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 text-center">
                    {p.cashier ? (
                      <span className="inline-flex size-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                        <Check className="size-3 stroke-[3]" />
                      </span>
                    ) : (
                      <span className="inline-flex size-5 items-center justify-center rounded-full bg-rose-50 text-rose-500">
                        <X className="size-3 stroke-[2.5]" />
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Staff User Dialog */}
      <Dialog open={isAddUserOpen} onOpenChange={setIsAddUserOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Add Staff Member
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Create credentials and assign roles for pharmacy personnel.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddUser} className="space-y-3.5 pt-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">Full Name</Label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Dr. Usman Tariq"
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">Email Address</Label>
              <Input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="e.g. usman.tariq@mediflow.pk"
                className="h-9 text-xs rounded-xl"
              />
            </div>

            {apiMode && (
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Initial Password</Label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 12 characters"
                  autoComplete="new-password"
                  className="h-9 text-xs rounded-xl"
                />
                <p className="text-[10px] text-slate-500">{PASSWORD_HINT}</p>
              </div>
            )}

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">Role Designation</Label>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setNewRole("cashier")}
                  className={`p-3 rounded-xl border text-left transition ${
                    newRole === "cashier"
                      ? "border-emerald-500 bg-emerald-50/50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">Cashier / Counter</p>
                  <p className="text-[10px] text-slate-500">POS &amp; Returns only</p>
                </button>
                <button
                  type="button"
                  onClick={() => setNewRole("admin")}
                  className={`p-3 rounded-xl border text-left transition ${
                    newRole === "admin"
                      ? "border-brand-blue bg-sky-50/50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">Admin / Pharmacist</p>
                  <p className="text-[10px] text-slate-500">Full ERP Access</p>
                </button>
              </div>
            </div>

            <DialogFooter className="pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsAddUserOpen(false)}
                className="rounded-xl text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={busy}
                className="rounded-xl bg-slate-900 text-xs font-bold text-white hover:bg-slate-800"
              >
                {busy ? "Registering…" : "Register Staff"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog
        open={resetUser !== null}
        onOpenChange={(open) => {
          if (!open) {
            setResetUser(null);
            setResetPassword("");
          }
        }}
      >
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Reset Staff Password
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {resetUser?.name} · {resetUser?.email}. All active sessions will be revoked.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleResetPassword} className="space-y-3 pt-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">New Password</Label>
              <Input
                type="password"
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
                placeholder="Minimum 12 characters"
                autoComplete="new-password"
                className="h-9 text-xs rounded-xl"
              />
              <p className="text-[10px] text-slate-500">{PASSWORD_HINT}</p>
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setResetUser(null);
                  setResetPassword("");
                }}
                className="rounded-xl text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={busy}
                className="rounded-xl bg-slate-900 text-xs font-bold text-white hover:bg-slate-800"
              >
                {busy ? "Resetting…" : "Reset Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
