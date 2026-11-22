import { useState } from "react";
import {
  AlertTriangle,
  Clock,
  PackageX,
  ArrowRight,
  ShieldAlert,
  Plus,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import type { Medicine } from "@/types/pharmacy";

interface AlertsCenterViewProps {
  medicines: Medicine[];
  onOpenPoCreate?: () => void;
}

interface ExpiredAlertItem extends Batch {
  medicineName: string;
  category: string;
  daysPast: number;
}

interface ExpiringAlertItem extends Batch {
  medicineName: string;
  category: string;
}

interface LowStockAlertItem extends Medicine {
  shortage: number;
  preferredSupplier: string;
}

export function AlertsCenterView({ medicines, onOpenPoCreate }: AlertsCenterViewProps) {
  const [activeTab, setActiveTab] = useState<"All" | "Expired" | "Expiring" | "LowStock">("All");

  // Filter 3 groups
  const expiredBatches: ExpiredAlertItem[] = [];
  const expiringBatches: ExpiringAlertItem[] = [];
  const lowStockItems: LowStockAlertItem[] = [];

  medicines.forEach((med) => {
    if (med.totalStock <= med.minThreshold) {
      lowStockItems.push({
        ...med,
        shortage: Math.max(0, med.minThreshold - med.totalStock),
        preferredSupplier: med.batches[0]?.supplier || "WellSpring Distributors",
      });
    }

    med.batches.forEach((b) => {
      if (b.status === "Expired" || b.daysToExpiry <= 0) {
        expiredBatches.push({
          ...b,
          medicineName: med.name,
          category: med.category,
          daysPast: Math.abs(b.daysToExpiry),
        });
      } else if (b.status === "Expiring Soon" || b.daysToExpiry <= 30) {
        expiringBatches.push({
          ...b,
          medicineName: med.name,
          category: med.category,
        });
      }
    });
  });

  const handleAddToPo = (medName: string) => {
    toast.success(`Added ${medName} to replenishment purchase order draft.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Pharmacy Alerts Center
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Real-time critical inventory exceptions: Expired stock, upcoming lot expiries, and
            reorder alerts.
          </p>
        </div>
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
                {expiredBatches.map((it, idx) => (
                  <tr key={idx} className="hover:bg-rose-50/30">
                    <td className="py-3 pl-6 font-bold text-slate-900">{it.medicineName}</td>
                    <td className="py-3 font-mono font-bold text-rose-600">{it.batchNumber}</td>
                    <td className="py-3">{it.category}</td>
                    <td className="py-3 text-right font-extrabold text-rose-700">
                      {it.availableQty} units
                    </td>
                    <td className="py-3 font-medium text-slate-900">{it.expiryDate}</td>
                    <td className="py-3 text-rose-600 font-semibold">{it.daysPast} days ago</td>
                    <td className="py-3 pr-6 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs font-bold text-rose-700 border-rose-200 hover:bg-rose-50"
                        onClick={() =>
                          toast.success(`Batch ${it.batchNumber} isolated to quarantine bin.`)
                        }
                      >
                        Transfer to Quarantine
                      </Button>
                    </td>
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
                {expiringBatches.map((it, idx) => (
                  <tr key={idx} className="hover:bg-amber-50/30">
                    <td className="py-3 pl-6 font-bold text-slate-900">{it.medicineName}</td>
                    <td className="py-3 font-mono font-bold text-brand-blue">{it.batchNumber}</td>
                    <td className="py-3">{it.category}</td>
                    <td className="py-3 text-right font-extrabold text-slate-900">
                      {it.availableQty} units
                    </td>
                    <td className="py-3 font-medium text-slate-900">{it.expiryDate}</td>
                    <td className="py-3 text-center font-bold text-amber-700">
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px]">
                        {it.daysToExpiry} days left
                      </span>
                    </td>
                    <td className="py-3 pr-6 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs font-bold text-amber-800 border-amber-200 hover:bg-amber-50"
                        onClick={() =>
                          toast.success(
                            `Supplier debit return ticket prepared for batch ${it.batchNumber}.`,
                          )
                        }
                      >
                        Prepare Supplier Return
                      </Button>
                    </td>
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
                {lowStockItems.map((it, idx) => (
                  <tr key={idx} className="hover:bg-sky-50/30">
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
    </div>
  );
}
