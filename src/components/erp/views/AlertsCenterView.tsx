import { useState } from "react";
import {
  AlertTriangle,
  Clock,
  ShieldAlert,
  Plus,
  CheckCircle2,
  RefreshCw,
  BellRing,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import type { Medicine } from "@/types/pharmacy";
import type { ApiAlert } from "@/lib/api-endpoints";

interface AlertsCenterViewProps {
  medicines: Medicine[];
  alerts?: ApiAlert[];
  onAcknowledge?: ((id: string) => void) | undefined;
  onResolve?: ((id: string) => void) | undefined;
  onEvaluate?: (() => void) | undefined;
  onOpenPoCreate?: () => void;
  busy?: boolean;
}

interface BatchAlertRow {
  key: string;
  alertId?: string;
  alertStatus?: string;
  medicineName: string;
  category: string;
  batchNumber: string;
  quantity: number;
  expiryDate: string;
  days: number;
}

interface LowStockAlertItem extends Medicine {
  shortage: number;
  preferredSupplier: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function parseDateOnly(value: string | null | undefined): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

function daysFromToday(value: string | null | undefined): number {
  const date = parseDateOnly(value);
  if (!date) return 0;
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((date.getTime() - today) / DAY_MS);
}

function formatDate(value: string | null | undefined): string {
  const date = parseDateOnly(value);
  if (!date) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function alertStatusBadge(status?: string) {
  if (!status) return null;
  if (status === "RESOLVED") {
    return (
      <Badge
        variant="outline"
        className="border-emerald-200 bg-emerald-50 text-[9px] font-bold text-emerald-700"
      >
        Resolved
      </Badge>
    );
  }
  if (status === "ACKNOWLEDGED") {
    return (
      <Badge
        variant="outline"
        className="border-sky-200 bg-sky-50 text-[9px] font-bold text-sky-700"
      >
        Acknowledged
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-amber-200 bg-amber-50 text-[9px] font-bold text-amber-800"
    >
      Open
    </Badge>
  );
}

export function AlertsCenterView({
  medicines,
  alerts = [],
  onAcknowledge,
  onResolve,
  onEvaluate,
  onOpenPoCreate,
  busy = false,
}: AlertsCenterViewProps) {
  const [activeTab, setActiveTab] = useState<"All" | "Expired" | "Expiring" | "LowStock">("All");

  const batchAlerts = alerts.filter(
    (alert) => alert.type === "EXPIRED" || alert.type === "EXPIRING_SOON",
  );
  const otherAlerts = alerts.filter(
    (alert) =>
      alert.type !== "EXPIRED" && alert.type !== "EXPIRING_SOON" && alert.type !== "LOW_STOCK",
  );

  const expiredBatches: BatchAlertRow[] = [];
  const expiringBatches: BatchAlertRow[] = [];

  if (batchAlerts.length > 0) {
    for (const alert of batchAlerts) {
      const row: BatchAlertRow = {
        key: alert.id,
        alertId: alert.id,
        alertStatus: alert.status,
        medicineName: alert.medicineName ?? "Unknown medicine",
        category: alert.category ?? "—",
        batchNumber: alert.batchNumber ?? "—",
        quantity: alert.quantity ?? 0,
        expiryDate: formatDate(alert.expiryDate),
        days: daysFromToday(alert.expiryDate),
      };
      if (alert.type === "EXPIRED" || row.days <= 0) expiredBatches.push(row);
      else expiringBatches.push(row);
    }
  } else {
    // Demo fallback: derive from the medicine ledger.
    medicines.forEach((medicine) => {
      medicine.batches.forEach((batch) => {
        if (batch.status === "Expired" || batch.daysToExpiry <= 0) {
          expiredBatches.push({
            key: `${medicine.id}-${batch.batchNumber}`,
            medicineName: medicine.name,
            category: medicine.category,
            batchNumber: batch.batchNumber,
            quantity: batch.availableQty,
            expiryDate: batch.expiryDate,
            days: -Math.abs(batch.daysToExpiry),
          });
        } else if (batch.status === "Expiring Soon" || batch.daysToExpiry <= 30) {
          expiringBatches.push({
            key: `${medicine.id}-${batch.batchNumber}`,
            medicineName: medicine.name,
            category: medicine.category,
            batchNumber: batch.batchNumber,
            quantity: batch.availableQty,
            expiryDate: batch.expiryDate,
            days: batch.daysToExpiry,
          });
        }
      });
    });
  }

  const lowStockItems: LowStockAlertItem[] = medicines
    .filter((medicine) => medicine.totalStock <= medicine.minThreshold)
    .map((medicine) => ({
      ...medicine,
      shortage: Math.max(0, medicine.minThreshold - medicine.totalStock),
      preferredSupplier: medicine.batches[0]?.supplier || "WellSpring Distributors",
    }));

  const handleAddToPo = (medicineName: string) => {
    if (onOpenPoCreate) {
      toast.info(`Opening purchase orders for ${medicineName}.`);
      onOpenPoCreate();
      return;
    }
    toast.success(`Added ${medicineName} to replenishment purchase order draft.`);
  };

  const renderBatchActions = (row: BatchAlertRow, kind: "expired" | "expiring") => {
    if (row.alertId && (onAcknowledge || onResolve)) {
      return (
        <div className="flex flex-wrap items-center justify-end gap-1">
          {alertStatusBadge(row.alertStatus)}
          {onAcknowledge && row.alertStatus === "OPEN" && (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => onAcknowledge(row.alertId!)}
              className="h-7 text-xs font-bold text-brand-blue border-sky-200 hover:bg-sky-50"
            >
              Acknowledge
            </Button>
          )}
          {onResolve && row.alertStatus !== "RESOLVED" && (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => onResolve(row.alertId!)}
              className="h-7 text-xs font-bold text-emerald-700 border-emerald-200 hover:bg-emerald-50"
            >
              <CheckCircle2 className="size-3 mr-1" /> Resolve
            </Button>
          )}
        </div>
      );
    }
    return (
      <Button
        size="sm"
        variant="outline"
        className={
          kind === "expired"
            ? "h-7 text-xs font-bold text-rose-700 border-rose-200 hover:bg-rose-50"
            : "h-7 text-xs font-bold text-amber-800 border-amber-200 hover:bg-amber-50"
        }
        onClick={() =>
          toast.success(
            kind === "expired"
              ? `Batch ${row.batchNumber} isolated to quarantine bin.`
              : `Supplier debit return ticket prepared for batch ${row.batchNumber}.`,
          )
        }
      >
        {kind === "expired" ? "Transfer to Quarantine" : "Prepare Supplier Return"}
      </Button>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Pharmacy Alerts Center
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Real-time critical inventory exceptions: expired stock, upcoming lot expiries, and
            reorder alerts.
          </p>
        </div>
        {onEvaluate && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={onEvaluate}
            className="rounded-xl text-xs font-bold"
          >
            <RefreshCw className={`size-3.5 mr-1.5 ${busy ? "animate-spin" : ""}`} /> Run Alert
            Evaluation
          </Button>
        )}
      </div>

      {/* Triage Overview Tabs */}
      <div className="flex flex-wrap gap-2.5">
        <button
          onClick={() => setActiveTab("All")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition-all ${
            activeTab === "All"
              ? "bg-slate-900 text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          All Exceptions ({expiredBatches.length + expiringBatches.length + lowStockItems.length})
        </button>
        <button
          onClick={() => setActiveTab("Expired")}
          className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
            activeTab === "Expired"
              ? "bg-rose-600 text-white shadow-sm"
              : "border border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100"
          }`}
        >
          <ShieldAlert className="size-3.5" />
          <span>Expired Stock ({expiredBatches.length})</span>
        </button>
        <button
          onClick={() => setActiveTab("Expiring")}
          className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
            activeTab === "Expiring"
              ? "bg-amber-600 text-white shadow-sm"
              : "border border-amber-200 bg-amber-50/70 text-amber-700 hover:bg-amber-100"
          }`}
        >
          <Clock className="size-3.5" />
          <span>Expiring Soon ({expiringBatches.length})</span>
        </button>
        <button
          onClick={() => setActiveTab("LowStock")}
          className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
            activeTab === "LowStock"
              ? "bg-brand-blue text-white shadow-sm"
              : "border border-sky-200 bg-sky-50 text-brand-blue hover:bg-sky-100"
          }`}
        >
          <AlertTriangle className="size-3.5" />
          <span>Low Stock ({lowStockItems.length})</span>
        </button>
      </div>

      {/* 1. EXPIRED STOCK SECTION */}
      {(activeTab === "All" || activeTab === "Expired") && (
        <div className="rounded-2xl border border-rose-200 bg-white shadow-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-rose-100 bg-rose-50/70 px-6 py-3.5">
            <div className="flex items-center gap-2">
              <ShieldAlert className="size-4 text-rose-600" />
              <h3 className="text-xs font-bold text-rose-950 uppercase tracking-wider">
                Expired Batches — Immediate Shelf Quarantine Required ({expiredBatches.length})
              </h3>
            </div>
            <Badge
              variant="outline"
              className="border-rose-300 bg-white text-rose-700 font-bold text-[10px]"
            >
              Critical Action
            </Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] font-bold uppercase text-slate-400 bg-slate-50/50">
                  <th className="py-3 pl-6">Medicine</th>
                  <th className="py-3">Batch</th>
                  <th className="py-3">Category</th>
                  <th className="py-3 text-right">Expired Units</th>
                  <th className="py-3">Expiry Date</th>
                  <th className="py-3">Elapsed</th>
                  <th className="py-3 pr-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {expiredBatches.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      No expired stock. Shelf hygiene is current.
                    </td>
                  </tr>
                )}
                {expiredBatches.map((it) => (
                  <tr key={it.key} className="hover:bg-rose-50/30">
                    <td className="py-3 pl-6 font-bold text-slate-900">{it.medicineName}</td>
                    <td className="py-3 font-mono font-bold text-rose-600">{it.batchNumber}</td>
                    <td className="py-3">{it.category}</td>
                    <td className="py-3 text-right font-extrabold text-rose-700">
                      {it.quantity} units
                    </td>
                    <td className="py-3 font-medium text-slate-900">{it.expiryDate}</td>
                    <td className="py-3 text-rose-600 font-semibold">
                      {Math.abs(Math.min(0, it.days))} days ago
                    </td>
                    <td className="py-3 pr-6 text-right">{renderBatchActions(it, "expired")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. EXPIRING SOON SECTION */}
      {(activeTab === "All" || activeTab === "Expiring") && (
        <div className="rounded-2xl border border-amber-200 bg-white shadow-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-amber-100 bg-amber-50/70 px-6 py-3.5">
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-amber-600" />
              <h3 className="text-xs font-bold text-amber-950 uppercase tracking-wider">
                Batches Reaching Expiry Within 30 Days ({expiringBatches.length})
              </h3>
            </div>
            <Badge
              variant="outline"
              className="border-amber-300 bg-white text-amber-800 font-bold text-[10px]"
            >
              Expiring Soon
            </Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] font-bold uppercase text-slate-400 bg-slate-50/50">
                  <th className="py-3 pl-6">Medicine</th>
                  <th className="py-3">Batch</th>
                  <th className="py-3">Category</th>
                  <th className="py-3 text-right">Remaining Units</th>
                  <th className="py-3">Expiry Date</th>
                  <th className="py-3 text-center">Countdown</th>
                  <th className="py-3 pr-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {expiringBatches.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      No batches expiring in the alert window.
                    </td>
                  </tr>
                )}
                {expiringBatches.map((it) => (
                  <tr key={it.key} className="hover:bg-amber-50/30">
                    <td className="py-3 pl-6 font-bold text-slate-900">{it.medicineName}</td>
                    <td className="py-3 font-mono font-bold text-brand-blue">{it.batchNumber}</td>
                    <td className="py-3">{it.category}</td>
                    <td className="py-3 text-right font-extrabold text-slate-900">
                      {it.quantity} units
                    </td>
                    <td className="py-3 font-medium text-slate-900">{it.expiryDate}</td>
                    <td className="py-3 text-center font-bold text-amber-700">
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px]">
                        {it.days} days left
                      </span>
                    </td>
                    <td className="py-3 pr-6 text-right">{renderBatchActions(it, "expiring")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. LOW STOCK SECTION */}
      {(activeTab === "All" || activeTab === "LowStock") && (
        <div className="rounded-2xl border border-sky-200 bg-white shadow-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-sky-100 bg-sky-50/70 px-6 py-3.5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-brand-blue" />
              <h3 className="text-xs font-bold text-deep-blue uppercase tracking-wider">
                Low Stock Threshold Alerts ({lowStockItems.length})
              </h3>
            </div>
            <Badge
              variant="outline"
              className="border-brand-blue/30 bg-white text-brand-blue font-bold text-[10px]"
            >
              Reorder Needed
            </Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] font-bold uppercase text-slate-400 bg-slate-50/50">
                  <th className="py-3 pl-6">Medicine</th>
                  <th className="py-3">Category</th>
                  <th className="py-3 text-right">Current Stock</th>
                  <th className="py-3 text-right">Min Threshold</th>
                  <th className="py-3 text-right">Shortage</th>
                  <th className="py-3">Preferred Supplier</th>
                  <th className="py-3 pr-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {lowStockItems.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      All medicines are above their minimum stock threshold.
                    </td>
                  </tr>
                )}
                {lowStockItems.map((it) => (
                  <tr key={it.id} className="hover:bg-sky-50/30">
                    <td className="py-3 pl-6 font-bold text-slate-900">{it.name}</td>
                    <td className="py-3">{it.category}</td>
                    <td className="py-3 text-right font-extrabold text-amber-700">
                      {it.totalStock} units
                    </td>
                    <td className="py-3 text-right text-slate-500">{it.minThreshold} units</td>
                    <td className="py-3 text-right font-bold text-rose-600">
                      -{it.shortage} units
                    </td>
                    <td className="py-3 font-medium text-slate-800">{it.preferredSupplier}</td>
                    <td className="py-3 pr-6 text-right">
                      <Button
                        size="sm"
                        className="h-7 text-xs font-bold bg-brand-blue hover:bg-deep-blue text-white rounded-lg"
                        onClick={() => handleAddToPo(it.name)}
                      >
                        <Plus className="size-3.5 mr-1" /> Add to PO
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. OTHER ALERT TYPES */}
      {otherAlerts.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-6 py-3.5">
            <BellRing className="size-4 text-slate-500" />
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Other Operational Alerts ({otherAlerts.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {otherAlerts.map((alert) => (
              <div
                key={alert.id}
                className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">{alert.title}</p>
                  <p className="text-[11px] text-slate-500">{alert.message}</p>
                </div>
                <div className="flex items-center gap-2">
                  {alertStatusBadge(alert.status)}
                  {onAcknowledge && alert.status === "OPEN" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => onAcknowledge(alert.id)}
                      className="h-7 text-xs font-bold"
                    >
                      Acknowledge
                    </Button>
                  )}
                  {onResolve && alert.status !== "RESOLVED" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => onResolve(alert.id)}
                      className="h-7 text-xs font-bold text-emerald-700"
                    >
                      <CheckCircle2 className="size-3 mr-1" /> Resolve
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
