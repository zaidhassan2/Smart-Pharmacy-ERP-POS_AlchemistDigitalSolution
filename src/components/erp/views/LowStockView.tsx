import { useState } from "react";
import { AlertTriangle, Plus, Edit, Truck, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import type { Medicine } from "@/types/pharmacy";

interface LowStockViewProps {
  medicines: Medicine[];
  onOpenPoCreate?: () => void;
}

export function LowStockView({ medicines, onOpenPoCreate }: LowStockViewProps) {
  const [selectedMed, setSelectedMed] = useState<Medicine | null>(null);
  const [editThreshold, setEditThreshold] = useState(50);
  const [isEditOpen, setIsEditOpen] = useState(false);

  const lowStockMedicines = medicines
    .filter((m) => m.totalStock <= m.minThreshold)
    .map((m) => {
      const avgDailySales = Math.max(3, Math.floor(m.minThreshold / 10));
      const daysDuration = Math.max(1, Math.round(m.totalStock / avgDailySales));
      const suggestedReorder = m.minThreshold * 3 - m.totalStock;
      const supplier = m.batches[0]?.supplier || "WellSpring Distributors";
      return {
        ...m,
        avgDailySales,
        daysDuration,
        suggestedReorder,
        supplier,
      };
    });

  const handleSaveThreshold = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMed) return;
    selectedMed.minThreshold = editThreshold;
    toast.success(`Updated minimum threshold for ${selectedMed.name} to ${editThreshold} units.`);
    setIsEditOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Low Stock & Reorder Forecasting
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Inventory shortage projection based on sales velocity and safety stock thresholds.
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 pl-5">Medicine</th>
                <th className="py-3.5">Category</th>
                <th className="py-3.5 text-right">Current Stock</th>
                <th className="py-3.5 text-right">Min Threshold</th>
                <th className="py-3.5 text-right">Avg Daily Sales</th>
                <th className="py-3.5 text-center">Estimated Runway</th>
                <th className="py-3.5">Preferred Distributor</th>
                <th className="py-3.5 text-right">Suggested Reorder</th>
                <th className="py-3.5 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {lowStockMedicines.map((med) => (
                <tr key={med.id} className="hover:bg-slate-50">
                  <td className="py-3 pl-5 font-bold text-slate-900">{med.name}</td>
                  <td className="py-3">{med.category}</td>
                  <td className="py-3 text-right font-extrabold text-amber-700">
                    {med.totalStock} units
                  </td>
                  <td className="py-3 text-right font-semibold text-slate-500">
                    {med.minThreshold} units
                  </td>
                  <td className="py-3 text-right">{med.avgDailySales} units/day</td>
                  <td className="py-3 text-center">
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-800">
                      {med.daysDuration} days remaining
                    </span>
                  </td>
                  <td className="py-3 text-slate-700 font-medium">{med.supplier}</td>
                  <td className="py-3 text-right font-bold text-brand-blue">
                    {med.suggestedReorder} units
                  </td>
                  <td className="py-3 pr-5 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs font-semibold"
                        onClick={() => {
                          setSelectedMed(med);
                          setEditThreshold(med.minThreshold);
                          setIsEditOpen(true);
                        }}
                      >
                        <Edit className="size-3 mr-1" /> Edit Min
                      </Button>
                      <Button
                        size="sm"
                        className="h-7 text-xs font-bold bg-brand-blue hover:bg-deep-blue text-white"
                        onClick={() =>
                          toast.success(
                            `Added ${med.suggestedReorder} units of ${med.name} to PO draft.`,
                          )
                        }
                      >
                        <Plus className="size-3 mr-1" /> Reorder
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Threshold Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-xs rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Edit Safety Threshold
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {selectedMed?.name}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveThreshold} className="space-y-3 pt-2 text-xs">
            <div>
              <label className="block font-semibold text-slate-700">
                Minimum Inventory Threshold
              </label>
              <Input
                type="number"
                min="5"
                required
                value={editThreshold}
                onChange={(e) => setEditThreshold(Number(e.target.value))}
                className="mt-1 h-9 rounded-xl font-bold"
              />
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setIsEditOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="rounded-xl bg-brand-blue text-white hover:bg-deep-blue"
              >
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
