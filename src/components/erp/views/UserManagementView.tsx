import { useState } from "react";
import { Users, Shield, ShieldAlert, Check, X, UserCheck, RefreshCw, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import type { Role } from "@/types/pharmacy";

interface UserManagementViewProps {
  currentRole: Role;
  onRoleSwitch: (role: Role) => void;
}

export function UserManagementView({ currentRole, onRoleSwitch }: UserManagementViewProps) {
  const users = [
    {
      id: "u-1",
      name: "Dr. Pharmacist",
      email: "admin@mediflowcentral.pk",
      role: "admin" as Role,
      status: "Active",
      lastActive: "Active right now",
    },
    {
      id: "u-2",
      name: "S. Khan",
      email: "skhan@mediflowcentral.pk",
      role: "cashier" as Role,
      status: "Active",
      lastActive: "Today, 10:42 AM",
    },
    {
      id: "u-3",
      name: "M. Raza",
      email: "mraza@mediflowcentral.pk",
      role: "cashier" as Role,
      status: "Active",
      lastActive: "Today, 10:28 AM",
    },
  ];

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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">User & Role Permissions Management</h1>
          <p className="mt-1 text-xs text-slate-500">
            Role-based access control separating administrative workflows from sales-counter cashier tasks.
          </p>
        </div>

        {/* Live Role Switcher Demo */}
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs">
          <span className="text-xs font-bold text-slate-500 pl-2">Current Active Role:</span>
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
      </div>

      {/* Users List */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-3.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">Active Staff Accounts</h3>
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
                        u.role === "admin" ? "bg-sky-50 text-brand-blue border border-sky-200" : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      }`}
                    >
                      {u.role === "admin" ? "Admin / Pharmacist" : "Cashier / Sales Counter"}
                    </span>
                  </td>
                  <td className="py-3.5">
                    <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 font-bold text-[10px]">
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
    </div>
  );
}
