import { useState, useMemo } from "react";
import {
  Search,
  Filter,
  Clock,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  Eye,
  ShieldAlert,
  ArrowUpDown,
} from "lucide-react";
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
import type { Medicine, Batch, BatchStatus } from "@/types/pharmacy";

interface BatchManagementViewProps {
  medicines: Medicine[];
  onOpenManualEntry?: () => void;
}

export function BatchManagementView({ medicines }: BatchManagementViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null);

  // Flatten all batches from medicines
  const allBatches = useMemo(() => {
    const list: Batch[] = [];
    medicines.forEach((med) => {
      med.batches.forEach((b) => list.push(b));
    });
    return list;
  }, [medicines]);

  const filteredBatches = useMemo(() => {
    return allBatches.filter((b) => {
      const matchSearch =
        b.medicineName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        b.batchNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        b.supplier.toLowerCase().includes(searchTerm.toLowerCase());
      const matchStatus = statusFilter === "All" || b.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [allBatches, searchTerm, statusFilter]);

  const statusBadge = (status: BatchStatus) => {
    switch (status) {
      case "Active":
        return (
          <Badge
            variant="outline"
            className="border-emerald-200 bg-emerald-50 text-emerald-700 font-bold"
          >
            Active
          </Badge>
        );
      case "Expiring Soon":
        return (
          <Badge
            variant="outline"
            className="border-amber-200 bg-amber-50 text-amber-700 font-bold"
          >
            Expiring Soon
          </Badge>
        );
      case "Expired":
        return (
          <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700 font-bold">
            Expired (Quarantine)
          </Badge>
        );
      case "Quarantined":
        return (
          <Badge variant="outline" className="border-rose-300 bg-rose-100 text-rose-800 font-bold">
            Quarantined
          </Badge>
        );
      default:
        return (
          <Badge
            variant="outline"
            className="border-slate-200 bg-slate-50 text-slate-600 font-bold"
          >
            {status}
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Batch-Wise Inventory Management
          </h1>

        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
        <div className="relative flex-1 min-w-[260px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            placeholder="Search by medicine, lot/batch number, or supplier..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-9.5 rounded-xl border-slate-200 bg-slate-50 pl-9 text-xs"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
        >
          <option value="All">All Batch States</option>
          <option value="Active">Active Batches</option>
          <option value="Expiring Soon">Expiring Soon (&lt; 30d)</option>
          <option value="Expired">Expired</option>
          <option value="Quarantined">Quarantined</option>
        </select>
      </div>

      {/* Batch Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 pl-5">Batch Code</th>
                <th className="py-3.5">Medicine Name</th>
                <th className="py-3.5">Category</th>
                <th className="py-3.5">Distributor / Supplier</th>
                <th className="py-3.5">Mfg Date</th>
                <th className="py-3.5">Expiry Date</th>
                <th className="py-3.5 text-right">Inward Qty</th>
                <th className="py-3.5 text-right">Available Qty</th>
                <th className="py-3.5 text-right">Trade Price</th>
                <th className="py-3.5 text-right">MRP</th>
                <th className="py-3.5 text-center">Batch Status</th>
                <th className="py-3.5 pr-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredBatches.map((batch) => (
                <tr key={batch.batchNumber} className="transition-colors hover:bg-sky-soft/30">
                  <td className="py-3 pl-5 font-mono font-bold text-slate-900">
                    {batch.batchNumber}
                  </td>
                  <td className="py-3 font-semibold text-slate-900">{batch.medicineName}</td>
                  <td className="py-3">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                      {batch.category}
                    </span>
                  </td>
                  <td className="py-3 text-slate-600 truncate max-w-xs">{batch.supplier}</td>
                  <td className="py-3 text-slate-500">{batch.mfgDate}</td>
                  <td className="py-3 font-medium text-slate-900">{batch.expiryDate}</td>
                  <td className="py-3 text-right font-medium text-slate-500">
                    {batch.receivedQty}
                  </td>
                  <td className="py-3 text-right font-bold text-slate-900">
                    {batch.availableQty} units
                  </td>
                  <td className="py-3 text-right font-medium">
                    Rs. {batch.purchasePrice.toFixed(2)}
                  </td>
                  <td className="py-3 text-right font-bold text-slate-900">
                    Rs. {batch.mrp.toFixed(2)}
                  </td>
                  <td className="py-3 text-center">{statusBadge(batch.status)}</td>
                  <td className="py-3 pr-5 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs font-bold text-brand-blue hover:bg-sky-soft"
                      onClick={() => setSelectedBatch(batch)}
                    >
                      Audit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Batch Audit Dialog */}
      <Dialog
        open={selectedBatch !== null}
        onOpenChange={(open) => !open && setSelectedBatch(null)}
      >
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between text-base font-bold text-slate-900">
              <span>Batch #{selectedBatch?.batchNumber}</span>
              {selectedBatch && statusBadge(selectedBatch.status)}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {selectedBatch?.medicineName} · {selectedBatch?.category}
            </DialogDescription>
          </DialogHeader>

          {selectedBatch && (
            <div className="space-y-3 py-2 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">
                    Available Quantity
                  </span>
                  <p className="text-sm font-bold text-slate-900">
                    {selectedBatch.availableQty} of {selectedBatch.receivedQty} units
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">
                    Storage Rack
                  </span>
                  <p className="text-sm font-bold text-brand-blue">
                    {selectedBatch.location || "General Shelf"}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">
                    Days to Expiry
                  </span>
                  <p
                    className={`text-sm font-bold ${selectedBatch.daysToExpiry < 30 ? "text-rose-600" : "text-emerald-600"}`}
                  >
                    {selectedBatch.daysToExpiry > 0
                      ? `${selectedBatch.daysToExpiry} days`
                      : "EXPIRED"}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Supplier</span>
                  <p className="text-xs font-semibold text-slate-800 truncate">
                    {selectedBatch.supplier}
                  </p>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setSelectedBatch(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
