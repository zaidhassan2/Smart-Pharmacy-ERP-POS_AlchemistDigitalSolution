import { useState } from "react";
import {
  Plus,
  ClipboardList,
  Truck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRight,
  Eye,
  Calendar,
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
import { toast } from "sonner";
import type { PurchaseOrder, Supplier, PurchaseOrderStatus } from "@/types/pharmacy";

interface PurchaseOrdersViewProps {
  purchaseOrders: PurchaseOrder[];
  suppliers: Supplier[];
  onAddPo: (po: PurchaseOrder) => void;
  userRole: "admin" | "cashier";
}

export function PurchaseOrdersView({
  purchaseOrders,
  suppliers,
  onAddPo,
  userRole,
}: PurchaseOrdersViewProps) {
  const [selectedPo, setSelectedPo] = useState<PurchaseOrder | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || "");
  const [expectedDate, setExpectedDate] = useState("2026-11-28");
  const [notes, setNotes] = useState("");

  const handleCreatePo = (e: React.FormEvent) => {
    e.preventDefault();
    const sup = suppliers.find((s) => s.id === supplierId) || suppliers[0];
    const newPo: PurchaseOrder = {
      id: `po-${Date.now()}`,
      poNumber: `PO-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      supplierId: sup.id,
      supplierName: sup.name,
      orderDate: "Today",
      expectedDelivery: expectedDate,
      totalAmount: 48500,
      status: "Ordered",
      items: [
        {
          medicineId: "med-1",
          medicineName: "Panadol Extra 500mg",
          category: "Tablets",
          orderedQty: 500,
          receivedQty: 0,
          unitPrice: 24.5,
          totalPrice: 12250,
        },
        {
          medicineId: "med-2",
          medicineName: "Augmentin 625mg",
          category: "Tablets",
          orderedQty: 150,
          receivedQty: 0,
          unitPrice: 180.0,
          totalPrice: 27000,
        },
      ],
      notes: notes || "Restock order created from procurement dashboard.",
    };
    onAddPo(newPo);
    toast.success(`Purchase order ${newPo.poNumber} generated and dispatched to ${sup.name}.`);
    setIsAddOpen(false);
  };

  const statusBadge = (status: PurchaseOrderStatus) => {
    switch (status) {
      case "Ordered":
        return (
          <Badge
            variant="outline"
            className="border-brand-blue/30 bg-sky-soft text-deep-blue font-bold"
          >
            Ordered
          </Badge>
        );
      case "Partially Received":
        return (
          <Badge
            variant="outline"
            className="border-amber-300 bg-amber-50 text-amber-800 font-bold"
          >
            Partially Received
          </Badge>
        );
      case "Completed":
        return (
          <Badge
            variant="outline"
            className="border-emerald-300 bg-emerald-50 text-emerald-800 font-bold"
          >
            Completed
          </Badge>
        );
      case "Draft":
        return (
          <Badge
            variant="outline"
            className="border-slate-300 bg-slate-100 text-slate-700 font-bold"
          >
            Draft
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Purchase Orders & Procurement
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Create supplier orders, monitor pending quantities, and inspect goods receipt status.
          </p>
        </div>
        {userRole === "admin" && (
          <Button
            onClick={() => setIsAddOpen(true)}
            className="gap-2 rounded-xl bg-brand-blue text-xs font-bold text-white hover:bg-deep-blue shadow-sm"
          >
            <Plus className="size-4" />
            <span>Create Purchase Order</span>
          </Button>
        )}
      </div>

      {/* PO Overview Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <p className="text-xs font-bold text-slate-500 uppercase">Active Orders</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{purchaseOrders.length} POs</p>
          <span className="text-[11px] font-semibold text-brand-blue">
            Total Value: Rs.{" "}
            {purchaseOrders.reduce((acc, p) => acc + p.totalAmount, 0).toLocaleString()}
          </span>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <p className="text-xs font-bold text-slate-500 uppercase">Pending Deliveries</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-600">02 Expected</p>
          <span className="text-[11px] text-slate-500">Next delivery: Today, 3:00 PM</span>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <p className="text-xs font-bold text-slate-500 uppercase">Fulfillment Rate</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-600">94.8%</p>
          <span className="text-[11px] text-slate-500">Average lead time: 2.4 days</span>
        </div>
      </div>

      {/* PO Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 pl-5">PO Number</th>
                <th className="py-3.5">Distributor / Supplier</th>
                <th className="py-3.5">Order Date</th>
                <th className="py-3.5">Expected Delivery</th>
                <th className="py-3.5 text-center">Items Count</th>
                <th className="py-3.5 text-right">Total Amount (PKR)</th>
                <th className="py-3.5 text-center">Procurement Status</th>
                <th className="py-3.5 pr-5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {purchaseOrders.map((po) => (
                <tr key={po.id} className="transition-colors hover:bg-sky-soft/30">
                  <td className="py-3 pl-5 font-mono font-bold text-brand-blue">#{po.poNumber}</td>
                  <td className="py-3 font-semibold text-slate-900">{po.supplierName}</td>
                  <td className="py-3 text-slate-500">{po.orderDate}</td>
                  <td className="py-3 text-slate-900 font-medium">{po.expectedDelivery}</td>
                  <td className="py-3 text-center font-bold text-slate-700">
                    {po.items.length} SKUs
                  </td>
                  <td className="py-3 text-right font-extrabold text-slate-900">
                    Rs. {po.totalAmount.toLocaleString()}
                  </td>
                  <td className="py-3 text-center">{statusBadge(po.status)}</td>
                  <td className="py-3 pr-5 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedPo(po)}
                      className="h-7 text-xs font-bold text-brand-blue hover:bg-sky-soft"
                    >
                      <Eye className="size-3.5 mr-1" /> View Order
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* PO Detail Dialog */}
      <Dialog open={selectedPo !== null} onOpenChange={(open) => !open && setSelectedPo(null)}>
        <DialogContent className="max-w-xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between text-base font-bold text-slate-900">
              <span>Purchase Order #{selectedPo?.poNumber}</span>
              {selectedPo && statusBadge(selectedPo.status)}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Supplier: {selectedPo?.supplierName} · Ordered on {selectedPo?.orderDate} · Expected:{" "}
              {selectedPo?.expectedDelivery}
            </DialogDescription>
          </DialogHeader>

          {selectedPo && (
            <div className="space-y-4 py-2 text-xs">
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-[10px] font-bold uppercase text-slate-600 border-b">
                      <th className="p-2">Ordered Item</th>
                      <th className="p-2 text-center">Ordered</th>
                      <th className="p-2 text-center">Received</th>
                      <th className="p-2 text-right">Unit Price</th>
                      <th className="p-2 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedPo.items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="p-2 font-bold text-slate-900">{it.medicineName}</td>
                        <td className="p-2 text-center">{it.orderedQty}</td>
                        <td className="p-2 text-center font-bold text-emerald-700">
                          {it.receivedQty}
                        </td>
                        <td className="p-2 text-right">Rs. {it.unitPrice.toFixed(2)}</td>
                        <td className="p-2 text-right font-bold text-slate-900">
                          Rs. {it.totalPrice.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {selectedPo.notes && (
                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  <span className="font-bold text-slate-800">Procurement Notes: </span>
                  {selectedPo.notes}
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setSelectedPo(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create PO Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Generate New Purchase Order
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Initiate a formal replenishment order to a registered distributor.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreatePo} className="space-y-3 pt-2 text-xs">
            <div>
              <label className="block font-semibold text-slate-700">Select Distributor</label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Expected Delivery Date</label>
              <Input
                type="date"
                required
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
                className="mt-1 h-9 rounded-xl font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Order Instructions</label>
              <Input
                placeholder="e.g. Include batch quality certificate on delivery."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 h-9 rounded-xl"
              />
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
                className="rounded-xl bg-brand-blue text-white hover:bg-deep-blue font-bold"
              >
                Issue Purchase Order
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
