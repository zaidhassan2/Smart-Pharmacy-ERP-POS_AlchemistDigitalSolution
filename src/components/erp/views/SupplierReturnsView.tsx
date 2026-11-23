import { useMemo, useState } from "react";
import { Plus, FileText, Printer, Eye, AlertTriangle, CheckCircle2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import type { SupplierReturn, Supplier, Medicine, Batch } from "@/types/pharmacy";

type ReturnReason = SupplierReturn["items"][0]["reason"];
type TransitionAction = "confirm" | "credit" | "settle";

interface BatchOption extends Batch {
  id?: string;
  medicineId: string;
}

interface SupplierReturnsViewProps {
  supplierReturns: SupplierReturn[];
  suppliers: Supplier[];
  medicines: Medicine[];
  onAddSupplierReturn: (
    ret: SupplierReturn,
  ) => Promise<SupplierReturn | null> | SupplierReturn | void;
  onTransitionReturn?: ((id: string, action: TransitionAction) => void) | undefined;
  onCreateReturn?:
    | ((payload: {
        supplierId: string;
        batchId: string;
        quantity: number;
        reason: string;
      }) => Promise<SupplierReturn | null>)
    | undefined;
  busy?: boolean;
  userRole: "admin" | "cashier";
}

const REASON_CODES: Record<ReturnReason, string> = {
  Expired: "EXPIRED",
  "Near Expiry": "NEAR_EXPIRY",
  Damaged: "DAMAGED",
  Defective: "DEFECTIVE",
  Recall: "RECALL",
  Other: "OTHER",
};

function rawStatusOf(ret: SupplierReturn): string {
  return (ret as SupplierReturn & { rawStatus?: string }).rawStatus ?? "";
}

function statusBadgeClass(status: string) {
  switch (status) {
    case "Settled":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "Credit Received":
      return "border-sky-200 bg-sky-50 text-sky-700";
    default:
      return "border-amber-200 bg-amber-50 text-amber-800";
  }
}

export function SupplierReturnsView({
  supplierReturns,
  suppliers,
  medicines,
  onAddSupplierReturn,
  onTransitionReturn,
  onCreateReturn,
  busy = false,
  userRole,
}: SupplierReturnsViewProps) {
  const [selectedReturn, setSelectedReturn] = useState<SupplierReturn | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const batches = useMemo<BatchOption[]>(
    () =>
      medicines.flatMap((medicine) =>
        medicine.batches.map((batch) => ({
          ...batch,
          medicineId: medicine.id,
          medicineName: medicine.name,
        })),
      ),
    [medicines],
  );

  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? "");
  const supplierName =
    suppliers.find((supplier) => supplier.id === supplierId)?.name ?? suppliers[0]?.name ?? "";
  const supplierBatches = useMemo(
    () =>
      batches.filter(
        (batch) =>
          batch.availableQty > 0 &&
          batch.status !== "Expired" &&
          (!batch.supplier || !supplierName || batch.supplier === supplierName),
      ),
    [batches, supplierName],
  );

  const [batchId, setBatchId] = useState("");
  const selectedBatch = supplierBatches.find((batch) => batch.id === batchId) ?? supplierBatches[0];

  const [medicineName, setMedicineName] = useState("");
  const [batchNumber, setBatchNumber] = useState("");
  const [returnQty, setReturnQty] = useState(1);
  const [unitPrice, setUnitPrice] = useState(0);
  const [reason, setReason] = useState<ReturnReason>("Expired");

  const effectiveMedicine = selectedBatch?.medicineName || medicineName;
  const effectiveBatchNumber = selectedBatch?.batchNumber || batchNumber;
  const effectiveUnitPrice = selectedBatch?.purchasePrice ?? unitPrice;
  const maxQty = selectedBatch?.availableQty ?? 1_000_000;

  const openCreateDialog = () => {
    const first = supplierBatches[0];
    setBatchId(first?.id ?? "");
    setReturnQty(1);
    setReason("Expired");
    setMedicineName(first?.medicineName ?? "");
    setBatchNumber(first?.batchNumber ?? "");
    setUnitPrice(first?.purchasePrice ?? 0);
    setIsAddOpen(true);
  };

  const handleCreateDebitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      toast.error("Select a distributor first.");
      return;
    }
    if (returnQty <= 0 || returnQty > maxQty) {
      toast.error(`Return quantity must be between 1 and ${maxQty}.`);
      return;
    }
    if (onCreateReturn) {
      if (!selectedBatch?.id) {
        toast.error("Select a live stock batch before issuing a debit note.");
        return;
      }
      setSubmitting(true);
      try {
        const created = await onCreateReturn({
          supplierId,
          batchId: selectedBatch.id,
          quantity: returnQty,
          reason: REASON_CODES[reason],
        });
        if (!created) return;
        toast.success(
          `Debit note ${created.debitNoteNumber || created.id} issued to ${supplierName}.`,
        );
        setIsAddOpen(false);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const totalAmount = returnQty * effectiveUnitPrice;
    const newReturn: SupplierReturn = {
      id: `supret-${Date.now()}`,
      debitNoteNumber: `DN-2026-${Math.floor(100 + Math.random() * 900)}`,
      supplierName,
      returnDate: "Today",
      items: [
        {
          medicineName: effectiveMedicine,
          batchNumber: effectiveBatchNumber,
          quantity: returnQty,
          purchasePrice: effectiveUnitPrice,
          totalAmount,
          reason,
        },
      ],
      totalAmount,
      status: "Pending Distributor Credit",
    };
    setSubmitting(true);
    try {
      const created = await onAddSupplierReturn(newReturn);
      if (created === null) return;
      toast.success(
        `Debit Note #${created?.debitNoteNumber || newReturn.debitNoteNumber} issued to ${supplierName}`,
      );
      setIsAddOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Distributor Returns & Debit Notes
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Issue formal vendor debit notes for expired batches, damaged goods, or manufacturer
            recalls.
          </p>
        </div>
        {userRole === "admin" && (
          <Button
            onClick={openCreateDialog}
            disabled={busy}
            className="gap-2 rounded-xl bg-brand-blue text-xs font-bold text-white hover:bg-deep-blue shadow-sm"
          >
            <Plus className="size-4" />
            <span>Create Debit Note</span>
          </Button>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 pl-5">Debit Note #</th>
                <th className="py-3.5">Distributor</th>
                <th className="py-3.5">Return Date</th>
                <th className="py-3.5">Returned Medicine & Batch</th>
                <th className="py-3.5 text-center">Quantity</th>
                <th className="py-3.5">Return Reason</th>
                <th className="py-3.5 text-right">Debit Claim (PKR)</th>
                <th className="py-3.5 text-center">Status</th>
                <th className="py-3.5 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {supplierReturns.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    No distributor returns have been issued yet.
                  </td>
                </tr>
              )}
              {supplierReturns.map((ret) => {
                const rawStatus = rawStatusOf(ret);
                return (
                  <tr key={ret.id} className="hover:bg-slate-50">
                    <td className="py-3 pl-5 font-mono font-bold text-brand-blue">
                      #{ret.debitNoteNumber || ret.id.slice(0, 8)}
                    </td>
                    <td className="py-3 font-semibold text-slate-900">{ret.supplierName}</td>
                    <td className="py-3 text-slate-500">{ret.returnDate}</td>
                    <td className="py-3">
                      <p className="font-bold text-slate-900">{ret.items[0]?.medicineName}</p>
                      <p className="text-[10px] font-mono text-slate-400">
                        Batch: {ret.items[0]?.batchNumber}
                      </p>
                    </td>
                    <td className="py-3 text-center font-bold text-slate-900">
                      {ret.items[0]?.quantity} units
                    </td>
                    <td className="py-3">
                      <Badge
                        variant="outline"
                        className="border-rose-200 bg-rose-50 text-rose-700 font-bold text-[10px]"
                      >
                        {ret.items[0]?.reason}
                      </Badge>
                    </td>
                    <td className="py-3 text-right font-extrabold text-slate-900">
                      Rs. {ret.totalAmount.toLocaleString()}
                    </td>
                    <td className="py-3 text-center">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusBadgeClass(ret.status)}`}
                      >
                        {ret.status}
                      </span>
                    </td>
                    <td className="py-3 pr-5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {onTransitionReturn && rawStatus === "DRAFT" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={() => onTransitionReturn(ret.id, "confirm")}
                            className="h-7 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
                          >
                            <CheckCircle2 className="size-3.5 mr-1" /> Confirm
                          </Button>
                        )}
                        {onTransitionReturn && rawStatus === "CONFIRMED" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={() => onTransitionReturn(ret.id, "credit")}
                            className="h-7 text-xs font-bold text-brand-blue hover:bg-sky-soft"
                          >
                            <FileText className="size-3.5 mr-1" /> Credit
                          </Button>
                        )}
                        {onTransitionReturn && rawStatus === "CREDITED" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={() => onTransitionReturn(ret.id, "settle")}
                            className="h-7 text-xs font-bold text-slate-700 hover:bg-slate-100"
                          >
                            <Wallet className="size-3.5 mr-1" /> Settle
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedReturn(ret)}
                          className="h-7 text-xs font-bold text-brand-blue hover:bg-sky-soft"
                        >
                          <Eye className="size-3.5 mr-1" /> View
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* View Debit Note Dialog */}
      <Dialog
        open={selectedReturn !== null}
        onOpenChange={(open) => !open && setSelectedReturn(null)}
      >
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Distributor Debit Note #{selectedReturn?.debitNoteNumber}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Supplier: {selectedReturn?.supplierName} · Date: {selectedReturn?.returnDate}
            </DialogDescription>
          </DialogHeader>

          {selectedReturn && (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 font-mono text-xs space-y-2">
              <div className="text-center border-b pb-2">
                <p className="font-bold text-slate-900">MEDIFLOW CLINICAL PHARMACY</p>
                <p className="text-[10px] text-slate-500">DISTRIBUTOR DEBIT ADJUSTMENT VOUCHER</p>
              </div>
              <div className="space-y-1 py-1">
                <p>
                  <span className="font-bold">Distributor: </span>
                  {selectedReturn.supplierName}
                </p>
                <p>
                  <span className="font-bold">Item: </span>
                  {selectedReturn.items[0]?.medicineName}
                </p>
                <p>
                  <span className="font-bold">Batch Reference: </span>
                  {selectedReturn.items[0]?.batchNumber}
                </p>
                <p>
                  <span className="font-bold">Quantity Returned: </span>
                  {selectedReturn.items[0]?.quantity} units
                </p>
                <p>
                  <span className="font-bold">Unit Purchase Cost: </span>Rs.{" "}
                  {selectedReturn.items[0]?.purchasePrice.toFixed(2)}
                </p>
                <p>
                  <span className="font-bold">Return Cause: </span>
                  {selectedReturn.items[0]?.reason}
                </p>
              </div>
              <div className="flex justify-between font-extrabold text-sm border-t pt-2">
                <span>Total Debit Claim:</span>
                <span className="text-rose-700">Rs. {selectedReturn.totalAmount.toFixed(2)}</span>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              className="rounded-xl text-xs font-bold"
              onClick={() => setSelectedReturn(null)}
            >
              Close
            </Button>
            <Button
              className="rounded-xl bg-slate-900 text-white text-xs font-bold"
              onClick={() => {
                toast.success("Printing debit note.");
                setSelectedReturn(null);
              }}
            >
              <Printer className="size-3.5 mr-1" /> Print Debit Note
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Debit Note Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Issue Distributor Debit Note
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Return expired or damaged stock for credit adjustment.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateDebitNote} className="space-y-3 pt-2 text-xs">
            <div>
              <label className="block font-semibold text-slate-700">Select Distributor</label>
              <select
                value={supplierId}
                onChange={(e) => {
                  setSupplierId(e.target.value);
                  setBatchId("");
                }}
                className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-medium"
              >
                {suppliers.length === 0 && <option value="">No distributors registered</option>}
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </select>
            </div>

            {supplierBatches.length > 0 ? (
              <div>
                <label className="block font-semibold text-slate-700">
                  Stock Batch (medicine &amp; lot)
                </label>
                <select
                  value={selectedBatch?.id ?? ""}
                  onChange={(e) => setBatchId(e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-medium"
                >
                  {supplierBatches.map((batch, index) => (
                    <option
                      key={batch.id ?? `${batch.batchNumber}-${index}`}
                      value={batch.id ?? ""}
                    >
                      {batch.medicineName} · {batch.batchNumber} · {batch.availableQty} available
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10px] text-slate-500">
                  Only non-expired batches with available stock from this distributor are listed.
                </p>
              </div>
            ) : (
              <>
                <div>
                  <label className="block font-semibold text-slate-700">Medicine & Strength</label>
                  <Input
                    required
                    value={medicineName}
                    onChange={(e) => setMedicineName(e.target.value)}
                    className="mt-1 h-9 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">Batch Number</label>
                  <Input
                    required
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    className="mt-1 h-9 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">Purchase Price</label>
                  <Input
                    type="number"
                    step="0.1"
                    required
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(Number(e.target.value))}
                    className="mt-1 h-9 rounded-xl"
                  />
                </div>
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-[10px] text-amber-800">
                  <AlertTriangle className="mr-1 inline size-3" />
                  No live stock batch is available for this distributor. Free-text entries are only
                  used in demo mode.
                </p>
              </>
            )}

            {selectedBatch && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-600">
                <p>
                  <span className="font-bold text-slate-900">{selectedBatch.medicineName}</span> ·
                  Lot {selectedBatch.batchNumber}
                </p>
                <p>
                  Expiry: {selectedBatch.expiryDate} · Unit cost: Rs.{" "}
                  {selectedBatch.purchasePrice.toFixed(2)} · On hand: {selectedBatch.availableQty}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700">Return Quantity</label>
                <Input
                  type="number"
                  min="1"
                  max={maxQty}
                  required
                  value={returnQty}
                  onChange={(e) => setReturnQty(Number(e.target.value))}
                  className="mt-1 h-9 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Return Reason</label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value as ReturnReason)}
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold"
                >
                  <option value="Expired">Expired in Stock</option>
                  <option value="Near Expiry">Near Expiry (&lt; 30d)</option>
                  <option value="Damaged">Damaged Packaging</option>
                  <option value="Defective">Defective Seal</option>
                  <option value="Recall">Manufacturer Recall</option>
                </select>
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setIsAddOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting || busy}
                className="rounded-xl bg-brand-blue text-white hover:bg-deep-blue font-bold"
              >
                {submitting ? "Issuing…" : "Issue Debit Note"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
