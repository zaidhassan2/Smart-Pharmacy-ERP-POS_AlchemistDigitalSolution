import { useState } from "react";
import { Search, Receipt, Printer, RotateCcw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import type { SaleTransaction } from "@/types/pharmacy";
import type { ApiSale } from "@/lib/api-endpoints";

interface SalesHistoryViewProps {
  sales: SaleTransaction[];
  apiMode?: boolean;
  canReverse?: boolean;
  busy?: boolean;
  onReverseSale?: ((id: string, reason: string) => Promise<boolean>) | undefined;
}

export function SalesHistoryView({
  sales,
  apiMode = false,
  canReverse = false,
  busy = false,
  onReverseSale,
}: SalesHistoryViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSale, setSelectedSale] = useState<SaleTransaction | null>(null);
  const [reversing, setReversing] = useState<SaleTransaction | null>(null);
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);

  const filtered = sales.filter(
    (s) =>
      s.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.cashierName.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const selectedApi = selectedSale as ApiSale | undefined;
  const canReverseSelected =
    apiMode &&
    canReverse &&
    Boolean(onReverseSale) &&
    selectedApi?.rawStatus === "COMPLETED" &&
    (selectedApi.items ?? []).every((item) => !(item as { returnedQty?: number }).returnedQty);

  const handleReverse = async () => {
    if (!reversing || !onReverseSale) return;
    if (reason.trim().length < 3) {
      toast.error("A reversal reason of at least 3 characters is required.");
      return;
    }
    setConfirming(true);
    try {
      const ok = await onReverseSale(reversing.id, reason.trim());
      if (ok) {
        setReversing(null);
        setReason("");
        setSelectedSale(null);
      }
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Sales History & Invoicing Ledger
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Chronological register of all completed retail counter transactions, payment methods,
            and invoices.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
        <div className="relative flex-1 min-w-[260px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            placeholder="Search invoice number, customer name, or cashier..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-9.5 rounded-xl border-slate-200 bg-slate-50 pl-9 text-xs"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 pl-5">Invoice Number</th>
                <th className="py-3.5">Customer Name</th>
                <th className="py-3.5">Cashier</th>
                <th className="py-3.5">Date & Time</th>
                <th className="py-3.5 text-center">Items Count</th>
                <th className="py-3.5 text-right">Subtotal</th>
                <th className="py-3.5 text-right">Discount</th>
                <th className="py-3.5 text-right">Net Total (PKR)</th>
                <th className="py-3.5 text-center">Payment Mode</th>
                <th className="py-3.5 pr-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filtered.map((sale) => (
                <tr key={sale.id} className="transition-colors hover:bg-sky-soft/30">
                  <td className="py-3 pl-5 font-mono font-bold text-brand-blue">
                    #{sale.invoiceNumber}
                  </td>
                  <td className="py-3 font-semibold text-slate-900">{sale.customerName}</td>
                  <td className="py-3 text-slate-600">{sale.cashierName}</td>
                  <td className="py-3 text-slate-500">{sale.timestamp}</td>
                  <td className="py-3 text-center font-bold text-slate-700">{sale.items.length}</td>
                  <td className="py-3 text-right">Rs. {sale.subtotal.toFixed(2)}</td>
                  <td className="py-3 text-right text-emerald-700 font-medium">
                    {sale.discount > 0 ? `-Rs. ${sale.discount.toFixed(2)}` : "—"}
                  </td>
                  <td className="py-3 text-right font-extrabold text-slate-900">
                    Rs. {sale.netTotal.toFixed(2)}
                  </td>
                  <td className="py-3 text-center">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                      {sale.paymentMethod}
                    </span>
                  </td>
                  <td className="py-3 pr-5 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedSale(sale)}
                      className="h-7 text-xs font-bold text-brand-blue hover:bg-sky-soft"
                    >
                      <Receipt className="size-3.5 mr-1" /> View Ticket
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invoice Ticket Dialog */}
      <Dialog open={selectedSale !== null} onOpenChange={(open) => !open && setSelectedSale(null)}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Invoice {selectedSale?.invoiceNumber}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Customer: {selectedSale?.customerName} · Cashier: {selectedSale?.cashierName}
            </DialogDescription>
          </DialogHeader>

          {selectedSale && (
            <div className="space-y-3 py-2 text-xs">
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-[10px] font-bold uppercase text-slate-600 border-b">
                      <th className="p-2">Dispensed Medicine</th>
                      <th className="p-2">Lot</th>
                      <th className="p-2 text-center">Qty</th>
                      <th className="p-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedSale.items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="p-2 font-bold text-slate-900">{it.medicineName}</td>
                        <td className="p-2 font-mono text-[10px] text-brand-blue">
                          {it.batchNumber}
                        </td>
                        <td className="p-2 text-center font-bold">{it.quantity}</td>
                        <td className="p-2 text-right font-extrabold text-slate-900">
                          Rs. {it.subtotal.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-between items-center font-bold text-sm border-t pt-2">
                <span>Net Total Paid ({selectedSale.paymentMethod})</span>
                <span className="text-emerald-700">Rs. {selectedSale.netTotal.toFixed(2)}</span>
              </div>

              {selectedApi && selectedApi.rawStatus !== "COMPLETED" && (
                <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-500">
                  This sale is {selectedSale.status.toLowerCase()} and can no longer be reversed.
                </p>
              )}
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              className="rounded-xl text-xs font-bold"
              onClick={() => setSelectedSale(null)}
            >
              Close
            </Button>
            {canReverseSelected && (
              <Button
                className="rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-500"
                disabled={busy}
                onClick={() => {
                  setReason("");
                  setReversing(selectedSale);
                }}
              >
                <RotateCcw className="size-3.5 mr-1" /> Reverse Sale
              </Button>
            )}
            <Button
              className="rounded-xl bg-slate-900 text-white text-xs font-bold"
              onClick={() => {
                toast.success("Printing invoice.");
                setSelectedSale(null);
              }}
            >
              <Printer className="size-3.5 mr-1" /> Re-Print
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reversal Dialog */}
      <Dialog
        open={reversing !== null}
        onOpenChange={(open) => {
          if (!open && !confirming) {
            setReversing(null);
            setReason("");
          }
        }}
      >
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-rose-700">
              <AlertTriangle className="size-4" />
              Reverse Invoice {reversing?.invoiceNumber}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              This permanently reverses the sale: the full amount is refunded, stock is returned to
              the original batches via reversal movements, and the invoice can never be reversed
              twice. The action is recorded in the audit trail.
            </DialogDescription>
          </DialogHeader>

          {reversing && (
            <div className="space-y-3 py-1 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="flex justify-between font-bold text-slate-900">
                  <span>Refund amount</span>
                  <span>Rs. {reversing.netTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Customer</span>
                  <span>{reversing.customerName}</span>
                </div>
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">
                  Reversal Reason (required)
                </label>
                <Textarea
                  required
                  minLength={3}
                  placeholder="e.g. Billing error — wrong items charged"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="min-h-[80px] rounded-xl text-xs"
                />
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              className="rounded-xl"
              disabled={confirming}
              onClick={() => {
                setReversing(null);
                setReason("");
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={confirming || busy || reason.trim().length < 3}
              onClick={() => void handleReverse()}
              className="rounded-xl bg-rose-600 text-white hover:bg-rose-500"
            >
              {confirming ? "Reversing…" : "Confirm Reversal"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
