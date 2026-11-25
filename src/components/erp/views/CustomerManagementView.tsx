import { useEffect, useState } from "react";
import {
  Plus,
  User,
  Phone,
  Mail,
  MapPin,
  ShoppingBag,
  Clock,
  Eye,
  Edit,
  Loader2,
  Receipt,
  RotateCcw,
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
import type { Customer } from "@/types/pharmacy";
import {
  customerApi,
  customerReturnApi,
  errorMessage,
  type ApiCustomerReturn,
  type ApiSale,
} from "@/lib/api-endpoints";

interface CustomerManagementViewProps {
  customers: Customer[];
  onAddCustomer: (c: Customer) => void;
  apiMode?: boolean;
  canManage?: boolean;
  onEditCustomer?: ((id: string, payload: Record<string, unknown>) => Promise<boolean>) | undefined;
}

interface CustomerFormState {
  name: string;
  phone: string;
  email: string;
  address: string;
  type: Customer["type"];
}

export function CustomerManagementView({
  customers,
  onAddCustomer,
  apiMode = false,
  canManage = true,
  onEditCustomer,
}: CustomerManagementViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [viewing, setViewing] = useState<Customer | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState<CustomerFormState>({
    name: "",
    phone: "",
    email: "",
    address: "",
    type: "Regular",
  });

  const [detailSales, setDetailSales] = useState<ApiSale[] | null>(null);
  const [detailReturns, setDetailReturns] = useState<ApiCustomerReturn[] | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.phone.includes(searchTerm) ||
      c.email.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const openAdd = () => {
    setForm({ name: "", phone: "", email: "", address: "", type: "Regular" });
    setEditing(null);
    setIsAddOpen(true);
  };

  const openEdit = (cust: Customer) => {
    setForm({
      name: cust.name,
      phone: cust.phone,
      email: cust.email,
      address: (cust as { address?: string }).address ?? "",
      type:
        cust.type === "Walk-in" ? "Walk-in" : cust.type === "Corporate" ? "Corporate" : "Regular",
    });
    setEditing(cust);
    setIsAddOpen(true);
  };

  const openDetails = (cust: Customer) => {
    setViewing(cust);
    setDetailSales(null);
    setDetailReturns(null);
    setDetailError(null);
    if (!apiMode) return;
    setDetailLoading(true);
    Promise.all([customerApi.sales(cust.id), customerReturnApi.list({ customerId: cust.id })])
      .then(([sales, returns]) => {
        setDetailSales(sales);
        setDetailReturns(returns);
      })
      .catch((error) => setDetailError(errorMessage(error)))
      .finally(() => setDetailLoading(false));
  };

  // Keep details fresh if the customer list reloads while the dialog is open.
  useEffect(() => {
    if (!viewing || !apiMode) return;
    const fresh = customers.find((entry) => entry.id === viewing.id);
    if (fresh && fresh !== viewing) setViewing(fresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setBusy(true);
    try {
      if (editing && onEditCustomer) {
        const ok = await onEditCustomer(editing.id, {
          name: form.name.trim(),
          phone: form.phone || undefined,
          email: form.email || undefined,
          address: form.address || undefined,
          isWalkIn: form.type === "Walk-in",
        });
        if (ok) {
          setIsAddOpen(false);
          setEditing(null);
        }
      } else {
        const newCust: Customer = {
          id: `cust-${Date.now()}`,
          name: form.name.trim(),
          phone: form.phone || "+92 300 0000000",
          email: form.email || "customer@mail.com",
          type: form.type,
          totalPurchases: 0,
          totalOrdersCount: 0,
          lastVisit: "Just now",
        };
        onAddCustomer(newCust);
        toast.success(`Customer profile for ${form.name.trim()} registered.`);
        setIsAddOpen(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const set = (key: keyof CustomerFormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [key]: e.target.value }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Customer & Patient Registry
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Registered patients, chronic medication profiles, visit records, and transaction
            histories.
          </p>
        </div>
        <Button
          onClick={openAdd}
          className="gap-2 rounded-xl bg-brand-blue text-xs font-bold text-white hover:bg-deep-blue shadow-sm"
        >
          <Plus className="size-4" />
          <span>Add Customer Profile</span>
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Input
          type="search"
          placeholder="Search customers..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="h-9.5 rounded-xl border-slate-200 bg-white text-xs"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((cust) => (
          <div
            key={cust.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-sky-soft text-brand-blue font-bold">
                    <User className="size-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{cust.name}</h3>
                    <p className="text-[11px] text-slate-500">{cust.phone}</p>
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className={
                    cust.type === "Corporate"
                      ? "border-purple-200 bg-purple-50 text-purple-700 font-bold"
                      : cust.type === "Walk-in"
                        ? "border-slate-200 bg-slate-100 text-slate-600 font-bold"
                        : "border-sky-200 bg-sky-50 text-brand-blue font-bold"
                  }
                >
                  {cust.type}
                </Badge>
              </div>

              <div className="mt-4 space-y-1 text-xs text-slate-600">
                <p className="flex items-center gap-2">
                  <Mail className="size-3.5 text-brand-blue" />
                  <span>{cust.email}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Clock className="size-3.5 text-brand-blue" />
                  <span>Last Visit: {cust.lastVisit}</span>
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase">
                    Total Dispensed
                  </span>
                  <p className="font-bold text-slate-900">{cust.totalOrdersCount} orders</p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 font-bold uppercase">
                    Lifetime Spend
                  </span>
                  <p className="font-extrabold text-emerald-700">
                    Rs. {cust.totalPurchases.toLocaleString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openDetails(cust)}
                  className="h-8 flex-1 rounded-lg text-[11px] font-bold"
                >
                  <Eye className="size-3.5 mr-1" /> Details
                </Button>
                {canManage && onEditCustomer && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEdit(cust)}
                    className="h-8 rounded-lg text-[11px] font-bold"
                  >
                    <Edit className="size-3.5" />
                  </Button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Customer Dialog */}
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
              {editing ? `Edit ${editing.name}` : "Add Patient / Customer"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Record contact details for medication alerts and billing history.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3 pt-2 text-xs">
            <div>
              <label className="block font-semibold text-slate-700">
                Patient / Customer Full Name
              </label>
              <Input
                required
                placeholder="e.g. Dr. Haris Mahmood"
                value={form.name}
                onChange={set("name")}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Phone Number</label>
              <Input
                placeholder="+92 300 ..."
                value={form.phone}
                onChange={set("phone")}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Email Address</label>
              <Input
                placeholder="patient@example.com"
                value={form.email}
                onChange={set("email")}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Address</label>
              <Input
                placeholder="Area, city"
                value={form.address}
                onChange={set("address")}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Account Classification</label>
              <select
                value={form.type}
                onChange={(e) =>
                  setForm((current) => ({ ...current, type: e.target.value as Customer["type"] }))
                }
                className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-medium"
              >
                <option value="Regular">Regular Patient</option>
                <option value="Walk-in">Walk-in Customer</option>
                <option value="Corporate">Corporate / Insurance Client</option>
              </select>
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
                {busy ? "Saving…" : editing ? "Save Changes" : "Save Profile"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Customer Details: sales & return history */}
      <Dialog open={viewing !== null} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-w-2xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
              <User className="size-4 text-brand-blue" />
              {viewing?.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Contact details, purchase history and returns.
            </DialogDescription>
          </DialogHeader>

          {viewing && (
            <div className="max-h-[65vh] space-y-4 overflow-y-auto py-1 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-3">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Phone</p>
                  <p className="font-semibold text-slate-800">{viewing.phone || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Email</p>
                  <p className="font-semibold text-slate-800">{viewing.email || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Type</p>
                  <p className="font-semibold text-slate-800">{viewing.type}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Orders</p>
                  <p className="font-semibold text-slate-800">{viewing.totalOrdersCount}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Lifetime Spend</p>
                  <p className="font-bold text-emerald-700">
                    Rs. {viewing.totalPurchases.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Last Visit</p>
                  <p className="font-semibold text-slate-800">{viewing.lastVisit}</p>
                </div>
              </div>

              {apiMode && detailLoading && (
                <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-slate-600">
                  <Loader2 className="size-4 animate-spin text-brand-blue" />
                  Loading purchase history…
                </div>
              )}
              {apiMode && detailError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-rose-700">
                  {detailError}
                </div>
              )}

              {apiMode && detailSales && (
                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 font-bold text-slate-800">
                    <Receipt className="size-3.5 text-brand-blue" /> Sales History (
                    {detailSales.length})
                  </h4>
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <table className="w-full text-left text-[11px]">
                      <thead>
                        <tr className="bg-slate-100 text-[10px] font-bold uppercase text-slate-500">
                          <th className="px-2 py-2">Invoice</th>
                          <th className="px-2 py-2">Date</th>
                          <th className="px-2 py-2 text-right">Total</th>
                          <th className="px-2 py-2 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detailSales.map((sale) => (
                          <tr key={sale.id}>
                            <td className="px-2 py-1.5 font-mono font-bold text-brand-blue">
                              {sale.invoiceNumber}
                            </td>
                            <td className="px-2 py-1.5">
                              {new Date(sale.timestamp).toLocaleString()}
                            </td>
                            <td className="px-2 py-1.5 text-right font-bold">
                              Rs. {sale.netTotal.toLocaleString()}
                            </td>
                            <td className="px-2 py-1.5 text-center">{sale.status}</td>
                          </tr>
                        ))}
                        {detailSales.length === 0 && (
                          <tr>
                            <td colSpan={4} className="px-2 py-3 text-center text-slate-400">
                              No sales recorded for this customer.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {apiMode && detailReturns && (
                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 font-bold text-slate-800">
                    <RotateCcw className="size-3.5 text-amber-600" /> Return History (
                    {detailReturns.length})
                  </h4>
                  <div className="space-y-1.5">
                    {detailReturns.map((record) => (
                      <div
                        key={record.id}
                        className="rounded-lg border border-slate-200 px-2.5 py-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-slate-800">
                            {record.returnNumber}
                          </span>
                          <span className="text-[10px] font-bold text-slate-500">
                            {record.rawStatus}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500">
                          Invoice {record.originalInvoice} · Rs.{" "}
                          {record.totalRefund.toLocaleString()}
                          {record.refund ? ` · refunded via ${record.refund.method}` : ""} ·{" "}
                          {new Date(record.returnDate).toLocaleDateString()}
                        </p>
                      </div>
                    ))}
                    {detailReturns.length === 0 && (
                      <p className="text-slate-400">No returns recorded.</p>
                    )}
                  </div>
                </div>
              )}

              {!apiMode && (
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-slate-500">
                  Sales and return history is available in API mode.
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
    </div>
  );
}
