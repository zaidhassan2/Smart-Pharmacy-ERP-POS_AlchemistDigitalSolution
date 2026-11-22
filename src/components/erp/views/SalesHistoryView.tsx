import { useState } from "react";
import { Search, Receipt, ArrowRight, Printer, Eye, Filter } from "lucide-react";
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
import type { SaleTransaction } from "@/types/pharmacy";

interface SalesHistoryViewProps {
  sales: SaleTransaction[];
}

export function SalesHistoryView({ sales }: SalesHistoryViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSale, setSelectedSale] = useState<SaleTransaction | null>(null);

  const filtered = sales.filter(
    (s) =>
      s.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.cashierName.toLowerCase().includes(searchTerm.toLowerCase()),
  );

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
    </div>
  );
}
