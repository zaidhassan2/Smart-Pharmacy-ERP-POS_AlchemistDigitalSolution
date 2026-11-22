import { useState, useMemo } from "react";
import { Clock, AlertTriangle, ShieldAlert, Calendar, DollarSign, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import type { Medicine, Batch } from "@/types/pharmacy";

interface ExpiryManagementViewProps {
  medicines: Medicine[];
}

export type ExpiryBatchItem = Batch & {
  medicineName: string;
  category: string;
  valuation: number;
};

export function ExpiryManagementView({ medicines }: ExpiryManagementViewProps) {
  const [rangeFilter, setRangeFilter] = useState<"All" | "7d" | "30d" | "60d" | "90d" | "Expired">(
    "All",
  );

  const allBatches = useMemo(() => {
    const list: ExpiryBatchItem[] = [];
    medicines.forEach((m) => {
      m.batches.forEach((b) => {
        list.push({
          ...b,
          medicineName: m.name,
          category: m.category,
          valuation: b.availableQty * b.purchasePrice,
        });
      });
    });
    return list;
  }, [medicines]);

  // Groupings
  const expired = allBatches.filter((b) => b.daysToExpiry <= 0);
  const within7d = allBatches.filter((b) => b.daysToExpiry > 0 && b.daysToExpiry <= 7);
  const within30d = allBatches.filter((b) => b.daysToExpiry > 7 && b.daysToExpiry <= 30);
  const within60d = allBatches.filter((b) => b.daysToExpiry > 30 && b.daysToExpiry <= 60);
  const within90d = allBatches.filter((b) => b.daysToExpiry > 60 && b.daysToExpiry <= 90);

  const totalValueAtRisk = [...expired, ...within7d, ...within30d].reduce(
    (acc, b) => acc + b.valuation,
    0,
  );

  const displayed = useMemo(() => {
    switch (rangeFilter) {
      case "Expired":
        return expired;
      case "7d":
        return within7d;
      case "30d":
        return within30d;
      case "60d":
        return within60d;
      case "90d":
        return within90d;
      default:
        return allBatches.filter((b) => b.daysToExpiry <= 90);
    }
  }, [allBatches, rangeFilter, expired, within7d, within30d, within60d, within90d]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Batch Expiry Management & Timeline
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Proactive shelf inspection, inventory value-at-risk analysis, and distributor return
            scheduling.
          </p>
        </div>
      </div>

      {/* Value At Risk Summary Card */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 shadow-2xs">
          <p className="text-[10px] font-bold text-rose-800 uppercase">Immediate Value at Risk</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-700">
            Rs. {totalValueAtRisk.toLocaleString()}
          </p>
          <span className="text-[11px] text-rose-600 font-semibold">
            {expired.length + within7d.length + within30d.length} batches &lt; 30d
          </span>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 shadow-2xs">
          <p className="text-[10px] font-bold text-amber-800 uppercase">Near Expiry (7-30 Days)</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-700">{within30d.length} Batches</p>
          <span className="text-[11px] text-amber-800 font-medium">
            Eligible for distributor return
          </span>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-[10px] font-bold text-slate-500 uppercase">Medium Horizon (60 Days)</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{within60d.length} Batches</p>
          <span className="text-[11px] text-slate-500 font-medium">Normal FEFO circulation</span>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-[10px] font-bold text-slate-500 uppercase">Safe Horizon (90+ Days)</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">
            {allBatches.filter((b) => b.daysToExpiry > 90).length} Batches
          </p>
          <span className="text-[11px] text-emerald-600 font-medium">Healthy shelf life</span>
        </div>
      </div>

      {/* Timeline Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        <span className="text-xs font-bold text-slate-500 mr-2">Filter Timeline:</span>
        <button
          onClick={() => setRangeFilter("All")}
          className={`rounded-lg px-3 py-1 text-xs font-bold ${rangeFilter === "All" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}
        >
          All Attention (&lt; 90d)
        </button>
        <button
          onClick={() => setRangeFilter("Expired")}
          className={`rounded-lg px-3 py-1 text-xs font-bold ${rangeFilter === "Expired" ? "bg-rose-600 text-white" : "bg-slate-100 text-slate-700"}`}
        >
          Expired ({expired.length})
        </button>
        <button
          onClick={() => setRangeFilter("7d")}
          className={`rounded-lg px-3 py-1 text-xs font-bold ${rangeFilter === "7d" ? "bg-amber-600 text-white" : "bg-slate-100 text-slate-700"}`}
        >
          Within 7 Days ({within7d.length})
        </button>
        <button
          onClick={() => setRangeFilter("30d")}
          className={`rounded-lg px-3 py-1 text-xs font-bold ${rangeFilter === "30d" ? "bg-amber-600 text-white" : "bg-slate-100 text-slate-700"}`}
        >
          Within 30 Days ({within30d.length})
        </button>
        <button
          onClick={() => setRangeFilter("60d")}
          className={`rounded-lg px-3 py-1 text-xs font-bold ${rangeFilter === "60d" ? "bg-brand-blue text-white" : "bg-slate-100 text-slate-700"}`}
        >
          Within 60 Days ({within60d.length})
        </button>
      </div>

      {/* Batch Expiry Ledger */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 pl-5">Medicine Name</th>
                <th className="py-3.5">Batch #</th>
                <th className="py-3.5">Category</th>
                <th className="py-3.5">Supplier</th>
                <th className="py-3.5">Expiry Date</th>
                <th className="py-3.5 text-right">Available Qty</th>
                <th className="py-3.5 text-right">Valuation at Cost</th>
                <th className="py-3.5 text-center">Countdown</th>
                <th className="py-3.5 pr-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {displayed.map((b, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="py-3 pl-5 font-bold text-slate-900">{b.medicineName}</td>
                  <td className="py-3 font-mono font-bold text-brand-blue">{b.batchNumber}</td>
                  <td className="py-3">{b.category}</td>
                  <td className="py-3 text-slate-600 truncate max-w-xs">{b.supplier}</td>
                  <td className="py-3 font-medium text-slate-900">{b.expiryDate}</td>
                  <td className="py-3 text-right font-extrabold text-slate-900">
                    {b.availableQty} units
                  </td>
                  <td className="py-3 text-right font-medium">Rs. {b.valuation.toFixed(2)}</td>
                  <td className="py-3 text-center">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        b.daysToExpiry <= 0
                          ? "bg-rose-100 text-rose-800"
                          : b.daysToExpiry <= 15
                            ? "bg-amber-100 text-amber-800"
                            : "bg-sky-100 text-brand-blue"
                      }`}
                    >
                      {b.daysToExpiry <= 0 ? "EXPIRED" : `${b.daysToExpiry} days`}
                    </span>
                  </td>
                  <td className="py-3 pr-5 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs font-bold text-brand-blue"
                      onClick={() =>
                        toast.success(`Reviewing batch ${b.batchNumber} for credit return.`)
                      }
                    >
                      Process Return
                    </Button>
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
