import { useState } from "react";
import { Plus, User, Phone, Mail, ShoppingBag, Clock, Eye } from "lucide-react";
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

interface CustomerManagementViewProps {
  customers: Customer[];
  onAddCustomer: (c: Customer) => void;
}

export function CustomerManagementView({ customers, onAddCustomer }: CustomerManagementViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [type, setType] = useState<Customer["type"]>("Regular");

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.phone.includes(searchTerm) ||
      c.email.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const newCust: Customer = {
      id: `cust-${Date.now()}`,
      name,
      phone: phone || "+92 300 0000000",
      email: email || "customer@mail.com",
      type,
      totalPurchases: 0,
      totalOrdersCount: 0,
      lastVisit: "Just now",
    };
    onAddCustomer(newCust);
    toast.success(`Customer profile for ${name} registered.`);
    setIsAddOpen(false);
  };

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
          onClick={() => setIsAddOpen(true)}
          className="gap-2 rounded-xl bg-brand-blue text-xs font-bold text-white hover:bg-deep-blue shadow-sm"
        >
          <Plus className="size-4" />
          <span>Add Customer Profile</span>
        </Button>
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

            <div className="mt-5 border-t border-slate-100 pt-3.5 flex items-center justify-between text-xs">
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
          </div>
        ))}
      </div>

      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Add Patient / Customer
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Record contact details for medication alerts and billing history.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateCustomer} className="space-y-3 pt-2 text-xs">
            <div>
              <label className="block font-semibold text-slate-700">
                Patient / Customer Full Name
              </label>
              <Input
                required
                placeholder="e.g. Dr. Haris Mahmood"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Phone Number</label>
              <Input
                placeholder="+92 300 ..."
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Email Address</label>
              <Input
                placeholder="patient@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Account Classification</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as Customer["type"])}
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
                onClick={() => setIsAddOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="rounded-xl bg-brand-blue text-white hover:bg-deep-blue"
              >
                Save Profile
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
