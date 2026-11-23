import { useState } from "react";
import { RotateCcw, Search, CheckCircle2, XCircle, Wallet, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import type { SaleTransaction, CustomerReturn } from "@/types/pharmacy";

interface CustomerReturnsViewProps {
  sales: SaleTransaction[];
  customerReturns: CustomerReturn[];
  onAddReturn: (ret: CustomerReturn) => Promise<CustomerReturn | null> | CustomerReturn | void;
  onInspectReturn?: ((id: string, decision: "approve" | "reject" | "refund") => void) | undefined;
  busy?: boolean;
  apiMode?: boolean;
  cashierName: string;
}

const RETURN_STATUS_LABELS: Record<string, string> = {
  PENDING_INSPECTION: "Pending Inspection",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  REFUNDED: "Refunded",
};

function rawStatusOf(ret: CustomerReturn): string {
  return (ret as CustomerReturn & { rawStatus?: string }).rawStatus ?? "";
}

function statusClass(status: string) {
  switch (status) {
    case "APPROVED":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "REJECTED":
      return "border-rose-200 bg-rose-50 text-rose-700";
    case "REFUNDED":
      return "border-sky-200 bg-sky-50 text-sky-700";
    default:
      return "border-amber-200 bg-amber-50 text-amber-800";
  }
}

export function CustomerReturnsView({
  sales,
  customerReturns,
  onAddReturn,
  onInspectReturn,
  busy = false,
  apiMode = false,
  cashierName,
}: CustomerReturnsViewProps) {
  const [invoiceQuery, setInvoiceQuery] = useState("");
  const [matchedSale, setMatchedSale] = useState<SaleTransaction | null>(null);
  const [selectedItemIndex, setSelectedItemIndex] = useState<number | null>(null);
  const [returnQty, setReturnQty] = useState(1);
  const [returnReason, setReturnReason] =
    useState<CustomerReturn["items"][0]["reason"]>("Customer Changed Mind");
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [lastReturn, setLastReturn] = useState<CustomerReturn | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const eligibleQty = (sale: SaleTransaction, index: number) => {
    const item = sale.items[index] as SaleTransaction["items"][number] & {
      returnedQty?: number;
    };
    return Math.max(0, item.quantity - (item.returnedQty ?? 0));
  };

  const handleSearchInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = invoiceQuery.trim().toUpperCase();
    const found = sales.find(
      (s) =>
        s.invoiceNumber.toUpperCase() === clean || s.invoiceNumber.replace("INV-", "") === clean,
    );
    if (found) {
      setMatchedSale(found);
      setSelectedItemIndex(0);
      setReturnQty(1);
      toast.success(`Found Invoice #${found.invoiceNumber} for ${found.customerName}`);
    } else {
      toast.error(`Invoice "${invoiceQuery}" not found in current ledger.`);
    }
  };

  const handleConfirmReturn = async () => {
    if (!matchedSale || selectedItemIndex === null) return;
    const item = matchedSale.items[selectedItemIndex];
    if (!item) {
      toast.error("Select a valid sale line.");
      return;
    }
    const eligible = eligibleQty(matchedSale, selectedItemIndex);

    if (eligible <= 0) {
      toast.error("Every unit on this line has already been returned.");
      return;
    }
    if (returnQty <= 0 || returnQty > eligible) {
      toast.error(`Return quantity must be between 1 and ${eligible}`);
      return;
    }

    const refund = returnQty * item.unitPrice;

    const newReturn: CustomerReturn = {
      id: `ret-${Date.now()}`,
      returnNumber: `RET-2026-${Math.floor(100 + Math.random() * 900)}`,
      originalInvoice: matchedSale.invoiceNumber,
      customerName: matchedSale.customerName,
      returnDate: "Today, Just now",
      items: [
        {
          medicineName: item.medicineName,
          batchNumber: item.batchNumber,
          returnQty,
          unitRefund: item.unitPrice,
          totalRefund: refund,
          reason: returnReason,
        },
      ],
      totalRefund: refund,
      processedBy: cashierName,
    };

    setSubmitting(true);
    try {
      const created = await onAddReturn(newReturn);
      if (created === null) return;
      const record = created ?? newReturn;
      setLastReturn(record);
      setMatchedSale(null);
      setSelectedItemIndex(null);
      setInvoiceQuery("");
      setIsReceiptOpen(true);
      if (apiMode) {
        toast.success(
          `Return ${record.returnNumber} recorded. Stock is quarantined pending pharmacist inspection.`,
        );
      } else {
        toast.success(`Return #${record.returnNumber} processed. Refund: Rs. ${refund.toFixed(2)}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Patient & Customer Returns
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Process verified refunds against original sales invoices with original batch lot tracking.
          Returned stock is quarantined until a pharmacist inspects it.
        </p>
      </div>

      {/* 9-Step Verification Wizard Card */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card space-y-5">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <RotateCcw className="size-4 text-brand-blue" />
          <span>Step 1: Search Original Sales Invoice</span>
        </h3>

        <form onSubmit={handleSearchInvoice} className="flex gap-2">
          <Input
            placeholder="Enter Invoice Number (e.g. INV-10482 or 10482)..."
            value={invoiceQuery}
            onChange={(e) => setInvoiceQuery(e.target.value)}
            className="h-10 rounded-xl text-xs max-w-md font-mono"
          />
          <Button
            type="submit"
            className="h-10 rounded-xl bg-brand-blue text-white text-xs font-bold hover:bg-deep-blue"
          >
            <Search className="size-3.5 mr-1.5" /> Look Up Invoice
          </Button>
        </form>

        {/* Matched Sale Details */}
        {matchedSale && (
          <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between text-xs border-b border-sky-100 pb-2">
              <div>
                <span className="font-bold text-slate-900">
                  Invoice: #{matchedSale.invoiceNumber}
                </span>
                <span className="ml-2 text-slate-500">({matchedSale.timestamp})</span>
              </div>
              <div>
                <span className="text-slate-600">
                  Customer: <strong className="text-slate-900">{matchedSale.customerName}</strong>
                </span>
              </div>
            </div>

            {/* Select Item to Return */}
            <div>
              <p className="text-xs font-bold text-slate-800 mb-2">
                Step 2: Select Purchased Item to Return
              </p>
              <div className="space-y-1.5">
                {matchedSale.items.map((it, idx) => {
                  const eligible = eligibleQty(matchedSale, idx);
                  return (
                    <label
                      key={idx}
                      className={`flex items-center justify-between p-2.5 rounded-lg border cursor-pointer text-xs transition-colors ${
                        selectedItemIndex === idx
                          ? "border-brand-blue bg-white shadow-2xs"
                          : "border-slate-200 bg-white/70 hover:bg-white"
                      } ${eligible === 0 ? "opacity-50" : ""}`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="returnItem"
                          disabled={eligible === 0}
                          checked={selectedItemIndex === idx}
                          onChange={() => {
                            setSelectedItemIndex(idx);
                            setReturnQty(1);
                          }}
                        />
                        <div>
                          <p className="font-bold text-slate-900">{it.medicineName}</p>
                          <p className="text-[10px] text-slate-500">
                            Original Batch: {it.batchNumber} · Unit Price: Rs.{" "}
                            {it.unitPrice.toFixed(2)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-slate-900">{it.quantity} purchased</span>
                        <span className="block text-[10px] text-emerald-700 font-semibold">
                          Eligible: {eligible}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Return Details */}
            {selectedItemIndex !== null && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Return Quantity
                  </label>
                  <Input
                    type="number"
                    min="1"
                    max={eligibleQty(matchedSale, selectedItemIndex)}
                    value={returnQty}
                    onChange={(e) => setReturnQty(Number(e.target.value))}
                    className="mt-1 h-9 rounded-xl font-bold"
                  />
                  <span className="text-[10px] text-slate-500">
                    Max eligible: {eligibleQty(matchedSale, selectedItemIndex)} units
                  </span>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Reason for Return
                  </label>
                  <select
                    value={returnReason}
                    onChange={(e) =>
                      setReturnReason(e.target.value as CustomerReturn["items"][0]["reason"])
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold"
                  >
                    <option value="Customer Changed Mind">Customer Changed Mind</option>
                    <option value="Wrong Medicine">Wrong Medicine Dispensed</option>
                    <option value="Damaged Packaging">Damaged Packaging</option>
                    <option value="Product Quality Issue">Product Quality Issue</option>
                    <option value="Other">Other Verified Reason</option>
                  </select>
                </div>
              </div>
            )}

            {selectedItemIndex !== null && (
              <div className="flex items-center justify-between border-t border-sky-100 pt-3">
                <div className="text-xs">
                  Refund Amount:{" "}
                  <strong className="text-emerald-700 font-extrabold text-sm">
                    Rs.{" "}
                    {(returnQty * (matchedSale.items[selectedItemIndex]?.unitPrice ?? 0)).toFixed(
                      2,
                    )}
                  </strong>
                </div>
                <Button
                  onClick={handleConfirmReturn}
                  disabled={submitting || busy || eligibleQty(matchedSale, selectedItemIndex) === 0}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                >
                  {submitting
                    ? "Recording…"
                    : apiMode
                      ? "Record Return for Inspection"
                      : "Confirm Return & Issue Refund"}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Historical Customer Returns Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-3.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Processed Returns Log
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/60 text-[10px] font-bold uppercase text-slate-500">
                <th className="py-3 pl-5">Return #</th>
                <th className="py-3">Original Invoice</th>
                <th className="py-3">Customer</th>
                <th className="py-3">Medicine & Lot</th>
                <th className="py-3 text-center">Returned Qty</th>
                <th className="py-3">Reason</th>
                <th className="py-3 text-right">Refund Total</th>
                <th className="py-3 text-center">Status</th>
                <th className="py-3 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {customerReturns.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    No customer returns have been recorded yet.
                  </td>
                </tr>
              )}
              {customerReturns.map((ret) => {
                const rawStatus = rawStatusOf(ret);
                const statusLabel = RETURN_STATUS_LABELS[rawStatus] ?? "Recorded";
                return (
                  <tr key={ret.id} className="hover:bg-slate-50">
                    <td className="py-3 pl-5 font-mono font-bold text-brand-blue">
                      #{ret.returnNumber}
                    </td>
                    <td className="py-3 font-mono text-slate-600">#{ret.originalInvoice}</td>
                    <td className="py-3 font-semibold text-slate-900">{ret.customerName}</td>
                    <td className="py-3">
                      <span className="font-bold text-slate-900">{ret.items[0]?.medicineName}</span>
                      <span className="block text-[10px] font-mono text-slate-400">
                        Lot: {ret.items[0]?.batchNumber}
                      </span>
                    </td>
                    <td className="py-3 text-center font-bold text-slate-900">
                      {ret.items[0]?.returnQty}
                    </td>
                    <td className="py-3 text-[11px] text-slate-600">{ret.items[0]?.reason}</td>
                    <td className="py-3 text-right font-extrabold text-emerald-700">
                      Rs. {ret.totalRefund.toFixed(2)}
                    </td>
                    <td className="py-3 text-center">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(rawStatus)}`}
                      >
                        {statusLabel}
                      </span>
                    </td>
                    <td className="py-3 pr-5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {onInspectReturn && rawStatus === "PENDING_INSPECTION" && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              onClick={() => onInspectReturn(ret.id, "approve")}
                              className="h-7 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
                            >
                              <CheckCircle2 className="size-3.5 mr-1" /> Approve
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              onClick={() => onInspectReturn(ret.id, "reject")}
                              className="h-7 text-xs font-bold text-rose-700 hover:bg-rose-50"
                            >
                              <XCircle className="size-3.5 mr-1" /> Reject
                            </Button>
                          </>
                        )}
                        {onInspectReturn && rawStatus === "APPROVED" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={() => onInspectReturn(ret.id, "refund")}
                            className="h-7 text-xs font-bold text-brand-blue hover:bg-sky-soft"
                          >
                            <Wallet className="size-3.5 mr-1" /> Refund
                          </Button>
                        )}
                        {(!rawStatus || !onInspectReturn) && (
                          <span className="text-[10px] text-slate-400">{ret.processedBy}</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Return Receipt Dialog */}
      <Dialog open={isReceiptOpen} onOpenChange={setIsReceiptOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              {apiMode ? "Return Recorded" : "Return Voucher Issued"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {apiMode
                ? "Stock is quarantined and awaits pharmacist inspection before it can be resold."
                : "Refund voucher for customer cash payout."}
            </DialogDescription>
          </DialogHeader>
          {lastReturn && (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 font-mono text-xs space-y-2">
              <div className="text-center border-b pb-2">
                <p className="font-bold text-slate-900">MEDIFLOW CENTRAL CLINICAL PHARMACY</p>
                <p className="text-[10px] text-slate-500">
                  {apiMode ? "RETURN RECEIPT" : "CREDIT REFUND MEMO"}
                </p>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>Voucher: {lastReturn.returnNumber}</span>
                <span>Orig Inv: #{lastReturn.originalInvoice}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>Customer: {lastReturn.customerName}</span>
                <span>Date: {lastReturn.returnDate}</span>
              </div>
              <div className="py-2 border-b border-t my-2">
                <div className="flex justify-between font-bold">
                  <span>
                    {lastReturn.items[0]?.medicineName} × {lastReturn.items[0]?.returnQty}
                  </span>
                  <span>Rs. {lastReturn.totalRefund.toFixed(2)}</span>
                </div>
                <p className="text-[10px] text-slate-500">
                  Batch Lot: {lastReturn.items[0]?.batchNumber} · Reason:{" "}
                  {lastReturn.items[0]?.reason}
                </p>
              </div>
              <div className="flex justify-between font-extrabold text-sm">
                <span>{apiMode ? "Refund Pending Inspection:" : "Net Cash Refunded:"}</span>
                <span className="text-emerald-700">Rs. {lastReturn.totalRefund.toFixed(2)}</span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => setIsReceiptOpen(false)}
            >
              Close
            </Button>
            <Button
              className="rounded-xl bg-slate-900 text-white text-xs font-bold"
              onClick={() => {
                toast.success("Printing return voucher.");
                setIsReceiptOpen(false);
              }}
            >
              <Printer className="size-3.5 mr-1" /> Print Voucher
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
