import { useCallback, useEffect, useState } from "react";
import { Plus, Wallet, Pencil, Trash2, Loader2, Search } from "lucide-react";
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
import {
  errorMessage,
  expenseApi,
  type ApiExpense,
  type ApiExpenseCategory,
} from "@/lib/api-endpoints";

const PAYMENT_METHODS = ["CASH", "CARD", "BANK_TRANSFER", "OTHER"] as const;

interface ExpenseFormState {
  categoryId: string;
  amount: string;
  expenseDate: string;
  description: string;
  paymentMethod: (typeof PAYMENT_METHODS)[number];
  reference: string;
}

const EMPTY_FORM: ExpenseFormState = {
  categoryId: "",
  amount: "",
  expenseDate: new Date().toISOString().slice(0, 10),
  description: "",
  paymentMethod: "CASH",
  reference: "",
};

export function ExpensesView({ apiMode = false }: { apiMode?: boolean }) {
  const [categories, setCategories] = useState<ApiExpenseCategory[]>([]);
  const [expenses, setExpenses] = useState<ApiExpense[]>([]);
  const [totalAmount, setTotalAmount] = useState(0);
  const [summary, setSummary] = useState<{
    total: number;
    byCategory: Array<{ categoryName: string; amount: number; count: number }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<ApiExpense | null>(null);
  const [form, setForm] = useState<ExpenseFormState>(EMPTY_FORM);
  const [busy, setBusy] = useState(false);

  const [isCategoryOpen, setIsCategoryOpen] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [categoryDesc, setCategoryDesc] = useState("");

  const [deleting, setDeleting] = useState<ApiExpense | null>(null);

  const load = useCallback(async () => {
    if (!apiMode) return;
    setLoading(true);
    setError(null);
    try {
      const [cats, list, sum] = await Promise.all([
        expenseApi.categories(),
        expenseApi.list({
          from: from || undefined,
          to: to || undefined,
          search: search || undefined,
          categoryId: categoryFilter || undefined,
        }),
        expenseApi.summary({ from: from || undefined, to: to || undefined }),
      ]);
      setCategories(cats);
      setExpenses(list.data);
      setTotalAmount(list.meta?.totalAmount ?? 0);
      setSummary(sum);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [apiMode, from, to, search, categoryFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const openAdd = () => {
    setForm({ ...EMPTY_FORM, categoryId: categories.find((c) => c.isActive)?.id ?? "" });
    setEditing(null);
    setIsFormOpen(true);
  };

  const openEdit = (expense: ApiExpense) => {
    setForm({
      categoryId: expense.categoryId,
      amount: String(expense.amount),
      expenseDate: expense.expenseDate,
      description: expense.description,
      paymentMethod: (PAYMENT_METHODS as readonly string[]).includes(expense.paymentMethod)
        ? (expense.paymentMethod as ExpenseFormState["paymentMethod"])
        : "OTHER",
      reference: expense.reference,
    });
    setEditing(expense);
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        categoryId: form.categoryId,
        amount: Number(form.amount),
        expenseDate: form.expenseDate,
        description: form.description.trim(),
        paymentMethod: form.paymentMethod,
        reference: form.reference || undefined,
      };
      if (editing) {
        await expenseApi.update(editing.id, payload);
        toast.success("Expense updated.");
      } else {
        await expenseApi.create(payload);
        toast.success("Expense recorded.");
      }
      setIsFormOpen(false);
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryName.trim()) return;
    setBusy(true);
    try {
      await expenseApi.createCategory({
        name: categoryName.trim(),
        description: categoryDesc || undefined,
      });
      toast.success("Expense category created.");
      setIsCategoryOpen(false);
      setCategoryName("");
      setCategoryDesc("");
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await expenseApi.remove(deleting.id);
      toast.success("Expense deleted.");
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!apiMode) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card">
        <Wallet className="mx-auto size-10 text-slate-300" />
        <h2 className="mt-3 text-lg font-bold text-slate-900">Operating Expenses</h2>
        <p className="mt-1 text-xs text-slate-500">
          Expense tracking and operating-profit reporting require the backend API. Demo mode shows
          mock data only.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Operating Expenses</h1>
          <p className="mt-1 text-xs text-slate-500">
            Rent, utilities, salaries and other operating costs. Feeds the profit & loss report:
            Operating Profit = Gross Profit − Operating Expenses.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setIsCategoryOpen(true)}
            className="gap-2 rounded-xl text-xs font-bold"
          >
            <Plus className="size-4" /> Category
          </Button>
          <Button
            onClick={openAdd}
            className="gap-2 rounded-xl bg-brand-blue text-xs font-bold text-white hover:bg-deep-blue"
          >
            <Plus className="size-4" /> Record Expense
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Total Expenses (filtered)
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">
            Rs. {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            By Category (date range)
          </p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {(summary?.byCategory ?? []).slice(0, 6).map((row) => (
              <Badge
                key={row.categoryName}
                variant="outline"
                className="border-slate-200 text-[10px]"
              >
                {row.categoryName}: Rs. {row.amount.toLocaleString()}
              </Badge>
            ))}
            {(summary?.byCategory ?? []).length === 0 && (
              <span className="text-xs text-slate-400">No expenses in range.</span>
            )}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search description, reference, category…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9.5 rounded-xl border-slate-200 bg-slate-50 pl-9 text-xs"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-9.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium"
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <Input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="h-9.5 w-auto rounded-xl text-xs"
          aria-label="From date"
        />
        <span className="text-xs text-slate-400">to</span>
        <Input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="h-9.5 w-auto rounded-xl text-xs"
          aria-label="To date"
        />
      </div>

      {/* Expenses table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-xs text-slate-500">
            <Loader2 className="size-4 animate-spin" /> Loading expenses…
          </div>
        ) : error ? (
          <div className="p-6 text-center text-xs text-rose-600">{error}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-5">Date</th>
                  <th className="py-3">Category</th>
                  <th className="py-3">Description</th>
                  <th className="py-3">Payment</th>
                  <th className="py-3">Reference</th>
                  <th className="py-3">Recorded By</th>
                  <th className="py-3 text-right">Amount (PKR)</th>
                  <th className="py-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {expenses.map((expense) => (
                  <tr key={expense.id} className="transition-colors hover:bg-sky-soft/30">
                    <td className="py-3 pl-5 font-semibold">{expense.expenseDate}</td>
                    <td className="py-3">
                      <Badge variant="outline" className="border-sky-200 bg-sky-50 text-brand-blue">
                        {expense.categoryName}
                      </Badge>
                    </td>
                    <td className="py-3 font-medium">{expense.description}</td>
                    <td className="py-3">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        {expense.paymentMethod.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="py-3 font-mono text-[10px] text-slate-500">
                      {expense.reference || "—"}
                    </td>
                    <td className="py-3">{expense.createdBy}</td>
                    <td className="py-3 text-right font-extrabold text-slate-900">
                      Rs. {expense.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 pr-5 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs font-bold text-brand-blue hover:bg-sky-soft"
                        onClick={() => openEdit(expense)}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs font-bold text-rose-600 hover:bg-rose-50"
                        onClick={() => setDeleting(expense)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
                {expenses.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No expenses match the current filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record/Edit expense dialog */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              {editing ? "Edit Expense" : "Record Operating Expense"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Amounts are stored with two-decimal precision and included in the P&L report.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3 pt-2 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700">Category</label>
                <select
                  required
                  value={form.categoryId}
                  onChange={(e) =>
                    setForm((current) => ({ ...current, categoryId: e.target.value }))
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-medium"
                >
                  <option value="">Select…</option>
                  {categories
                    .filter((category) => category.isActive || category.id === form.categoryId)
                    .map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Amount (PKR)</label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={form.amount}
                  onChange={(e) => setForm((current) => ({ ...current, amount: e.target.value }))}
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700">Date</label>
                <Input
                  type="date"
                  required
                  value={form.expenseDate}
                  onChange={(e) =>
                    setForm((current) => ({ ...current, expenseDate: e.target.value }))
                  }
                  className="mt-1 h-9 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Payment Method</label>
                <select
                  value={form.paymentMethod}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      paymentMethod: e.target.value as ExpenseFormState["paymentMethod"],
                    }))
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-medium"
                >
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {method.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Description</label>
              <Input
                required
                minLength={3}
                placeholder="e.g. Monthly shop rent — November"
                value={form.description}
                onChange={(e) =>
                  setForm((current) => ({ ...current, description: e.target.value }))
                }
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Reference (optional)</label>
              <Input
                placeholder="e.g. Utility bill #1234"
                value={form.reference}
                onChange={(e) => setForm((current) => ({ ...current, reference: e.target.value }))}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setIsFormOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-brand-blue text-white hover:bg-deep-blue"
              >
                {busy ? "Saving…" : editing ? "Save Changes" : "Record Expense"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New category dialog */}
      <Dialog open={isCategoryOpen} onOpenChange={setIsCategoryOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              New Expense Category
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddCategory} className="space-y-3 pt-2 text-xs">
            <div>
              <label className="block font-semibold text-slate-700">Name</label>
              <Input
                required
                minLength={2}
                placeholder="e.g. Rent, Utilities, Salaries"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Description (optional)</label>
              <Input
                value={categoryDesc}
                onChange={(e) => setCategoryDesc(e.target.value)}
                className="mt-1 h-9 rounded-xl"
              />
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setIsCategoryOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-brand-blue text-white hover:bg-deep-blue"
              >
                {busy ? "Saving…" : "Add Category"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Delete expense?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {deleting?.description} — Rs. {deleting?.amount.toLocaleString()} will be removed from
              reports. This action is audit-logged.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              disabled={busy}
              onClick={() => void handleDelete()}
              className="rounded-xl bg-rose-600 text-white hover:bg-rose-500"
            >
              {busy ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
