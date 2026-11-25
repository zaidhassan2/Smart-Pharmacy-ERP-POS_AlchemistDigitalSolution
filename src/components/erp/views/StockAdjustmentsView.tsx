import { useMemo, useState } from "react";
import { PackageX, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { Medicine } from "@/types/pharmacy";
import type { AdjustmentKind } from "@/lib/api-endpoints";

interface StockAdjustmentsViewProps {
  medicines: Medicine[];
  apiMode?: boolean;
  busy?: boolean;
  onSubmit: (payload: {
    batchId: string;
    kind: AdjustmentKind;
    direction?: "IN" | "OUT";
    quantity?: number;
    countedQuantity?: number;
    reason: string;
  }) => Promise<boolean>;
}

const KINDS: Array<{ value: AdjustmentKind; label: string; hint: string }> = [
  {
    value: "ADJUSTMENT",
    label: "Stock Correction (In / Out)",
    hint: "Correct system stock up or down for a batch.",
  },
  {
    value: "DAMAGE",
    label: "Damage Write-off",
    hint: "Remove units damaged in storage or handling.",
  },
  {
    value: "EXPIRY",
    label: "Expiry Write-off",
    hint: "Remove expired or near-expiry stock from saleable quantity.",
  },
  {
    value: "COUNT",
    label: "Physical Count Correction",
    hint: "Set the batch quantity to the physically counted amount.",
  },
];

export function StockAdjustmentsView({
  medicines,
  apiMode = false,
  busy = false,
  onSubmit,
}: StockAdjustmentsViewProps) {
  const [medicineId, setMedicineId] = useState("");
  const [batchId, setBatchId] = useState("");
  const [kind, setKind] = useState<AdjustmentKind>("DAMAGE");
  const [direction, setDirection] = useState<"IN" | "OUT">("OUT");
  const [quantity, setQuantity] = useState(1);
  const [countedQuantity, setCountedQuantity] = useState(0);
  const [reason, setReason] = useState("");
  const [result, setResult] = useState<{ previousQty: number; newQty: number } | null>(null);

  const batchIdOf = (batch: Medicine["batches"][number]) => (batch as { id?: string }).id ?? "";

  const batches = useMemo(() => {
    const medicine = medicines.find((entry) => entry.id === medicineId);
    return (medicine?.batches ?? []).filter((batch) => batchIdOf(batch));
  }, [medicines, medicineId]);

  const selectedBatch = batches.find((batch) => batchIdOf(batch) === batchId);
  const projected =
    kind === "COUNT" && selectedBatch
      ? countedQuantity
      : selectedBatch
        ? kind === "ADJUSTMENT" && direction === "IN"
          ? selectedBatch.availableQty + quantity
          : Math.max(0, selectedBatch.availableQty - quantity)
        : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchId) return;
    const payload =
      kind === "COUNT"
        ? { batchId, kind, countedQuantity, reason: reason.trim() }
        : { batchId, kind, direction, quantity, reason: reason.trim() };
    const ok = await onSubmit(payload);
    if (ok) {
      setResult({ previousQty: selectedBatch?.availableQty ?? 0, newQty: projected ?? 0 });
      setReason("");
    }
  };

  if (!apiMode) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card">
        <PackageX className="mx-auto size-10 text-slate-300" />
        <h2 className="mt-3 text-lg font-bold text-slate-900">Stock Adjustments</h2>
        <p className="mt-1 text-xs text-slate-500">
          Damage write-offs, expiry write-offs and physical count corrections are recorded against
          the live inventory and require the backend API. Demo mode does not change stock records.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Stock Adjustments</h1>
        <p className="mt-1 text-xs text-slate-500">
          Damage and expiry write-offs, plus physical count corrections. Every adjustment writes an
          immutable stock movement and requires a reason. Restricted to administrators and
          pharmacists.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card lg:col-span-3"
        >
          <div>
            <label className="block text-xs font-bold text-slate-700">Medicine</label>
            <select
              value={medicineId}
              onChange={(e) => {
                setMedicineId(e.target.value);
                setBatchId("");
              }}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium"
            >
              <option value="">Select a medicine…</option>
              {medicines.map((medicine) => (
                <option key={medicine.id} value={medicine.id}>
                  {medicine.name} ({medicine.totalStock} in stock)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700">Batch</label>
            <select
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              disabled={!medicineId}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium disabled:opacity-60"
            >
              <option value="">Select a batch…</option>
              {batches.map((batch) => (
                <option key={batchIdOf(batch)} value={batchIdOf(batch)}>
                  {batch.batchNumber} · {batch.availableQty} units · exp {batch.expiryDate} (
                  {batch.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700">Adjustment Type</label>
            <div className="mt-1 grid gap-2 sm:grid-cols-2">
              {KINDS.map((entry) => (
                <button
                  key={entry.value}
                  type="button"
                  onClick={() => setKind(entry.value)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    kind === entry.value
                      ? "border-brand-blue bg-sky-soft"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">{entry.label}</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">{entry.hint}</p>
                </button>
              ))}
            </div>
          </div>

          {kind === "COUNT" ? (
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Physically Counted Quantity
              </label>
              <Input
                type="number"
                min="0"
                required
                value={countedQuantity}
                onChange={(e) => setCountedQuantity(Number(e.target.value))}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700">Direction</label>
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as "IN" | "OUT")}
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-medium"
                >
                  <option value="OUT">Remove stock</option>
                  <option value="IN">Add stock</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">Quantity</label>
                <Input
                  type="number"
                  min="1"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700">
              Reason <span className="text-rose-500">*</span>
            </label>
            <Input
              required
              minLength={3}
              placeholder="e.g. Boxes crushed in transit, batch expired on shelf…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="mt-1 h-9 rounded-xl"
            />
          </div>

          {selectedBatch && projected !== null && (
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-xs">
              <span className="text-slate-500">
                {selectedBatch.medicineName} · {selectedBatch.batchNumber}
              </span>
              <span className="font-bold text-slate-900">
                {selectedBatch.availableQty} → {projected} units
              </span>
            </div>
          )}

          <Button
            type="submit"
            disabled={busy || !batchId || reason.trim().length < 3}
            className="w-full rounded-xl bg-brand-blue text-xs font-bold text-white hover:bg-deep-blue disabled:opacity-60"
          >
            {busy ? "Posting adjustment…" : "Post Stock Adjustment"}
          </Button>
        </form>

        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Info className="size-4 text-brand-blue" /> How adjustments work
            </h3>
            <ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-slate-600">
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                Every adjustment creates a stock movement with previous and resulting quantities.
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                Damage and expiry write-offs are recorded as dedicated movement types for reporting.
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                Stock can never go below zero; over-deductions are rejected.
              </li>
              <li className="flex gap-2">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                Adjustments are restricted to Admin/Pharmacist and are audit-logged.
              </li>
            </ul>
          </div>

          {result && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-card">
              <h3 className="text-sm font-bold text-emerald-800">Adjustment posted</h3>
              <p className="mt-1 text-xs text-emerald-700">
                Batch quantity changed from <strong>{result.previousQty}</strong> to{" "}
                <strong>{result.newQty}</strong> units.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 rounded-lg bg-white text-[11px] font-bold"
                onClick={() => setResult(null)}
              >
                Dismiss
              </Button>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
            <h3 className="text-sm font-bold text-slate-900">Batch status legend</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge
                variant="outline"
                className="border-emerald-200 bg-emerald-50 text-emerald-700"
              >
                Active
              </Badge>
              <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
                Expiring Soon
              </Badge>
              <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700">
                Expired
              </Badge>
              <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-600">
                Depleted
              </Badge>
              <Badge variant="outline" className="border-purple-200 bg-purple-50 text-purple-700">
                Quarantined
              </Badge>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
