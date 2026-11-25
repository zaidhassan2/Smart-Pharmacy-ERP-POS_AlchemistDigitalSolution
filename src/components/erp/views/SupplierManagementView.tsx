import { useEffect, useState } from "react";
import {
  Plus,
  Truck,
  Phone,
  Mail,
  MapPin,
  Building,
  Eye,
  Edit,
  Ban,
  History,
  Package,
  FileText,
  RotateCcw,
  Loader2,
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
import type { Supplier } from "@/types/pharmacy";
import {
  errorMessage,
  supplierApi,
  type ApiSupplier,
  type ApiSupplierHistory,
} from "@/lib/api-endpoints";

interface SupplierFormState {
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  ntn: string;
  notes: string;
}

const EMPTY_FORM: SupplierFormState = {
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
  city: "",
  ntn: "",
  notes: "",
};

function formFromSupplier(supplier: Supplier): SupplierFormState {
  const api = supplier as ApiSupplier;
  return {
    name: supplier.name,
    contactPerson: supplier.contactPerson || api.contactPerson || "",
    phone: supplier.phone || "",
    email: supplier.email || "",
    address: supplier.address || "",
    city: supplier.city || "",
    ntn: api.ntn || "",
    notes: api.notes || "",
  };
}

function formPayload(form: SupplierFormState): Record<string, unknown> {
  return {
    name: form.name.trim(),
    contactPerson: form.contactPerson || undefined,
    phone: form.phone || undefined,
    email: form.email || undefined,
    address: form.address || undefined,
    city: form.city || undefined,
    ntn: form.ntn || undefined,
    notes: form.notes || undefined,
  };
}

interface SupplierManagementViewProps {
  suppliers: Supplier[];
  onAddSupplier: (sup: Supplier) => void;
  apiMode?: boolean;
  canManage?: boolean;
  onUpdateSupplier?:
    ((id: string, payload: Record<string, unknown>) => Promise<boolean>) | undefined;
  onDeactivateSupplier?: ((id: string) => Promise<boolean>) | undefined;
}

export function SupplierManagementView({
  suppliers,
  onAddSupplier,
  apiMode = false,
  canManage = true,
  onUpdateSupplier,
  onDeactivateSupplier,
}: SupplierManagementViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [viewing, setViewing] = useState<Supplier | null>(null);
  const [deactivating, setDeactivating] = useState<Supplier | null>(null);
  const [form, setForm] = useState<SupplierFormState>(EMPTY_FORM);
  const [busy, setBusy] = useState(false);

  const [history, setHistory] = useState<ApiSupplierHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const canEdit = apiMode ? Boolean(onUpdateSupplier) && canManage : canManage;

  const filtered = suppliers.filter(
    (s) =>
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.contactPerson.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.city.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setEditing(null);
    setIsAddOpen(true);
  };

  const openEdit = (sup: Supplier) => {
    setForm(formFromSupplier(sup));
    setEditing(sup);
    setIsAddOpen(true);
  };

  const openDetails = async (sup: Supplier) => {
    setViewing(sup);
    setHistory(null);
    setHistoryError(null);
    if (!apiMode) return;
    setHistoryLoading(true);
    try {
      setHistory(await supplierApi.history(sup.id));
    } catch (error) {
      setHistoryError(errorMessage(error));
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setBusy(true);
    try {
      if (editing && onUpdateSupplier) {
        const ok = await onUpdateSupplier(editing.id, formPayload(form));
        if (ok) {
          setIsAddOpen(false);
          setEditing(null);
        }
      } else {
        const newSup: Supplier = {
          id: `sup-${Date.now()}`,
          name: form.name.trim(),
          contactPerson: form.contactPerson || "Distributor Representative",
          phone: form.phone || "+92 42 3000 0000",
          email: form.email || "orders@distributor.pk",
          address: form.address || "Industrial Area",
          city: form.city || "Lahore",
          totalOrders: 0,
          outstandingBalance: 0,
          status: "Active",
        };
        onAddSupplier(newSup);
        toast.success(`Supplier "${form.name.trim()}" registered successfully.`);
        setIsAddOpen(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivating || !onDeactivateSupplier) return;
    setBusy(true);
    try {
      const ok = await onDeactivateSupplier(deactivating.id);
      if (ok) setDeactivating(null);
    } finally {
      setBusy(false);
    }
  };

  const set = (key: keyof SupplierFormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [key]: e.target.value }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Distributor & Supplier Management
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Authorized pharmaceutical distributors, contact points, order history, and payables.
          </p>
        </div>
        {canEdit && (
          <Button
            onClick={openAdd}
            className="gap-2 rounded-xl bg-brand-blue text-xs font-bold text-white hover:bg-deep-blue shadow-sm"
          >
            <Plus className="size-4" />
            <span>Add Supplier</span>
          </Button>
        )}
      </div>

      <div className="relative max-w-sm">
        <Input
          type="search"
          placeholder="Search suppliers..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="h-9.5 rounded-xl border-slate-200 bg-white text-xs"
        />
      </div>

      {/* Grid of Supplier Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-2">
        {filtered.map((sup) => {
          const apiSup = sup as ApiSupplier;
          const inactive = apiSup.isActive === false || sup.status === "Inactive";
          return (
            <div
              key={sup.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex size-11 items-center justify-center rounded-xl bg-sky-soft text-brand-blue font-bold shadow-2xs">
                      <Truck className="size-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{sup.name}</h3>
                      <p className="text-xs font-semibold text-slate-500">{sup.contactPerson}</p>
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className={
                      inactive
                        ? "border-slate-300 bg-slate-100 text-slate-600 font-bold"
                        : "border-emerald-200 bg-emerald-50 text-emerald-700 font-bold"
                    }
                  >
                    {inactive ? "Inactive" : "Active"}
                  </Badge>
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                  <p className="flex items-center gap-2">
                    <Phone className="size-3.5 text-brand-blue" />
                    <span>{sup.phone}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Mail className="size-3.5 text-brand-blue" />
                    <span>{sup.email}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin className="size-3.5 text-brand-blue" />
                    <span className="truncate">
                      {sup.address}, {sup.city}
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase">
                      Total Orders
                    </span>
                    <p className="font-bold text-slate-900">{sup.totalOrders} POs placed</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 font-bold uppercase">
                      Payable Balance
                    </span>
                    <p
                      className={`font-bold ${sup.outstandingBalance > 0 ? "text-amber-700" : "text-emerald-700"}`}
                    >
                      Rs. {sup.outstandingBalance.toLocaleString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void openDetails(sup)}
                    className="h-8 flex-1 rounded-lg text-[11px] font-bold"
                  >
                    <Eye className="size-3.5 mr-1" /> Details
                  </Button>
                  {canEdit && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(sup)}
                        className="h-8 rounded-lg text-[11px] font-bold"
                      >
                        <Edit className="size-3.5" />
                      </Button>
                      {!inactive && onDeactivateSupplier && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDeactivating(sup)}
                          className="h-8 rounded-lg border-rose-200 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
                        >
                          <Ban className="size-3.5" />
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Supplier Dialog */}
      <Dialog
        open={isAddOpen}
        onOpenChange={(open) => {
          setIsAddOpen(open);
          if (!open) setEditing(null);
        }}
      >
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              {editing ? `Edit ${editing.name}` : "Register Distributor"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {editing
                ? "Update distributor contact and account details."
                : "Add an authorized pharmaceutical supplier to your system."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3 pt-2 text-xs">
            <div>
              <label className="block font-semibold text-slate-700">
                Company / Distributor Name
              </label>
              <Input
                required
                placeholder="e.g. Apex Health Logistics"
                value={form.name}
                onChange={set("name")}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700">Representative</label>
                <Input
                  placeholder="e.g. Asad Shah"
                  value={form.contactPerson}
                  onChange={set("contactPerson")}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">City</label>
                <Input value={form.city} onChange={set("city")} className="mt-1 h-9 rounded-xl" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700">Phone</label>
                <Input
                  placeholder="+92 42 ..."
                  value={form.phone}
                  onChange={set("phone")}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Email</label>
                <Input
                  placeholder="info@dist.com"
                  value={form.email}
                  onChange={set("email")}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700">NTN</label>
                <Input
                  placeholder="e.g. 1234567-8"
                  value={form.ntn}
                  onChange={set("ntn")}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Warehouse Address</label>
                <Input
                  placeholder="e.g. Plot 12, Industrial Area"
                  value={form.address}
                  onChange={set("address")}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Notes</label>
              <Input
                placeholder="Payment terms, delivery days..."
                value={form.notes}
                onChange={set("notes")}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => {
                  setIsAddOpen(false);
                  setEditing(null);
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-brand-blue text-white hover:bg-deep-blue"
              >
                {busy ? "Saving…" : editing ? "Save Changes" : "Save Supplier"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Supplier Details & History Dialog */}
      <Dialog open={viewing !== null} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-w-2xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Truck className="size-4 text-brand-blue" />
              {viewing?.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Contact details, purchase history, returns, invoices and supplied batches.
            </DialogDescription>
          </DialogHeader>

          {viewing && (
            <div className="max-h-[65vh] space-y-4 overflow-y-auto py-1 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-3">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Contact</p>
                  <p className="font-semibold text-slate-800">{viewing.contactPerson || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Phone</p>
                  <p className="font-semibold text-slate-800">{viewing.phone || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Email</p>
                  <p className="font-semibold text-slate-800">{viewing.email || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">City</p>
                  <p className="font-semibold text-slate-800">{viewing.city || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">NTN</p>
                  <p className="font-semibold text-slate-800">
                    {(viewing as ApiSupplier).ntn || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Payable Balance</p>
                  <p className="font-bold text-amber-700">
                    Rs. {viewing.outstandingBalance.toLocaleString()}
                  </p>
                </div>
              </div>

              {apiMode && historyLoading && (
                <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-slate-600">
                  <Loader2 className="size-4 animate-spin text-brand-blue" />
                  Loading purchase history…
                </div>
              )}
              {apiMode && historyError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-rose-700">
                  {historyError}
                </div>
              )}

              {history && (
                <div className="space-y-4">
                  <div>
                    <h4 className="mb-2 flex items-center gap-1.5 font-bold text-slate-800">
                      <History className="size-3.5 text-brand-blue" /> Purchase Orders (
                      {history.purchaseOrders.length})
                    </h4>
                    <div className="overflow-hidden rounded-xl border border-slate-200">
                      <table className="w-full text-left text-[11px]">
                        <thead>
                          <tr className="bg-slate-100 text-[10px] font-bold uppercase text-slate-500">
                            <th className="px-2 py-2">PO Number</th>
                            <th className="px-2 py-2">Date</th>
                            <th className="px-2 py-2 text-right">Total</th>
                            <th className="px-2 py-2 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {history.purchaseOrders.map((po) => (
                            <tr key={po.id}>
                              <td className="px-2 py-1.5 font-mono font-bold text-brand-blue">
                                {po.poNumber}
                              </td>
                              <td className="px-2 py-1.5">{po.orderDate}</td>
                              <td className="px-2 py-1.5 text-right font-bold">
                                Rs. {po.totalAmount.toLocaleString()}
                              </td>
                              <td className="px-2 py-1.5 text-center">{po.status}</td>
                            </tr>
                          ))}
                          {history.purchaseOrders.length === 0 && (
                            <tr>
                              <td colSpan={4} className="px-2 py-3 text-center text-slate-400">
                                No purchase orders yet.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <h4 className="mb-2 flex items-center gap-1.5 font-bold text-slate-800">
                        <RotateCcw className="size-3.5 text-amber-600" /> Supplier Returns (
                        {history.returns.length})
                      </h4>
                      <div className="space-y-1.5">
                        {history.returns.map((record) => (
                          <div
                            key={record.id}
                            className="rounded-lg border border-slate-200 px-2.5 py-2"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-slate-800">
                                {record.returnNumber}
                              </span>
                              <span className="text-[10px] font-bold text-slate-500">
                                {record.status}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-500">
                              Rs. {record.totalAmount.toLocaleString()}
                              {record.debitNoteNumber ? ` · ${record.debitNoteNumber}` : ""} ·{" "}
                              {new Date(record.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        ))}
                        {history.returns.length === 0 && (
                          <p className="text-slate-400">No supplier returns.</p>
                        )}
                      </div>
                    </div>
                    <div>
                      <h4 className="mb-2 flex items-center gap-1.5 font-bold text-slate-800">
                        <FileText className="size-3.5 text-emerald-600" /> Invoices (
                        {history.invoices.length})
                      </h4>
                      <div className="space-y-1.5">
                        {history.invoices.map((invoice) => (
                          <div
                            key={invoice.id}
                            className="rounded-lg border border-slate-200 px-2.5 py-2"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-slate-800">
                                {invoice.invoiceNumber || "Unnumbered"}
                              </span>
                              <span className="text-[10px] font-bold text-slate-500">
                                {invoice.status}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-500">
                              {invoice.totalAmount !== null
                                ? `Rs. ${invoice.totalAmount.toLocaleString()} · `
                                : ""}
                              {new Date(invoice.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        ))}
                        {history.invoices.length === 0 && (
                          <p className="text-slate-400">No supplier invoices.</p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-2 flex items-center gap-1.5 font-bold text-slate-800">
                      <Package className="size-3.5 text-brand-blue" /> Supplied Batches (
                      {history.batches.length})
                    </h4>
                    <div className="overflow-hidden rounded-xl border border-slate-200">
                      <table className="w-full text-left text-[11px]">
                        <thead>
                          <tr className="bg-slate-100 text-[10px] font-bold uppercase text-slate-500">
                            <th className="px-2 py-2">Medicine</th>
                            <th className="px-2 py-2">Batch</th>
                            <th className="px-2 py-2">Expiry</th>
                            <th className="px-2 py-2 text-right">Qty</th>
                            <th className="px-2 py-2 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {history.batches.map((batch) => (
                            <tr key={batch.id}>
                              <td className="px-2 py-1.5 font-semibold">{batch.medicineName}</td>
                              <td className="px-2 py-1.5 font-mono">{batch.batchNumber}</td>
                              <td className="px-2 py-1.5">{batch.expiryDate}</td>
                              <td className="px-2 py-1.5 text-right font-bold">
                                {batch.currentQty}
                              </td>
                              <td className="px-2 py-1.5 text-center">{batch.status}</td>
                            </tr>
                          ))}
                          {history.batches.length === 0 && (
                            <tr>
                              <td colSpan={5} className="px-2 py-3 text-center text-slate-400">
                                No batches supplied by this distributor.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
              {!apiMode && (
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-slate-500">
                  Purchase history is available in API mode.
                </p>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setViewing(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Deactivate confirmation */}
      <Dialog open={deactivating !== null} onOpenChange={(open) => !open && setDeactivating(null)}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Deactivate supplier?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {deactivating?.name} will be marked inactive. Existing purchase orders, invoices and
              batch records are preserved, but the supplier cannot be selected for new orders.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setDeactivating(null)}>
              Cancel
            </Button>
            <Button
              disabled={busy}
              onClick={() => void handleDeactivate()}
              className="rounded-xl bg-rose-600 text-white hover:bg-rose-500"
            >
              {busy ? "Deactivating…" : "Deactivate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
