import { useState } from "react";
import { Plus, Truck, Phone, Mail, MapPin, Building, CreditCard, Eye, Edit } from "lucide-react";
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

interface SupplierManagementViewProps {
  suppliers: Supplier[];
  onAddSupplier: (sup: Supplier) => void;
  userRole: "admin" | "cashier";
}

export function SupplierManagementView({
  suppliers,
  onAddSupplier,
  userRole,
}: SupplierManagementViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedSup, setSelectedSup] = useState<Supplier | null>(null);

  const [formName, setFormName] = useState("");
  const [formPerson, setFormPerson] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [formCity, setFormCity] = useState("Lahore");

  const filtered = suppliers.filter(
    (s) =>
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.contactPerson.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.city.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const handleCreateSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    const newSup: Supplier = {
      id: `sup-${Date.now()}`,
      name: formName,
      contactPerson: formPerson || "Distributor Representative",
      phone: formPhone || "+92 42 3000 0000",
      email: formEmail || "orders@distributor.pk",
      address: formAddress || "Industrial Area",
      city: formCity,
      totalOrders: 0,
      outstandingBalance: 0,
      status: "Active",
    };
    onAddSupplier(newSup);
    toast.success(`Supplier "${formName}" registered successfully.`);
    setIsAddOpen(false);
  };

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
        {userRole === "admin" && (
          <Button
            onClick={() => setIsAddOpen(true)}
            className="gap-2 rounded-xl bg-brand-blue text-xs font-bold text-white hover:bg-deep-blue shadow-sm"
          >
            <Plus className="size-4" />
            <span>Add Supplier</span>
          </Button>
        )}
      </div>

      {/* Grid of Supplier Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-2">
        {filtered.map((sup) => (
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
                  className="border-emerald-200 bg-emerald-50 text-emerald-700 font-bold"
                >
                  {sup.status}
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

            <div className="mt-5 border-t border-slate-100 pt-3.5 flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase">Total Orders</span>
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
          </div>
        ))}
      </div>

      {/* Add Supplier Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Register Distributor
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Add an authorized pharmaceutical supplier to your system.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateSupplier} className="space-y-3 pt-2 text-xs">
            <div>
              <label className="block font-semibold text-slate-700">
                Company / Distributor Name
              </label>
              <Input
                required
                placeholder="e.g. Apex Health Logistics"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700">Representative</label>
                <Input
                  placeholder="e.g. Asad Shah"
                  value={formPerson}
                  onChange={(e) => setFormPerson(e.target.value)}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">City</label>
                <Input
                  value={formCity}
                  onChange={(e) => setFormCity(e.target.value)}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700">Phone</label>
                <Input
                  placeholder="+92 42 ..."
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Email</label>
                <Input
                  placeholder="info@dist.com"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Warehouse Address</label>
              <Input
                placeholder="e.g. Plot 12, Industrial Area"
                value={formAddress}
                onChange={(e) => setFormAddress(e.target.value)}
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
                className="rounded-xl bg-brand-blue text-white hover:bg-deep-blue"
              >
                Save Supplier
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
