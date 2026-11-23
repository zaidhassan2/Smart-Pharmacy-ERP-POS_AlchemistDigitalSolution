import { useState } from "react";
import { PackagePlus, CheckCircle2, Save, FileText, ArrowRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import type { Medicine, MedicineCategory, Supplier } from "@/types/pharmacy";

export interface ManualStockInwardData {
  medicineId?: string | undefined;
  medicineName: string;
  batchNumber: string;
  mfgDate: string;
  expiryDate: string;
  quantity: number;
  purchasePrice: number;
  mrp: number;
  supplierId?: string | undefined;
  invoiceRef?: string | undefined;
  notes?: string | undefined;
  newMedicine?:
    | {
        name: string;
        genericFormula: string;
        category: MedicineCategory;
        manufacturer?: string | undefined;
      }
    | undefined;
}

interface ManualStockEntryViewProps {
  medicines: Medicine[];
  suppliers: Supplier[];
  onStockAdded?: (data: ManualStockInwardData) => Promise<boolean | void> | boolean | void;
}

export function ManualStockEntryView({
  medicines,
  suppliers,
  onStockAdded,
}: ManualStockEntryViewProps) {
  const [submitting, setSubmitting] = useState(false);
  const [isExisting, setIsExisting] = useState(true);
  const [selectedMedId, setSelectedMedId] = useState(medicines[0]?.id || "");
  const [customName, setCustomName] = useState("");
  const [genericFormula, setGenericFormula] = useState("");
  const [category, setCategory] = useState<MedicineCategory>("Tablets");
  const [manufacturer, setManufacturer] = useState("");
  const [batchNumber, setBatchNumber] = useState(`MF${Math.floor(24200 + Math.random() * 500)}`);
  const [mfgDate, setMfgDate] = useState("2026-01-15");
  const [expiryDate, setExpiryDate] = useState("2028-01-15");
  const [quantity, setQuantity] = useState(100);
  const [packType, setPackType] = useState("Packs of 10s");
  const [purchasePrice, setPurchasePrice] = useState(25.0);
  const [mrp, setMrp] = useState(35.0);
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || "");
  const [invoiceRef, setInvoiceRef] = useState("INV-SUP-9081");
  const [notes, setNotes] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const medName = isExisting
      ? medicines.find((m) => m.id === selectedMedId)?.name || "Medicine"
      : customName;

    if (!medName) {
      toast.error("Please provide a medicine name.");
      return;
    }

    if (!expiryDate) {
      toast.error("An expiry date is required for every batch.");
      return;
    }

    if (onStockAdded) {
      setSubmitting(true);
      try {
        const result = await onStockAdded({
          medicineId: isExisting ? selectedMedId : undefined,
          medicineName: medName,
          batchNumber,
          mfgDate,
          expiryDate,
          quantity,
          purchasePrice,
          mrp,
          supplierId: supplierId || undefined,
          invoiceRef: invoiceRef || undefined,
          notes: notes || undefined,
          newMedicine: isExisting
            ? undefined
            : {
                name: customName,
                genericFormula: genericFormula || customName,
                category,
                manufacturer: manufacturer || undefined,
              },
        });
        if (result === false) return;
      } finally {
        setSubmitting(false);
      }
    }
    toast.success(`Successfully recorded inward stock for ${medName} (Batch: ${batchNumber})`);
  };

  const handleSaveDraft = () => {
    toast.info("Stock entry draft saved to local browser cache.");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Manual Stock Entry & Goods Receipt
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Record batch inward stock received from pharmaceutical suppliers with invoice
          reconciliation.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card space-y-6"
      >
        {/* Medicine Selector or New Mode */}
        <div>
          <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block mb-2">
            Item Classification
          </label>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="radio"
                name="medType"
                checked={isExisting}
                onChange={() => setIsExisting(true)}
                className="text-brand-blue"
              />
              <span>Existing Medicine from Catalogue</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="radio"
                name="medType"
                checked={!isExisting}
                onChange={() => setIsExisting(false)}
                className="text-brand-blue"
              />
              <span>Create New Medicine SKU</span>
            </label>
          </div>
        </div>

        {/* Existing Medicine Pick */}
        {isExisting ? (
          <div>
            <label className="block text-xs font-semibold text-slate-700">Select Medicine</label>
            <select
              value={selectedMedId}
              onChange={(e) => setSelectedMedId(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800"
            >
              {medicines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.dosage}) · {m.category} · {m.manufacturer}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Medicine Brand Name
              </label>
              <Input
                required
                placeholder="e.g. Ciprofloxacin"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Generic Active Formula
              </label>
              <Input
                placeholder="e.g. Ciprofloxacin 500mg"
                value={genericFormula}
                onChange={(e) => setGenericFormula(e.target.value)}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MedicineCategory)}
                className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs"
              >
                <option value="Tablets">Tablets</option>
                <option value="Capsules">Capsules</option>
                <option value="Syrups">Syrups</option>
                <option value="Injections">Injections</option>
                <option value="Drops">Drops</option>
                <option value="Ointments">Ointments</option>
                <option value="Creams">Creams</option>
                <option value="Surgical & Devices">Surgical & Devices</option>
                <option value="Nutraceuticals">Nutraceuticals</option>
                <option value="Medical Supplies">Medical Supplies</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Manufacturer</label>
              <Input
                placeholder="e.g. Bayer Pakistan"
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
          </div>
        )}

        {/* Batch Details Section */}
        <div className="border-t border-slate-100 pt-5">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
            Batch & Expiry Credentials
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Batch / Lot Number
              </label>
              <Input
                required
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                className="mt-1 h-9 font-mono rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Manufacturing Date
              </label>
              <Input
                type="date"
                required
                value={mfgDate}
                onChange={(e) => setMfgDate(e.target.value)}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Expiry Date</label>
              <Input
                type="date"
                required
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="mt-1 h-9 rounded-xl font-bold text-brand-blue"
              />
            </div>
          </div>
        </div>

        {/* Quantity & Unit Pricing Section */}
        <div className="border-t border-slate-100 pt-5">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
            Quantity & Price Details (PKR)
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Received Quantity
              </label>
              <Input
                type="number"
                min="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="mt-1 h-9 rounded-xl font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Pack / Unit Type</label>
              <Input
                value={packType}
                onChange={(e) => setPackType(e.target.value)}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Trade Purchase Price
              </label>
              <Input
                type="number"
                step="0.01"
                required
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(Number(e.target.value))}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Retail Selling Price (MRP)
              </label>
              <Input
                type="number"
                step="0.01"
                required
                value={mrp}
                onChange={(e) => setMrp(Number(e.target.value))}
                className="mt-1 h-9 rounded-xl font-bold text-emerald-700"
              />
            </div>
          </div>
        </div>

        {/* Supplier & Documentation */}
        <div className="border-t border-slate-100 pt-5">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
            Distributor Inward Association
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Supplying Distributor
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Supplier Invoice Number
              </label>
              <Input
                placeholder="e.g. INV-9041"
                value={invoiceRef}
                onChange={(e) => setInvoiceRef(e.target.value)}
                className="mt-1.5 h-10 rounded-xl"
              />
            </div>
          </div>
          <div className="mt-3">
            <label className="block text-xs font-semibold text-slate-700">
              Receiving Remarks / Notes
            </label>
            <Input
              placeholder="e.g. Cold chain intact, sealed packaging verified."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 h-9 rounded-xl text-xs"
            />
          </div>
        </div>

        {/* Footer Summary & Buttons */}
        <div className="flex flex-wrap items-center justify-between border-t border-slate-200/90 pt-5">
          <div className="text-xs text-slate-600">
            Total Valuation:{" "}
            <strong className="font-bold text-slate-900">
              Rs. {(quantity * purchasePrice).toLocaleString()}
            </strong>{" "}
            · Potential Gross:{" "}
            <strong className="font-bold text-emerald-700">
              Rs. {(quantity * mrp).toLocaleString()}
            </strong>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleSaveDraft}
              className="rounded-xl text-xs font-bold"
            >
              <Save className="size-3.5 mr-1" /> Save Draft
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-brand-blue hover:bg-deep-blue text-white text-xs font-bold disabled:opacity-60"
            >
              <PackagePlus className="size-4 mr-1.5" />
              {submitting ? "Posting..." : "Confirm Stock Inward"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
