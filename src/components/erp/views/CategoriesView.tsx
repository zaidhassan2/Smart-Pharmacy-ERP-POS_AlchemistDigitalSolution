import { useState } from "react";
import {
  Plus,
  Tag,
  Pill,
  FlaskConical,
  Syringe,
  Droplet,
  Sparkles,
  HeartPulse,
  Stethoscope,
  PackageCheck,
  Edit,
  Trash2,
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
import type { CategoryInfo, MedicineCategory } from "@/types/pharmacy";

interface CategoriesViewProps {
  categories: CategoryInfo[];
  onAddCategory: (cat: CategoryInfo) => void;
  onEditCategory: (cat: CategoryInfo) => void;
  onDeleteCategory: (id: string) => void;
  userRole: "admin" | "cashier";
}

export function CategoriesView({
  categories,
  onAddCategory,
  onEditCategory,
  onDeleteCategory,
  userRole,
}: CategoriesViewProps) {
  const [search, setSearch] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedCat, setSelectedCat] = useState<CategoryInfo | null>(null);

  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");

  const filtered = categories.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.description.toLowerCase().includes(search.toLowerCase()),
  );

  const handleOpenAdd = () => {
    setFormName("");
    setFormDesc("");
    setIsAddOpen(true);
  };

  const handleSaveAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    onAddCategory({
      id: `cat-${Date.now()}`,
      name: formName as MedicineCategory,
      description: formDesc || "Standard pharmaceutical category classification.",
      medicineCount: 0,
      totalStock: 0,
      status: "Active",
      color: "var(--brand-blue)",
      iconName: "Pill",
    });
    toast.success(`Category "${formName}" created.`);
    setIsAddOpen(false);
  };

  const renderIcon = (name: string) => {
    switch (name) {
      case "FlaskConical":
        return <FlaskConical className="size-5" />;
      case "Syringe":
        return <Syringe className="size-5" />;
      case "Droplet":
        return <Droplet className="size-5" />;
      case "HeartPulse":
        return <HeartPulse className="size-5" />;
      case "Stethoscope":
        return <Stethoscope className="size-5" />;
      case "PackageCheck":
        return <PackageCheck className="size-5" />;
      default:
        return <Pill className="size-5" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dosage Categories</h1>
        {userRole === "admin" && (
          <Button
            onClick={handleOpenAdd}
            className="gap-2 rounded-xl bg-brand-blue text-xs font-bold text-white hover:bg-deep-blue shadow-sm"
          >
            <Plus className="size-4" />
            <span>Add Category</span>
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((cat) => (
          <div
            key={cat.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex size-10 items-center justify-center rounded-xl bg-sky-soft text-brand-blue shadow-2xs">
                  {renderIcon(cat.iconName)}
                </span>
                <Badge
                  variant="outline"
                  className="border-emerald-200 bg-emerald-50 text-emerald-700 text-[10px] font-bold"
                >
                  {cat.status}
                </Badge>
              </div>

              <h3 className="mt-3.5 text-base font-bold text-slate-900">{cat.name}</h3>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed min-h-[36px]">
                {cat.description}
              </p>
            </div>

            <div className="mt-5 border-t border-slate-100 pt-3.5">
              <div className="flex items-center justify-between text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase">Medicines</span>
                  <p className="font-bold text-slate-900">{cat.medicineCount} SKUs</p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 font-bold uppercase">
                    Total Units
                  </span>
                  <p className="font-bold text-brand-blue">
                    {cat.totalStock.toLocaleString()} units
                  </p>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Add New Category
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Define a new medication classification group.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveAdd} className="space-y-3 pt-2 text-xs">
            <div>
              <label className="block font-semibold text-slate-700">Category Name</label>
              <Input
                required
                placeholder="e.g. Nutraceuticals"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Description</label>
              <Input
                placeholder="e.g. Dietary supplements and vitamins"
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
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
                Save Category
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
