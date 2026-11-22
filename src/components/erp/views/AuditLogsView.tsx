import { useState } from "react";
import { Search, ShieldAlert, CheckCircle2, Clock, Filter, Eye } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { AuditLogItem } from "@/types/pharmacy";

interface AuditLogsViewProps {
  logs: AuditLogItem[];
}

export function AuditLogsView({ logs }: AuditLogsViewProps) {
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("All");

  const filtered = logs.filter((log) => {
    const matchSearch =
      log.activity.toLowerCase().includes(search.toLowerCase()) ||
      log.user.toLowerCase().includes(search.toLowerCase()) ||
      log.referenceId.toLowerCase().includes(search.toLowerCase()) ||
      log.details.toLowerCase().includes(search.toLowerCase());
    const matchModule = moduleFilter === "All" || log.module === moduleFilter;
    return matchSearch && matchModule;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Activity & Regulatory Audit Trail
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Immutable log of counter dispensing, batch disposals, stock reconciliations, and
            configuration edits.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
        <div className="relative flex-1 min-w-[260px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            placeholder="Search by action, user, voucher ID, or remark..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9.5 rounded-xl border-slate-200 bg-slate-50 pl-9 text-xs"
          />
        </div>

        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="h-9.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700"
        >
          <option value="All">All Modules</option>
          <option value="Point of Sale">Point of Sale</option>
          <option value="Procurement">Procurement</option>
          <option value="Batch Management">Batch Management</option>
          <option value="Customer Returns">Customer Returns</option>
          <option value="Settings">Settings</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 pl-5">Timestamp</th>
                <th className="py-3.5">Activity Description</th>
                <th className="py-3.5">Module</th>
                <th className="py-3.5">Actor & Role</th>
                <th className="py-3.5">Reference ID</th>
                <th className="py-3.5">Audit Remarks</th>
                <th className="py-3.5 pr-5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="py-3.5 pl-5 font-mono text-slate-500">{log.timestamp}</td>
                  <td className="py-3.5 font-bold text-slate-900">{log.activity}</td>
                  <td className="py-3.5">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                      {log.module}
                    </span>
                  </td>
                  <td className="py-3.5">
                    <span className="font-semibold text-slate-800">{log.user}</span>
                    <span className="block text-[10px] text-slate-400 capitalize">{log.role}</span>
                  </td>
                  <td className="py-3.5 font-mono font-bold text-brand-blue">{log.referenceId}</td>
                  <td className="py-3.5 text-slate-600 max-w-xs truncate">{log.details}</td>
                  <td className="py-3.5 pr-5 text-center">
                    <Badge
                      variant="outline"
                      className={
                        log.status === "Success"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700 font-bold"
                          : log.status === "Warning"
                            ? "border-amber-200 bg-amber-50 text-amber-700 font-bold"
                            : "border-sky-200 bg-sky-50 text-brand-blue font-bold"
                      }
                    >
                      {log.status}
                    </Badge>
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
