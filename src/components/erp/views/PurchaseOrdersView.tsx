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
import type { Medicine, PurchaseOrder, Supplier, PurchaseOrderStatus } from "@/types/pharmacy";
import type { ApiPurchaseOrder } from "@/lib/api-endpoints";

interface PurchaseOrderLineInput {
  medicineId: string;
  orderedQty: number;
  unitPrice: number;
}

interface PurchaseOrdersViewProps {
  purchaseOrders: PurchaseOrder[];
  suppliers: Supplier[];
  medicines?: Medicine[];
  onAddPo: (po: PurchaseOrder) => void;
  onCreatePo?:
    | ((payload: {
        supplierId: string;
        expectedDeliveryDate?: string | undefined;
        notes?: string | undefined;
        submit: boolean;
        items: PurchaseOrderLineInput[];
      }) => Promise<PurchaseOrder | null>)
    | undefined;
  onReceivePo?: ((id: string, payload: Record<string, unknown>) => Promise<boolean>) | undefined;
  onCompletePo?: ((id: string) => Promise<boolean>) | undefined;
  onUpdatePo?:
    | ((payload: {
        id: string;
        supplierId?: string | undefined;
        expectedDeliveryDate?: string | undefined;
        notes?: string | undefined;
        items?: PurchaseOrderLineInput[] | undefined;
      }) => Promise<boolean>)
    | undefined;
  onCancelPo?: ((id: string) => Promise<boolean>) | undefined;
  userRole: "admin" | "cashier";
}

export function PurchaseOrdersView({
  purchaseOrders,
  suppliers,
  medicines = [],
  onAddPo,
  onCreatePo,
  onReceivePo,
  onCompletePo,
  onUpdatePo,
  onCancelPo,
  userRole,
}: PurchaseOrdersViewProps) {
  const [selectedPo, setSelectedPo] = useState<PurchaseOrder | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || "");
  const [expectedDate, setExpectedDate] = useState("2026-11-28");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [lines, setLines] = useState<PurchaseOrderLineInput[]>(() =>
    medicines[0]
      ? [
          {
            medicineId: medicines[0].id,
            orderedQty: 100,
            unitPrice: medicines[0].purchasePrice,
          },
        ]
      : [],
  );

  const [receiptPo, setReceiptPo] = useState<PurchaseOrder | null>(null);
  const [editingPo, setEditingPo] = useState<PurchaseOrder | null>(null);
  const [cancellingPo, setCancellingPo] = useState<PurchaseOrder | null>(null);
  const [editSupplierId, setEditSupplierId] = useState("");
  const [editExpectedDate, setEditExpectedDate] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editLines, setEditLines] = useState<PurchaseOrderLineInput[]>([]);
  const [receiptLines, setReceiptLines] = useState<
    Array<{
      purchaseOrderItemId: string;
      quantity: number;
      batchNumber: string;
      expiryDate: string;
      purchasePrice: number;
      mrp: number;
    }>
  >([]);

  const updateLine = (index: number, patch: Partial<PurchaseOrderLineInput>) => {
    setLines((current) =>
      current.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)),
    );
  };

  const submitPo = async (submit: boolean) => {
    const sup = suppliers.find((s) => s.id === supplierId) || suppliers[0];
    if (!sup) {
      toast.error("Register a supplier before creating a purchase order.");
      return;
    }
    const validLines = lines.filter((line) => line.medicineId && line.orderedQty > 0);
    if (validLines.length === 0) {
      toast.error("Add at least one medicine line.");
      return;
    }

    if (onCreatePo) {
      setSubmitting(true);
      try {
        const created = await onCreatePo({
          supplierId: sup.id,
          expectedDeliveryDate: expectedDate || undefined,
          notes: notes || undefined,
          submit,
          items: validLines,
        });
        if (created) {
          toast.success(
            submit
              ? `Purchase order ${created.poNumber} generated for ${sup.name}.`
              : `Draft purchase order ${created.poNumber} saved.`,
          );
          setIsAddOpen(false);
          setNotes("");
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const totalAmount = validLines.reduce((sum, line) => sum + line.orderedQty * line.unitPrice, 0);
    const newPo: PurchaseOrder = {
      id: `po-${Date.now()}`,
      poNumber: `PO-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      supplierId: sup.id,
      supplierName: sup.name,
      orderDate: "Today",
      expectedDelivery: expectedDate,
      totalAmount,
      status: "Ordered",
      items: validLines.map((line) => {
        const medicine = medicines.find((entry) => entry.id === line.medicineId);
        return {
          medicineId: line.medicineId,
          medicineName: medicine?.name ?? "Medicine",
          category: medicine?.category ?? "Tablets",
          orderedQty: line.orderedQty,
          receivedQty: 0,
          unitPrice: line.unitPrice,
          totalPrice: line.orderedQty * line.unitPrice,
        };
      }),
      notes: notes || "Restock order created from procurement dashboard.",
    };
    onAddPo(newPo);
    toast.success(`Purchase order ${newPo.poNumber} generated and dispatched to ${sup.name}.`);
    setIsAddOpen(false);
  };

  const handleCreatePo = (e: React.FormEvent) => {
    e.preventDefault();
    void submitPo(true);
  };

  const openReceipt = (po: PurchaseOrder) => {
    const pending = (
      po.items as Array<PurchaseOrder["items"][number] & { id?: string; outstandingQty?: number }>
    ).filter((item) => (item.outstandingQty ?? item.orderedQty - item.receivedQty) > 0);
    setReceiptLines(
      pending.map((item) => ({
        purchaseOrderItemId: item.id ?? "",
        quantity: item.outstandingQty ?? item.orderedQty - item.receivedQty,
        batchNumber: `RCV-${item.medicineId.slice(0, 6)}`,
        expiryDate: "2029-12-31",
        purchasePrice: item.unitPrice,
        mrp: Math.round(item.unitPrice * 1.4 * 100) / 100,
      })),
    );
    setReceiptPo(po);
  };

  const handleReceive = async () => {
    if (!receiptPo || !onReceivePo) return;
    const items = receiptLines.filter((line) => line.quantity > 0);
    if (items.length === 0) {
      toast.error("Enter at least one received quantity.");
      return;
    }
    setSubmitting(true);
    try {
      const ok = await onReceivePo(receiptPo.id, { items });
      if (ok) {
        setReceiptPo(null);
        setSelectedPo(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const rawStatus = (po: PurchaseOrder) => (po as ApiPurchaseOrder).rawStatus ?? po.status;
  const receiptCount = (po: PurchaseOrder) =>
    (po as ApiPurchaseOrder).receipts?.length ??
    (po.items.some((item) => item.receivedQty > 0) ? 1 : 0);
  const canCancel = (po: PurchaseOrder) =>
    ["DRAFT", "ORDERED"].includes(rawStatus(po)) && receiptCount(po) === 0;
  const canEdit = (po: PurchaseOrder) => rawStatus(po) === "DRAFT" && Boolean(onUpdatePo);

  const openEdit = (po: PurchaseOrder) => {
    setEditingPo(po);
    setEditSupplierId(po.supplierId);
    setEditExpectedDate(
      (po as ApiPurchaseOrder).expectedDeliveryIso ??
        (po.expectedDelivery ? po.expectedDelivery : ""),
    );
    setEditNotes(po.notes ?? "");
    setEditLines(
      po.items.map((item) => ({
        medicineId: item.medicineId,
        orderedQty: item.orderedQty,
        unitPrice: item.unitPrice,
      })),
    );
  };

  const updateEditLine = (index: number, patch: Partial<PurchaseOrderLineInput>) => {
    setEditLines((current) =>
      current.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)),
    );
  };

  const handleUpdatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPo || !onUpdatePo) return;
    const validLines = editLines.filter((line) => line.medicineId && line.orderedQty > 0);
    if (validLines.length === 0) {
      toast.error("Add at least one medicine line.");
      return;
    }
    setSubmitting(true);
    try {
      const ok = await onUpdatePo({
        id: editingPo.id,
        supplierId: editSupplierId,
        expectedDeliveryDate: editExpectedDate || undefined,
        notes: editNotes || "",
        items: validLines,
      });
      if (ok) {
        setEditingPo(null);
        setSelectedPo(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelPo = async () => {
    if (!cancellingPo || !onCancelPo) return;
    setSubmitting(true);
    try {
      const ok = await onCancelPo(cancellingPo.id);
      if (ok) {
        setCancellingPo(null);
        setSelectedPo(null);
      }
    } finally {
      setSubmitting(false);
    }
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

              {/* Status timeline */}
              {(() => {
                const apiPo = selectedPo as ApiPurchaseOrder;
                const steps: Array<{
                  label: string;
                  at: string | null | undefined;
                  done: boolean;
                }> = [
                  { label: "Created", at: apiPo.orderDateIso ?? selectedPo.orderDate, done: true },
                  {
                    label: "Submitted",
                    at: apiPo.submittedAt ? new Date(apiPo.submittedAt).toLocaleString() : null,
                    done:
                      Boolean(apiPo.submittedAt) ||
                      ["ORDERED", "PARTIALLY_RECEIVED", "RECEIVED", "COMPLETED"].includes(
                        rawStatus(selectedPo),
                      ),
                  },
                  {
                    label: `Goods received (${(apiPo.receipts ?? []).length} receipt${(apiPo.receipts ?? []).length === 1 ? "" : "s"})`,
                    at:
                      (apiPo.receipts ?? []).length > 0
                        ? new Date(
                            (apiPo.receipts ?? [])[(apiPo.receipts ?? []).length - 1]!.receivedAt,
                          ).toLocaleString()
                        : null,
                    done: (apiPo.receipts ?? []).length > 0,
                  },
                  {
                    label: "Completed",
                    at: apiPo.completedAt ? new Date(apiPo.completedAt).toLocaleString() : null,
                    done: rawStatus(selectedPo) === "COMPLETED",
                  },
                  {
                    label: "Cancelled",
                    at: null,
                    done: rawStatus(selectedPo) === "CANCELLED",
                  },
                ];
                return (
                  <div>
                    <p className="mb-2 font-bold text-slate-800">Order Timeline</p>
                    <ol className="space-y-1.5">
                      {steps
                        .filter((step) => step.done || step.label !== "Cancelled")
                        .map((step) => (
                          <li key={step.label} className="flex items-center gap-2">
                            <span
                              className={`size-2 rounded-full ${step.done ? "bg-emerald-500" : "bg-slate-300"}`}
                            />
                            <span
                              className={`font-semibold ${step.done ? "text-slate-800" : "text-slate-400"}`}
                            >
                              {step.label}
                            </span>
                            {step.at && (
                              <span className="text-[10px] text-slate-400">{step.at}</span>
                            )}
                          </li>
                        ))}
                    </ol>
                  </div>
                );
              })()}
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setSelectedPo(null)}>
              Close
            </Button>
            {selectedPo && canEdit(selectedPo) && userRole === "admin" && (
              <Button
                variant="outline"
                className="rounded-xl text-xs font-bold"
                onClick={() => openEdit(selectedPo)}
              >
                Edit Draft
              </Button>
            )}
            {selectedPo && canCancel(selectedPo) && onCancelPo && userRole === "admin" && (
              <Button
                variant="outline"
                className="rounded-xl border-rose-200 text-xs font-bold text-rose-600 hover:bg-rose-50"
                onClick={() => setCancellingPo(selectedPo)}
              >
                Cancel Order
              </Button>
            )}
            {selectedPo &&
              onCompletePo &&
              ["Partially Received", "Received"].includes(selectedPo.status) && (
                <Button
                  className="rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500"
                  onClick={async () => {
                    setSubmitting(true);
                    try {
                      const ok = await onCompletePo(selectedPo.id);
                      if (ok) setSelectedPo(null);
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  disabled={submitting}
                >
                  Complete Order
                </Button>
              )}
            {selectedPo &&
              onReceivePo &&
              ["Ordered", "Partially Received"].includes(selectedPo.status) && (
                <Button
                  className="rounded-xl bg-brand-blue text-white text-xs font-bold hover:bg-deep-blue"
                  onClick={() => openReceipt(selectedPo)}
                >
                  Receive Stock
                </Button>
              )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Goods Receipt Dialog */}
      <Dialog open={receiptPo !== null} onOpenChange={(open) => !open && setReceiptPo(null)}>
        <DialogContent className="max-w-2xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Receive Goods · {receiptPo?.poNumber}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Enter the batch, expiry and received quantity for each line. Posting updates stock and
              the PO balance atomically.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[55vh] space-y-3 overflow-y-auto py-2 text-xs">
            {receiptLines.map((line, index) => {
              const item = receiptPo?.items.find(
                (entry) => (entry as { id?: string }).id === line.purchaseOrderItemId,
              );
              return (
                <div
                  key={line.purchaseOrderItemId}
                  className="rounded-xl border border-slate-200 p-3"
                >
                  <p className="font-bold text-slate-900">{item?.medicineName ?? "Order line"}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600">
                        Quantity
                      </label>
                      <Input
                        type="number"
                        min="0"
                        value={line.quantity}
                        onChange={(e) =>
                          setReceiptLines((current) =>
                            current.map((entry, i) =>
                              i === index ? { ...entry, quantity: Number(e.target.value) } : entry,
                            ),
                          )
                        }
                        className="mt-1 h-8 rounded-lg text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600">
                        Batch Number
                      </label>
                      <Input
                        value={line.batchNumber}
                        onChange={(e) =>
                          setReceiptLines((current) =>
                            current.map((entry, i) =>
                              i === index ? { ...entry, batchNumber: e.target.value } : entry,
                            ),
                          )
                        }
                        className="mt-1 h-8 rounded-lg font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600">
                        Expiry Date
                      </label>
                      <Input
                        type="date"
                        value={line.expiryDate}
                        onChange={(e) =>
                          setReceiptLines((current) =>
                            current.map((entry, i) =>
                              i === index ? { ...entry, expiryDate: e.target.value } : entry,
                            ),
                          )
                        }
                        className="mt-1 h-8 rounded-lg text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600">
                        Purchase Price
                      </label>
                      <Input
                        type="number"
                        step="0.01"
                        value={line.purchasePrice}
                        onChange={(e) =>
                          setReceiptLines((current) =>
                            current.map((entry, i) =>
                              i === index
                                ? { ...entry, purchasePrice: Number(e.target.value) }
                                : entry,
                            ),
                          )
                        }
                        className="mt-1 h-8 rounded-lg text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600">MRP</label>
                      <Input
                        type="number"
                        step="0.01"
                        value={line.mrp}
                        onChange={(e) =>
                          setReceiptLines((current) =>
                            current.map((entry, i) =>
                              i === index ? { ...entry, mrp: Number(e.target.value) } : entry,
                            ),
                          )
                        }
                        className="mt-1 h-8 rounded-lg text-xs"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setReceiptPo(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => void handleReceive()}
              disabled={submitting}
              className="rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 disabled:opacity-60"
            >
              {submitting ? "Posting..." : "Post Goods Receipt"}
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
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block font-semibold text-slate-700">Order Lines</label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 rounded-lg text-[10px] font-bold"
                  onClick={() =>
                    setLines((current) => [
                      ...current,
                      {
                        medicineId: medicines[0]?.id ?? "",
                        orderedQty: 100,
                        unitPrice: medicines[0]?.purchasePrice ?? 0,
                      },
                    ])
                  }
                >
                  <Plus className="size-3 mr-1" /> Add line
                </Button>
              </div>
              {lines.map((line, index) => (
                <div key={index} className="grid grid-cols-12 gap-1.5">
                  <select
                    value={line.medicineId}
                    onChange={(e) => {
                      const medicine = medicines.find((entry) => entry.id === e.target.value);
                      updateLine(index, {
                        medicineId: e.target.value,
                        unitPrice: medicine?.purchasePrice ?? line.unitPrice,
                      });
                    }}
                    className="col-span-6 h-8 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium"
                  >
                    {medicines.map((medicine) => (
                      <option key={medicine.id} value={medicine.id}>
                        {medicine.name}
                      </option>
                    ))}
                  </select>
                  <Input
                    type="number"
                    min="1"
                    value={line.orderedQty}
                    onChange={(e) => updateLine(index, { orderedQty: Number(e.target.value) })}
                    className="col-span-2 h-8 rounded-lg text-[11px]"
                    aria-label="Quantity"
                  />
                  <Input
                    type="number"
                    step="0.01"
                    value={line.unitPrice}
                    onChange={(e) => updateLine(index, { unitPrice: Number(e.target.value) })}
                    className="col-span-3 h-8 rounded-lg text-[11px]"
                    aria-label="Unit price"
                  />
                  <button
                    type="button"
                    onClick={() => setLines((current) => current.filter((_, i) => i !== index))}
                    className="col-span-1 text-[10px] font-bold text-rose-600"
                    aria-label="Remove line"
                  >
                    ×
                  </button>
                </div>
              ))}
              <p className="text-[10px] text-slate-500">
                Estimated value: Rs.{" "}
                {lines
                  .reduce((sum, line) => sum + line.orderedQty * line.unitPrice, 0)
                  .toLocaleString()}
              </p>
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
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => void submitPo(false)}
                className="rounded-xl font-bold disabled:opacity-60"
              >
                {submitting ? "Saving..." : "Save Draft"}
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-brand-blue text-white hover:bg-deep-blue font-bold disabled:opacity-60"
              >
                {submitting ? "Creating..." : "Issue Purchase Order"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Draft PO Dialog */}
      <Dialog
        open={editingPo !== null}
        onOpenChange={(open) => {
          if (!open) setEditingPo(null);
        }}
      >
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Edit Draft {editingPo?.poNumber}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Draft orders can be fully edited before submission. Submitted orders are immutable.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdatePo} className="space-y-3 pt-2 text-xs">
            <div>
              <label className="block font-semibold text-slate-700">Select Distributor</label>
              <select
                value={editSupplierId}
                onChange={(e) => setEditSupplierId(e.target.value)}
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
                value={editExpectedDate}
                onChange={(e) => setEditExpectedDate(e.target.value)}
                className="mt-1 h-9 rounded-xl font-bold"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block font-semibold text-slate-700">Order Lines</label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 rounded-lg text-[10px] font-bold"
                  onClick={() =>
                    setEditLines((current) => [
                      ...current,
                      {
                        medicineId: medicines[0]?.id ?? "",
                        orderedQty: 100,
                        unitPrice: medicines[0]?.purchasePrice ?? 0,
                      },
                    ])
                  }
                >
                  <Plus className="size-3 mr-1" /> Add line
                </Button>
              </div>
              {editLines.map((line, index) => (
                <div key={index} className="grid grid-cols-12 gap-1.5">
                  <select
                    value={line.medicineId}
                    onChange={(e) => {
                      const medicine = medicines.find((entry) => entry.id === e.target.value);
                      updateEditLine(index, {
                        medicineId: e.target.value,
                        unitPrice: medicine?.purchasePrice ?? line.unitPrice,
                      });
                    }}
                    className="col-span-6 h-8 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium"
                  >
                    {medicines.map((medicine) => (
                      <option key={medicine.id} value={medicine.id}>
                        {medicine.name}
                      </option>
                    ))}
                  </select>
                  <Input
                    type="number"
                    min="1"
                    value={line.orderedQty}
                    onChange={(e) => updateEditLine(index, { orderedQty: Number(e.target.value) })}
                    className="col-span-2 h-8 rounded-lg text-[11px]"
                    aria-label="Quantity"
                  />
                  <Input
                    type="number"
                    step="0.01"
                    value={line.unitPrice}
                    onChange={(e) => updateEditLine(index, { unitPrice: Number(e.target.value) })}
                    className="col-span-3 h-8 rounded-lg text-[11px]"
                    aria-label="Unit price"
                  />
                  <button
                    type="button"
                    onClick={() => setEditLines((current) => current.filter((_, i) => i !== index))}
                    className="col-span-1 text-[10px] font-bold text-rose-600"
                    aria-label="Remove line"
                  >
                    ×
                  </button>
                </div>
              ))}
              <p className="text-[10px] text-slate-500">
                Estimated value: Rs.{" "}
                {editLines
                  .reduce((sum, line) => sum + line.orderedQty * line.unitPrice, 0)
                  .toLocaleString()}
              </p>
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Order Instructions</label>
              <Input
                placeholder="e.g. Include batch quality certificate on delivery."
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setEditingPo(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-brand-blue text-white hover:bg-deep-blue font-bold disabled:opacity-60"
              >
                {submitting ? "Saving..." : "Save Draft"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Cancel PO confirmation */}
      <Dialog
        open={cancellingPo !== null}
        onOpenChange={(open) => {
          if (!open) setCancellingPo(null);
        }}
      >
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Cancel {cancellingPo?.poNumber}?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              The order will be marked cancelled and preserved in purchase history. Orders with
              received quantities cannot be cancelled.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setCancellingPo(null)}>
              Keep Order
            </Button>
            <Button
              disabled={submitting}
              onClick={() => void handleCancelPo()}
              className="rounded-xl bg-rose-600 text-white hover:bg-rose-500"
            >
              {submitting ? "Cancelling..." : "Cancel Order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
