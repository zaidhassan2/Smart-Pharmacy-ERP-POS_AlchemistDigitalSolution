import { useState, useMemo } from "react";
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Printer,
  CheckCircle2,
  CreditCard,
  Banknote,
  Receipt,
  User,
  ShieldCheck,
  Tag,
  Clock,
  ArrowRight,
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
import type { Medicine, CartItem, Customer, SaleTransaction, Batch } from "@/types/pharmacy";

interface PointOfSaleViewProps {
  medicines: Medicine[];
  customers: Customer[];
  onCompleteSale: (
    sale: SaleTransaction,
  ) => Promise<SaleTransaction | null> | SaleTransaction | void;
  cashierName: string;
  busy?: boolean;
  taxRate?: number;
}

export function PointOfSaleView({
  medicines,
  customers,
  onCompleteSale,
  cashierName,
  busy = false,
  taxRate = 0,
}: PointOfSaleViewProps) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState(customers[0]?.id || "walk-in");
  const [paymentMethod, setPaymentMethod] = useState<SaleTransaction["paymentMethod"]>("Cash");
  const [discountPercent, setDiscountPercent] = useState(0);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [lastSale, setLastSale] = useState<SaleTransaction | null>(null);
  const [receiptFormat, setReceiptFormat] = useState<"80mm" | "A4">("80mm");

  // Filter medicines for dispensing (Only medicines that have valid non-expired stock!)
  const availableMedicines = useMemo(() => {
    return medicines
      .map((med) => {
        // Enforce FEFO: Sort active non-expired batches by earliest expiry date
        const validBatches = med.batches
          .filter((b) => b.status === "Active" || b.status === "Expiring Soon")
          .filter((b) => b.availableQty > 0 && b.daysToExpiry > 0)
          .sort((a, b) => a.daysToExpiry - b.daysToExpiry);

        return {
          ...med,
          validBatches,
          activeBatch: validBatches[0] || null,
        };
      })
      .filter((med) => {
        const matchesSearch =
          med.name.toLowerCase().includes(search.toLowerCase()) ||
          med.genericFormula.toLowerCase().includes(search.toLowerCase()) ||
          med.barcode.includes(search);
        const matchesCategory = selectedCategory === "All" || med.category === selectedCategory;
        return matchesSearch && matchesCategory;
      });
  }, [medicines, search, selectedCategory]);

  const handleAddToCart = (med: (typeof availableMedicines)[0]) => {
    if (!med.activeBatch) {
      toast.error(`No valid, non-expired batch available for ${med.name}`);
      return;
    }

    const existingIndex = cart.findIndex(
      (item) =>
        item.medicineId === med.id &&
        item.selectedBatch.batchNumber === med.activeBatch!.batchNumber,
    );
    if (existingIndex >= 0) {
      const current = cart[existingIndex];
      if (!current) return;
      if (current.quantity + 1 > current.selectedBatch.availableQty) {
        toast.warning(
          `Cannot exceed available batch quantity of ${current.selectedBatch.availableQty}`,
        );
        return;
      }
      const updated = [...cart];
      const line = updated[existingIndex];
      if (!line) return;
      line.quantity += 1;
      line.total = line.quantity * line.unitPrice;
      setCart(updated);
    } else {
      const newItem: CartItem = {
        medicineId: med.id,
        medicineName: med.name,
        genericFormula: med.genericFormula,
        category: med.category,
        dosage: med.dosage,
        selectedBatch: med.activeBatch,
        quantity: 1,
        unitPrice: med.mrp,
        discountPercent: 0,
        taxPercent: 0,
        total: med.mrp,
      };
      setCart([...cart, newItem]);
    }
    toast.success(`Added ${med.name} (Batch: ${med.activeBatch.batchNumber})`);
  };

  const updateQuantity = (index: number, delta: number) => {
    const updated = [...cart];
    const item = updated[index];
    if (!item) return;
    const newQty = item.quantity + delta;
    if (newQty <= 0) {
      updated.splice(index, 1);
    } else if (newQty > item.selectedBatch.availableQty) {
      toast.warning(`Maximum available batch stock is ${item.selectedBatch.availableQty}`);
      return;
    } else {
      item.quantity = newQty;
      item.total = item.quantity * item.unitPrice;
    }
    setCart(updated);
  };

  const removeFromCart = (index: number) => {
    const updated = [...cart];
    updated.splice(index, 1);
    setCart(updated);
  };

  // Calculations
  const subtotal = cart.reduce((acc, it) => acc + it.total, 0);
  const discountAmount = (subtotal * discountPercent) / 100;
  const netTotal = Math.max(0, subtotal - discountAmount);

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.error("Cart is empty.");
      return;
    }

    const customer = customers.find((c) => c.id === selectedCustomerId) || {
      id: "walk-in",
      name: "Walk-in Patient",
    };

    const newSale: SaleTransaction = {
      id: `sale-${Date.now()}`,
      invoiceNumber: `INV-${Math.floor(10500 + Math.random() * 400)}`,
      customerId: customer.id,
      customerName: customer.name,
      cashierName,
      timestamp: "Today, Just now",
      items: cart.map((it) => ({
        medicineId: it.medicineId,
        medicineName: it.medicineName,
        batchNumber: it.selectedBatch.batchNumber,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        subtotal: it.total,
      })) as SaleTransaction["items"],
      subtotal,
      discount: discountAmount,
      tax: 0,
      netTotal,
      paymentMethod,
      status: "Paid",
    };

    const completed = await onCompleteSale(newSale);
    if (completed === null) return;
    const receipt = completed ?? newSale;
    setLastSale(receipt);
    setCart([]);
    setIsReceiptOpen(true);
    toast.success(`Transaction ${receipt.invoiceNumber} completed successfully!`);
  };

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-600 text-white font-bold text-xs">
            POS
          </span>
          <h1 className="text-base font-bold text-slate-900">Point of Sale Terminal</h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="border-slate-200 bg-slate-50 text-slate-700 text-[10px] font-semibold"
          >
            Cashier: {cashierName}
          </Badge>
          <Badge
            variant="outline"
            className="border-slate-200 bg-slate-50 text-slate-700 text-[10px] font-semibold"
          >
            Central Pharmacy · Lahore
          </Badge>
        </div>
      </div>

      {/* Main 2-Panel Billing Layout */}
      <div className="grid grid-cols-12 gap-5 min-h-[620px]">
        {/* Left Panel: Search & Catalog */}
        <div className="col-span-12 lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
          <div>
            {/* Search & Category Tabs */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  type="search"
                  placeholder="Scan barcode or type medicine brand / generic..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-10 rounded-xl border-slate-200 bg-slate-50 pl-9 text-xs"
                />
              </div>

              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700"
              >
                <option value="All">All Categories</option>
                <option value="Tablets">Tablets</option>
                <option value="Capsules">Capsules</option>
                <option value="Syrups">Syrups</option>
                <option value="Injections">Injections</option>
              </select>
            </div>

            {/* Medicine Item Grid */}
            <div className="mt-4 grid grid-cols-1 gap-2.5 max-h-[500px] overflow-y-auto pr-1">
              {availableMedicines.map((med) => {
                const hasValid = med.activeBatch !== null;
                return (
                  <div
                    key={med.id}
                    className={`flex items-center justify-between rounded-xl border p-3 transition-all ${
                      hasValid
                        ? "border-slate-200 hover:border-brand-blue/40 hover:bg-sky-50/40"
                        : "border-slate-100 bg-slate-50/60 opacity-60"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-xs">{med.name}</span>
                        <span className="text-[10px] text-slate-500 font-medium">{med.dosage}</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.2 text-[9px] font-bold text-slate-600">
                          {med.category}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {med.genericFormula}
                      </p>

                      {hasValid ? (
                        <div className="mt-1.5 flex items-center gap-3 text-[10px]">
                          <span className="inline-flex items-center gap-1 font-mono font-bold text-brand-blue">
                            FEFO Lot: {med.activeBatch!.batchNumber}
                          </span>
                          <span className="text-slate-500">Exp: {med.activeBatch!.expiryDate}</span>
                          <span className="font-bold text-emerald-700">
                            {med.activeBatch!.availableQty} in lot
                          </span>
                        </div>
                      ) : (
                        <span className="mt-1 block text-[10px] font-bold text-rose-600">
                          Out of Stock / Expired Lot
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <span className="block text-xs font-extrabold text-slate-900">
                          Rs. {med.mrp.toFixed(2)}
                        </span>
                        <span className="block text-[10px] text-slate-400">MRP</span>
                      </div>
                      <Button
                        size="sm"
                        disabled={!hasValid}
                        onClick={() => handleAddToCart(med)}
                        className="h-8 rounded-lg bg-brand-blue px-3 text-xs font-bold text-white hover:bg-deep-blue"
                      >
                        <Plus className="size-3.5 mr-1" /> Add
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 text-[11px] text-slate-500 flex justify-between">
            <span>Showing {availableMedicines.length} saleable SKU formulations</span>
            <span className="font-semibold text-emerald-700">FEFO priority active</span>
          </div>
        </div>

        {/* Right Panel: Current Cart & Checkout */}
        <div className="col-span-12 lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
          <div>
            {/* Customer Picker */}
            <div className="border-b border-slate-200 pb-3">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                Customer / Patient
              </label>
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800"
              >
                <option value="walk-in">Walk-in Customer (General Counter)</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>
            </div>

            {/* Cart Items List */}
            <div className="mt-3 flex items-center justify-between text-xs font-bold text-slate-800 pb-2 border-b border-slate-100">
              <span className="flex items-center gap-1.5">
                <ShoppingCart className="size-4 text-brand-blue" />
                <span>Selected Items ({cart.length})</span>
              </span>
              {cart.length > 0 && (
                <button
                  onClick={() => setCart([])}
                  className="text-[10px] font-semibold text-rose-600 hover:underline"
                >
                  Clear All
                </button>
              )}
            </div>

            <div className="mt-2 space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {cart.length > 0 ? (
                cart.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-900 truncate">{item.medicineName}</p>
                      <p className="text-[10px] text-slate-500">
                        Batch:{" "}
                        <span className="font-mono font-bold text-brand-blue">
                          {item.selectedBatch.batchNumber}
                        </span>{" "}
                        · Rs. {item.unitPrice.toFixed(2)}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center rounded-lg border border-slate-200 bg-white">
                        <button
                          onClick={() => updateQuantity(idx, -1)}
                          className="px-2 py-1 text-slate-500 hover:bg-slate-100"
                        >
                          <Minus className="size-3" />
                        </button>
                        <span className="px-2 font-bold text-slate-900">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(idx, 1)}
                          className="px-2 py-1 text-slate-500 hover:bg-slate-100"
                        >
                          <Plus className="size-3" />
                        </button>
                      </div>
                      <span className="w-16 text-right font-extrabold text-slate-900">
                        Rs. {item.total.toFixed(2)}
                      </span>
                      <button
                        onClick={() => removeFromCart(idx)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-12 text-center text-xs text-slate-400">
                  Cart is empty. Select medicines from the catalog to dispense.
                </div>
              )}
            </div>
          </div>

          {/* Checkout & Summary Section */}
          <div className="border-t border-slate-200 pt-4">
            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>Rs. {subtotal.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Discount</span>
                <div className="flex items-center gap-1.5">
                  <select
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(Number(e.target.value))}
                    className="h-6 rounded border border-slate-200 bg-slate-50 px-1 text-[11px]"
                  >
                    <option value={0}>0%</option>
                    <option value={5}>5%</option>
                    <option value={10}>10%</option>
                  </select>
                  <span className="text-emerald-700 font-bold">
                    -Rs. {discountAmount.toFixed(2)}
                  </span>
                </div>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Sales Tax ({taxRate}%)</span>
                <span>Calculated at checkout</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-slate-900">
                <span>Net Total Payable</span>
                <span className="text-emerald-700 text-lg">Rs. {netTotal.toFixed(2)}</span>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="mt-3 grid grid-cols-3 gap-1.5">
              {(["Cash", "Credit Card", "Online Transfer"] as const).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`rounded-xl border py-1.5 text-[11px] font-bold transition-all ${
                    paymentMethod === method
                      ? "border-brand-blue bg-sky-soft text-brand-blue"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>

            <Button
              onClick={() => void handleCheckout()}
              disabled={cart.length === 0 || busy}
              className="w-full mt-4 h-11 rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-500 shadow-sm disabled:opacity-60"
            >
              {busy ? "Posting sale..." : "Complete Sale & Print Receipt"}
            </Button>
          </div>
        </div>
      </div>

      {/* Printable Receipt Preview Dialog (Supports 80mm & A4) */}
      <Dialog open={isReceiptOpen} onOpenChange={setIsReceiptOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between text-base font-bold text-slate-900">
              <span>Sale Complete</span>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant={receiptFormat === "80mm" ? "secondary" : "ghost"}
                  onClick={() => setReceiptFormat("80mm")}
                  className="h-6 text-[10px] font-bold"
                >
                  80mm Thermal
                </Button>
                <Button
                  size="sm"
                  variant={receiptFormat === "A4" ? "secondary" : "ghost"}
                  onClick={() => setReceiptFormat("A4")}
                  className="h-6 text-[10px] font-bold"
                >
                  A4 Invoice
                </Button>
              </div>
            </DialogTitle>
          </DialogHeader>

          {lastSale && (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 font-mono text-[11px] space-y-2 text-slate-800">
              <div className="text-center border-b pb-2">
                <p className="font-bold text-sm text-slate-900">
                  MEDIFLOW CENTRAL CLINICAL PHARMACY
                </p>
                <p className="text-[10px] text-slate-500">
                  Suite 12-14, Medical Arcade, Main Boulevard, Gulberg III, Lahore
                </p>
                <p className="text-[10px] text-slate-500">
                  DRAP Lic: DRAP-PB-LHR-2024-8841 · NTN: 4820194-7
                </p>
              </div>

              <div className="flex justify-between text-[10px] border-b pb-1">
                <span>Invoice: {lastSale.invoiceNumber}</span>
                <span>{lastSale.timestamp}</span>
              </div>
              <div className="flex justify-between text-[10px] border-b pb-1">
                <span>Cashier: {lastSale.cashierName}</span>
                <span>Customer: {lastSale.customerName}</span>
              </div>

              <div className="py-2 border-b space-y-1">
                {lastSale.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between">
                    <div>
                      <p className="font-bold">{it.medicineName}</p>
                      <p className="text-[9px] text-slate-500">
                        Batch: {it.batchNumber} × {it.quantity}
                      </p>
                    </div>
                    <span>Rs. {it.subtotal.toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-0.5 pt-1 text-[10px]">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>Rs. {lastSale.subtotal.toFixed(2)}</span>
                </div>
                {lastSale.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount:</span>
                    <span>-Rs. {lastSale.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-xs pt-1 border-t">
                  <span>Grand Total:</span>
                  <span>Rs. {lastSale.netTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>Payment Mode:</span>
                  <span>{lastSale.paymentMethod}</span>
                </div>
              </div>

              <div className="text-center pt-2 text-[9px] text-slate-500 border-t">
                Medicines once sold cannot be returned without original cash memo within 3 days.
                Keep all medicines out of reach of children.
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              className="rounded-xl text-xs font-bold"
              onClick={() => setIsReceiptOpen(false)}
            >
              Close
            </Button>
            <Button
              className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
              onClick={() => {
                toast.success("Printing simulated receipt.");
                setIsReceiptOpen(false);
              }}
            >
              <Printer className="size-3.5 mr-1.5" /> Print Receipt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
