import { useState, useMemo } from "react";
import {
  Search,
  Plus,
  Filter,
  Pill,
  Package,
  AlertTriangle,
  CheckCircle2,
  Edit,
  Trash2,
  Eye,
  ArrowUpDown,
  Barcode,
  Layers,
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
import type { Medicine, MedicineCategory } from "@/types/pharmacy";

interface InventoryViewProps {
  medicines: Medicine[];
  onAddMedicine: (med: Partial<Medicine>) => void;
  onEditMedicine: (med: Medicine) => void;
  onDeleteMedicine: (id: string) => void;
  userRole: "admin" | "cashier";
}

export function InventoryView({
  medicines,
  onAddMedicine,
  onEditMedicine,
  onDeleteMedicine,
  userRole,
}: InventoryViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [stockStatusFilter, setStockStatusFilter] = useState<string>("All");
  const [selectedMed, setSelectedMed] = useState<Medicine | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    genericFormula: "",
    category: "Tablets" as MedicineCategory,
    manufacturer: "",
    barcode: "",
    dosage: "500 mg",
    purchasePrice: 20,
    mrp: 30,
    minThreshold: 50,
  });

  const filteredMedicines = useMemo(() => {
    return medicines.filter((med) => {
      const matchesSearch =
        med.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        med.genericFormula.toLowerCase().includes(searchTerm.toLowerCase()) ||
        med.manufacturer.toLowerCase().includes(searchTerm.toLowerCase()) ||
        med.barcode.includes(searchTerm);
      const matchesCategory = categoryFilter === "All" || med.category === categoryFilter;
      const matchesStatus = stockStatusFilter === "All" || med.status === stockStatusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [medicines, searchTerm, categoryFilter, stockStatusFilter]);

  const handleOpenAdd = () => {
    setFormData({
      name: "",
      genericFormula: "",
      category: "Tablets",
      manufacturer: "",
      barcode: `8964${Math.floor(10000000 + Math.random() * 90000000)}`,
      dosage: "",
      purchasePrice: 50,
      mrp: 70,
      minThreshold: 40,
    });
    setIsAddOpen(true);
  };

  const handleOpenEdit = (med: Medicine) => {
    setSelectedMed(med);
    setFormData({
      name: med.name,
      genericFormula: med.genericFormula,
      category: med.category,
      manufacturer: med.manufacturer,
      barcode: med.barcode,
      dosage: med.dosage,
      purchasePrice: med.purchasePrice,
      mrp: med.mrp,
      minThreshold: med.minThreshold,
    });
    setIsEditOpen(true);
  };

  const handleSubmitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error("Medicine name is required");
      return;
    }
    onAddMedicine({
      name: formData.name,
      genericFormula: formData.genericFormula || "Active Formulation",
      category: formData.category,
      manufacturer: formData.manufacturer || "Generic Pharma",
      barcode: formData.barcode,
      dosage: formData.dosage || "Standard",
      purchasePrice: Number(formData.purchasePrice),
      mrp: Number(formData.mrp),
      minThreshold: Number(formData.minThreshold),
      reorderLevel: Number(formData.minThreshold) * 1.5,
      totalStock: 100,
      status: "In Stock",
      batches: [
        {
          batchNumber: `MF${Math.floor(24000 + Math.random() * 900)}`,
          medicineId: "new-med",
          medicineName: formData.name,
          category: formData.category,
          supplier: "WellSpring Distributors",
          mfgDate: "01 Jan 2026",
          expiryDate: "01 Jan 2028",
          daysToExpiry: 405,
          receivedQty: 100,
          availableQty: 100,
          purchasePrice: Number(formData.purchasePrice),
          mrp: Number(formData.mrp),
          status: "Active",
          location: "Main Shelf",
        },
      ],
    });
    toast.success(`${formData.name} added to inventory.`);
    setIsAddOpen(false);
  };

  const handleSubmitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMed) return;
    onEditMedicine({
      ...selectedMed,
      name: formData.name,
      genericFormula: formData.genericFormula,
      category: formData.category,
      manufacturer: formData.manufacturer,
      barcode: formData.barcode,
      dosage: formData.dosage,
      purchasePrice: Number(formData.purchasePrice),
      mrp: Number(formData.mrp),
      minThreshold: Number(formData.minThreshold),
    });
    toast.success(`${formData.name} updated.`);
    setIsEditOpen(false);
  };

  const handleConfirmDelete = () => {
    if (!selectedMed) return;
    onDeleteMedicine(selectedMed.id);
    toast.success(`${selectedMed.name} removed from inventory.`);
    setIsDeleteOpen(false);
    setSelectedMed(null);
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Medicine Inventory</h1>
        {userRole === "admin" && (
          <Button
            onClick={handleOpenAdd}
            className="gap-2 rounded-xl bg-brand-blue text-xs font-bold text-white hover:bg-deep-blue shadow-sm"
          >
            <Plus className="size-4" />
            <span>Add Medicine</span>
          </Button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
        <div className="relative flex-1 min-w-[260px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            placeholder="Search by brand name, formula, manufacturer, or barcode..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-9.5 rounded-xl border-slate-200 bg-slate-50 pl-9 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
          >
            <option value="All">All Categories</option>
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

          {/* Stock Status Filter */}
          <select
            value={stockStatusFilter}
            onChange={(e) => setStockStatusFilter(e.target.value)}
            className="h-9.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
          >
            <option value="All">All Stock Levels</option>
            <option value="In Stock">In Stock</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Out of Stock">Out of Stock</option>
          </select>
        </div>
      </div>

      {/* Medicines Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 pl-5">Medicine & Generic Formula</th>
                <th className="py-3.5">Category</th>
                <th className="py-3.5">Manufacturer</th>
                <th className="py-3.5">Barcode</th>
                <th className="py-3.5 text-right">Available Stock</th>
                <th className="py-3.5 text-center">Batches</th>
                <th className="py-3.5 text-right">Trade Price</th>
                <th className="py-3.5 text-right">MRP</th>
                <th className="py-3.5 text-center">Stock Status</th>
                <th className="py-3.5 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredMedicines.length > 0 ? (
                filteredMedicines.map((med) => (
                  <tr key={med.id} className="transition-colors hover:bg-sky-soft/30">
                    <td className="py-3 pl-5">
                      <div className="font-bold text-slate-900">
                        {med.name}{" "}
                        <span className="font-normal text-slate-500">({med.dosage})</span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate max-w-xs">
                        {med.genericFormula}
                      </div>
                    </td>
                    <td className="py-3">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                        {med.category}
                      </span>
                    </td>
                    <td className="py-3 text-slate-600">{med.manufacturer}</td>
                    <td className="py-3 font-mono text-[11px] text-slate-500">{med.barcode}</td>
                    <td className="py-3 text-right">
                      <span className="font-bold text-slate-900">{med.totalStock} units</span>
                      <span className="block text-[10px] text-slate-400">
                        Min: {med.minThreshold}
                      </span>
                    </td>
                    <td className="py-3 text-center">
                      <span className="rounded-full bg-sky-soft px-2 py-0.5 text-[10px] font-bold text-brand-blue">
                        {med.batches.length} {med.batches.length === 1 ? "Batch" : "Batches"}
                      </span>
                    </td>
                    <td className="py-3 text-right font-medium">
                      Rs. {med.purchasePrice.toFixed(2)}
                    </td>
                    <td className="py-3 text-right font-bold text-slate-900">
                      Rs. {med.mrp.toFixed(2)}
                    </td>
                    <td className="py-3 text-center">
                      <Badge
                        variant="outline"
                        className={
                          med.status === "In Stock"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : med.status === "Low Stock"
                              ? "border-amber-200 bg-amber-50 text-amber-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                        }
                      >
                        {med.status}
                      </Badge>
                    </td>
                    <td className="py-3 pr-5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          title="View Details"
                          className="size-7 text-slate-500 hover:text-brand-blue"
                          onClick={() => setSelectedMed(med)}
                        >
                          <Eye className="size-3.5" />
                        </Button>
                        {userRole === "admin" && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Edit Medicine"
                              className="size-7 text-slate-500 hover:text-brand-blue"
                              onClick={() => handleOpenEdit(med)}
                            >
                              <Edit className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Delete Medicine"
                              className="size-7 text-slate-500 hover:text-rose-600"
                              onClick={() => {
                                setSelectedMed(med);
                                setIsDeleteOpen(true);
                              }}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-xs text-slate-500">
                    No medicines match the given query or filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-200/80 px-5 py-3 text-xs text-slate-500">
          <span>
            Showing {filteredMedicines.length} of {medicines.length} medicines
          </span>
          <span>FEFO batch assignment enabled</span>
        </div>
      </div>

      {/* Details Dialog */}
      <Dialog
        open={selectedMed !== null && !isEditOpen && !isDeleteOpen}
        onOpenChange={(open) => !open && setSelectedMed(null)}
      >
        <DialogContent className="max-w-xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between text-base font-bold text-slate-900">
              <span>{selectedMed?.name}</span>
              <Badge variant="outline" className="border-brand-blue/30 bg-sky-soft text-brand-blue">
                {selectedMed?.category}
              </Badge>
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Active Formula: {selectedMed?.genericFormula} · Manufacturer:{" "}
              {selectedMed?.manufacturer}
            </DialogDescription>
          </DialogHeader>

          {selectedMed && (
            <div className="space-y-4 py-2 text-xs">
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold">
                    Total Stock
                  </span>
                  <p className="text-sm font-bold text-slate-900">{selectedMed.totalStock} units</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold">
                    Trade Price
                  </span>
                  <p className="text-sm font-bold text-slate-900">
                    Rs. {selectedMed.purchasePrice.toFixed(2)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Retail MRP</span>
                  <p className="text-sm font-bold text-emerald-700">
                    Rs. {selectedMed.mrp.toFixed(2)}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 mb-2 flex items-center justify-between">
                  <span>Batch-wise Inventory & Expiry Schedule</span>
                  <span className="text-[10px] font-normal text-slate-500">
                    FEFO Dispatch Order
                  </span>
                </h4>
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-[10px] font-bold uppercase text-slate-600 border-b">
                        <th className="p-2">Batch #</th>
                        <th className="p-2">Supplier</th>
                        <th className="p-2">Expiry Date</th>
                        <th className="p-2 text-right">Available Qty</th>
                        <th className="p-2 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedMed.batches.map((batch) => (
                        <tr key={batch.batchNumber}>
                          <td className="p-2 font-mono font-bold text-slate-900">
                            {batch.batchNumber}
                          </td>
                          <td className="p-2 text-slate-600">{batch.supplier}</td>
                          <td className="p-2">{batch.expiryDate}</td>
                          <td className="p-2 text-right font-bold text-slate-900">
                            {batch.availableQty}
                          </td>
                          <td className="p-2 text-center">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                batch.status === "Active"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : batch.status === "Expiring Soon"
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {batch.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setSelectedMed(null)}>
              Close Details
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Medicine Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Add New Medicine
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Register a new product in the pharmacy catalogue.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitAdd} className="space-y-3 pt-2 text-xs">
            <div>
              <label className="block font-semibold text-slate-700">Brand Name</label>
              <Input
                required
                placeholder="e.g. Panadol Extra"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Generic Active Formula</label>
              <Input
                placeholder="e.g. Paracetamol 500mg"
                value={formData.genericFormula}
                onChange={(e) => setFormData({ ...formData, genericFormula: e.target.value })}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700">Dosage Form</label>
                <select
                  value={formData.category}
                  onChange={(e) =>
                    setFormData({ ...formData, category: e.target.value as MedicineCategory })
                  }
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
                <label className="block font-semibold text-slate-700">Strength / Pack</label>
                <Input
                  placeholder="e.g. 500 mg"
                  value={formData.dosage}
                  onChange={(e) => setFormData({ ...formData, dosage: e.target.value })}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Manufacturer</label>
              <Input
                placeholder="e.g. GlaxoSmithKline (GSK)"
                value={formData.manufacturer}
                onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-semibold text-slate-700">Trade Price</label>
                <Input
                  type="number"
                  step="0.1"
                  value={formData.purchasePrice}
                  onChange={(e) =>
                    setFormData({ ...formData, purchasePrice: Number(e.target.value) })
                  }
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Retail MRP</label>
                <Input
                  type="number"
                  step="0.1"
                  value={formData.mrp}
                  onChange={(e) => setFormData({ ...formData, mrp: Number(e.target.value) })}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Min Alert</label>
                <Input
                  type="number"
                  value={formData.minThreshold}
                  onChange={(e) =>
                    setFormData({ ...formData, minThreshold: Number(e.target.value) })
                  }
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
            </div>
            <DialogFooter className="pt-3">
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
                Save Medicine
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-rose-600">
              Delete Medicine?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Are you sure you want to remove{" "}
              <strong className="text-slate-900">{selectedMed?.name}</strong> from active catalogue?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setIsDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" className="rounded-xl" onClick={handleConfirmDelete}>
              Yes, Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
