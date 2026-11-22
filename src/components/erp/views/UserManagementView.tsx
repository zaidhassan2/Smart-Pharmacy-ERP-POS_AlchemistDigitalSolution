import { useState } from "react";
import {
  Users,
  Shield,
  ShieldAlert,
  Check,
  X,
  UserCheck,
  RefreshCw,
  Plus,
  UserPlus,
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

interface UserManagementViewProps {
  currentRole: Role;
  onRoleSwitch: (role: Role) => void;
}

interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: "Active" | "Inactive";
  lastActive: string;
}

export function UserManagementView({ currentRole, onRoleSwitch }: UserManagementViewProps) {
  const [users, setUsers] = useState<StaffUser[]>([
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
  ]);

  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<Role>("cashier");

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) {
      toast.error("Please enter staff member name and email.");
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
            User & Role Permissions Management
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Role-based access control separating administrative workflows from sales-counter cashier
            tasks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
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

      {/* Users List */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-3.5 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Active Staff Accounts ({users.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 text-[10px] font-bold uppercase text-slate-500">
                <th className="py-3 pl-6">Staff Member</th>
                <th className="py-3">Email Address</th>
                <th className="py-3">Assigned Role</th>
                <th className="py-3">Account Status</th>
                <th className="py-3 pr-6 text-right">Last Session</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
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
                  <td className="py-3.5 pr-6 text-right text-slate-500">{u.lastActive}</td>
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
                  <p className="text-[10px] text-slate-500">POS & Returns only</p>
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
                className="rounded-xl bg-slate-900 text-xs font-bold text-white hover:bg-slate-800"
              >
                Register Staff
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
