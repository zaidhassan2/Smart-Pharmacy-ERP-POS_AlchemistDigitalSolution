import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  UploadCloud,
  FileText,
  Sparkles,
  Check,
  RefreshCw,
  Plus,
  Trash2,
  AlertTriangle,
  ShieldCheck,
  Database,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import type { Medicine, Supplier } from "@/types/pharmacy";
import { errorMessage, invoiceApi, type ApiInvoice } from "@/lib/api-endpoints";

interface AiInvoiceUploadViewProps {
  medicines: Medicine[];
  suppliers: Supplier[];
  apiMode?: boolean;
  busy?: boolean;
  onPosted?: () => void | Promise<void>;
}

interface DraftItem {
  key: string;
  medicineId: string;
  medicineName: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  unitPrice: number;
  mrp: number;
  matchStatus: string;
}

const DEMO_ITEMS: DraftItem[] = [
  {
    key: "ex-1",
    medicineId: "demo-1",
    medicineName: "Panadol Extra 500mg",
    batchNumber: "MF24190",
    expiryDate: "2028-01-15",
    quantity: 500,
    unitPrice: 24.5,
    mrp: 30,
    matchStatus: "EXACT_MATCH",
  },
  {
    key: "ex-2",
    medicineId: "demo-2",
    medicineName: "Risek 40mg Capsules",
    batchNumber: "MF24188",
    expiryDate: "2028-01-18",
    quantity: 300,
    unitPrice: 145,
    mrp: 180,
    matchStatus: "EXACT_MATCH",
  },
  {
    key: "ex-3",
    medicineId: "demo-3",
    medicineName: "Cetirizine 10mg Tablets",
    batchNumber: "MF24192",
    expiryDate: "2027-11-22",
    quantity: 250,
    unitPrice: 28,
    mrp: 38,
    matchStatus: "PARTIAL_MATCH",
  },
  {
    key: "ex-4",
    medicineId: "demo-4",
    medicineName: "Brufen 400mg Tablets",
    batchNumber: "MF24160",
    expiryDate: "2028-06-14",
    quantity: 750,
    unitPrice: 40,
    mrp: 50,
    matchStatus: "QUANTITY_MISMATCH",
  },
];

const STATUS_LABELS: Record<string, string> = {
  UPLOADED: "Uploaded",
  PROCESSING: "Processing",
  EXTRACTION_COMPLETED: "Extraction Complete",
  NEEDS_REVIEW: "Needs Review",
  VERIFIED: "Verified",
  STOCK_POSTED: "Stock Posted",
  FAILED: "Failed",
};

const MATCH_LABELS: Record<string, string> = {
  EXACT_MATCH: "Exact Match",
  PARTIAL_MATCH: "Partial Match",
  QUANTITY_MISMATCH: "Qty Mismatch",
  PRICE_MISMATCH: "Price Mismatch",
  NEW_MEDICINE: "New Medicine",
  UNMATCHED: "Unmatched",
};

function newLine(): DraftItem {
  return {
    key: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    medicineId: "",
    medicineName: "",
    batchNumber: "",
    expiryDate: "",
    quantity: 1,
    unitPrice: 0,
    mrp: 0,
    matchStatus: "UNMATCHED",
  };
}

function toDraft(invoice: ApiInvoice): DraftItem[] {
  return (invoice.items ?? []).map((item) => ({
    key: item.id,
    medicineId: item.medicineId ?? "",
    medicineName: item.medicineName,
    batchNumber: item.batchNumber,
    expiryDate: item.expiryDate ?? "",
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    mrp: item.mrp,
    matchStatus: item.matchStatus ?? "UNMATCHED",
  }));
}

function matchBadge(status: string) {
  const label = MATCH_LABELS[status] ?? status;
  if (status === "EXACT_MATCH") {
    return (
      <Badge
        variant="outline"
        className="border-emerald-200 bg-emerald-50 text-emerald-700 font-bold"
      >
        {label}
      </Badge>
    );
  }
  if (status === "PARTIAL_MATCH") {
    return (
      <Badge variant="outline" className="border-cyan-200 bg-cyan-50 text-cyan-800 font-bold">
        {label}
      </Badge>
    );
  }
  if (status === "QUANTITY_MISMATCH" || status === "PRICE_MISMATCH") {
    return (
      <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800 font-bold">
        {label}
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="border-purple-200 bg-purple-50 text-purple-800 font-bold">
      {label}
    </Badge>
  );
}

export function AiInvoiceUploadView({
  medicines,
  suppliers,
  apiMode = false,
  busy = false,
  onPosted,
}: AiInvoiceUploadViewProps) {
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? "");
  const [isScanning, setIsScanning] = useState(false);
  const [scanComplete, setScanComplete] = useState(false);
  const [progress, setProgress] = useState(0);
  const [items, setItems] = useState<DraftItem[]>(DEMO_ITEMS);

  const [activeInvoice, setActiveInvoice] = useState<ApiInvoice | null>(null);
  const [invoices, setInvoices] = useState<ApiInvoice[]>([]);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectableMedicines = useMemo(
    () =>
      medicines.filter(
        (medicine) => (medicine as Medicine & { isActive?: boolean }).isActive !== false,
      ),
    [medicines],
  );

  const refreshInvoices = useCallback(async () => {
    if (!apiMode) return;
    setLoadingList(true);
    try {
      setInvoices(await invoiceApi.list());
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoadingList(false);
    }
  }, [apiMode]);

  useEffect(() => {
    void refreshInvoices();
  }, [refreshInvoices]);

  useEffect(() => {
    if (!supplierId && suppliers[0]) setSupplierId(suppliers[0].id);
  }, [supplierId, suppliers]);

  const invoiceStatus = activeInvoice?.status ?? "";
  const isPosted = invoiceStatus === "STOCK_POSTED";
  const isVerified = invoiceStatus === "VERIFIED" || isPosted;

  const totalUnits = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const totalValue = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0),
    0,
  );

  const loadInvoice = useCallback(async (invoice: ApiInvoice) => {
    setActiveInvoice(invoice);
    setItems(invoice.items && invoice.items.length > 0 ? toDraft(invoice) : [newLine()]);
    setScanComplete(true);
    setProgress(100);
  }, []);

  const handleSimulateUpload = () => {
    setIsScanning(true);
    setProgress(15);
    const timer1 = setTimeout(() => setProgress(55), 400);
    const timer2 = setTimeout(() => setProgress(90), 800);
    const timer3 = setTimeout(() => {
      setProgress(100);
      setIsScanning(false);
      setScanComplete(true);
      toast.success("AI scanning complete! Extracted 4 items matching PO-2026-0184.");
    }, 1200);
    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
    };
  };

  const runProcessing = useCallback(
    async (invoice: ApiInvoice) => {
      setIsScanning(true);
      setProgress(70);
      try {
        const result = await invoiceApi.process(invoice.id);
        setWarning(result.warning ?? null);
        setProgress(100);
        await loadInvoice(result.invoice);
        toast.success(
          result.invoice.items && result.invoice.items.length > 0
            ? `Extracted ${result.invoice.items.length} invoice lines.`
            : "Document stored. Add invoice lines manually.",
        );
        await refreshInvoices();
      } catch (processError) {
        setError(errorMessage(processError));
      } finally {
        setIsScanning(false);
      }
    },
    [loadInvoice, refreshInvoices],
  );

  const handleFile = useCallback(
    async (file: File) => {
      if (!apiMode) {
        handleSimulateUpload();
        return;
      }
      if (!supplierId) {
        toast.error("Select a distributor before uploading an invoice.");
        return;
      }
      setWorking(true);
      setError(null);
      setWarning(null);
      setScanComplete(false);
      setProgress(20);
      try {
        const uploaded = await invoiceApi.upload(file, supplierId);
        setProgress(55);
        setActiveInvoice(uploaded);
        await runProcessing(uploaded);
      } catch (uploadError) {
        setError(errorMessage(uploadError));
        toast.error(errorMessage(uploadError));
      } finally {
        setWorking(false);
      }
    },
    [apiMode, supplierId, runProcessing],
  );

  const updateItem = (key: string, patch: Partial<DraftItem>) => {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  };

  const chooseMedicine = (key: string, medicineId: string) => {
    const medicine = selectableMedicines.find((entry) => entry.id === medicineId);
    updateItem(key, {
      medicineId,
      medicineName: medicine?.name ?? "",
      unitPrice: medicine?.purchasePrice ?? 0,
      mrp: medicine?.mrp ?? 0,
    });
  };

  const validateItems = (): string | null => {
    if (items.length === 0) return "Add at least one invoice line.";
    for (const item of items) {
      if (!item.medicineId) return "Every line must be matched to a catalogue medicine.";
      if (!item.batchNumber.trim()) return "Every line needs a batch number.";
      if (!item.expiryDate) return "Every line needs an expiry date.";
      if (item.quantity <= 0) return "Every line needs a positive quantity.";
    }
    return null;
  };

  const saveLines = async (): Promise<ApiInvoice | null> => {
    if (!activeInvoice) return null;
    const problem = validateItems();
    if (problem) {
      toast.error(problem);
      return null;
    }
    const updated = await invoiceApi.updateItems(activeInvoice.id, {
      supplierId: activeInvoice.supplierId ?? supplierId ?? null,
      invoiceNumber: activeInvoice.invoiceNumber || null,
      invoiceDate: activeInvoice.invoiceDate || null,
      items: items.map((item) => ({
        medicineId: item.medicineId,
        medicineName: item.medicineName,
        batchNumber: item.batchNumber,
        expiryDate: item.expiryDate,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        mrp: item.mrp,
      })),
    });
    setActiveInvoice(updated);
    setItems(updated.items && updated.items.length > 0 ? toDraft(updated) : items);
    return updated;
  };

  const handleSave = async () => {
    setWorking(true);
    setError(null);
    try {
      const updated = await saveLines();
      if (updated) {
        toast.success("Invoice lines saved for review.");
        await refreshInvoices();
      }
    } catch (saveError) {
      setError(errorMessage(saveError));
      toast.error(errorMessage(saveError));
    } finally {
      setWorking(false);
    }
  };

  const handleVerify = async () => {
    setWorking(true);
    setError(null);
    try {
      const saved = await saveLines();
      if (!saved) return;
      const verified = await invoiceApi.verify(saved.id);
      setActiveInvoice(verified);
      toast.success("Invoice verified. Stock is not posted yet.");
      await refreshInvoices();
    } catch (verifyError) {
      setError(errorMessage(verifyError));
      toast.error(errorMessage(verifyError));
    } finally {
      setWorking(false);
    }
  };

  const handlePost = async () => {
    if (!activeInvoice) return;
    setWorking(true);
    setError(null);
    try {
      let target = activeInvoice;
      if (target.status !== "VERIFIED") {
        const saved = await saveLines();
        if (!saved) return;
        target = await invoiceApi.verify(saved.id);
        setActiveInvoice(target);
      }
      const posted = await invoiceApi.post(target.id);
      setActiveInvoice(posted);
      toast.success("Invoice posted. Batches and stock movements were created.");
      await refreshInvoices();
      await onPosted?.();
    } catch (postError) {
      setError(errorMessage(postError));
      toast.error(errorMessage(postError));
    } finally {
      setWorking(false);
    }
  };

  const resumeInvoice = async (invoice: ApiInvoice) => {
    setWorking(true);
    setError(null);
    try {
      const full = await invoiceApi.get(invoice.id);
      await loadInvoice(full);
    } catch (resumeError) {
      setError(errorMessage(resumeError));
    } finally {
      setWorking(false);
    }
  };

  const disabled = working || busy;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              AI Supplier Invoice Processing
            </h1>
            <span className="rounded-full bg-cyan-50 px-2.5 py-0.5 text-[10px] font-bold text-deep-blue border border-cyan-200">
              OCR Inward Engine
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Scan PDF or image invoices received from pharma distributors, review the extracted
            lines, and post verified stock. Nothing reaches inventory without pharmacist
            verification.
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {warning && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{warning}</span>
        </div>
      )}

      {/* Uploader Box */}
      <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center shadow-2xs hover:border-brand-blue transition-colors">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-sky-soft text-brand-blue shadow-2xs">
          <UploadCloud className="size-7" />
        </div>
        <h3 className="mt-4 text-base font-bold text-slate-900">
          Upload Supplier Distributor Invoice
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Supports multi-page PDF, JPG, JPEG, and PNG invoices up to 25MB.
        </p>

        {apiMode && (
          <div className="mx-auto mt-4 max-w-sm text-left">
            <label className="block text-[10px] font-bold uppercase text-slate-500">
              Distributor
            </label>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-medium"
            >
              {suppliers.length === 0 && <option value="">No distributors registered</option>}
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button
            onClick={() => {
              if (apiMode) fileInputRef.current?.click();
              else handleSimulateUpload();
            }}
            disabled={disabled || (apiMode && !supplierId)}
            className="rounded-xl bg-brand-blue text-xs font-bold text-white hover:bg-deep-blue"
          >
            <Sparkles className="size-3.5 mr-1.5" />
            <span>
              {apiMode ? "Upload & Process Invoice" : "Process Invoice (WellSpring PO-184)"}
            </span>
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept=".pdf,.png,.jpg,.jpeg"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = "";
            }}
          />
          <Button
            variant="outline"
            type="button"
            disabled={disabled}
            onClick={() => {
              if (apiMode) fileInputRef.current?.click();
              else handleSimulateUpload();
            }}
            className="rounded-xl text-xs font-semibold text-slate-700"
          >
            Browse Local File
          </Button>
        </div>
      </div>

      {/* Progress Indicator */}
      {(isScanning || working) && (
        <div className="rounded-2xl border border-cyan-200 bg-cyan-50/60 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-deep-blue mb-2">
            <span className="flex items-center gap-2">
              <RefreshCw className="size-3.5 animate-spin text-brand-blue" />
              Scanning document and reconciling purchase-order lines…
            </span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-cyan-200/50 overflow-hidden">
            <div
              className="h-full bg-brand-blue transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Extraction Verification Results */}
      {scanComplete && (
        <div className="rounded-2xl border border-slate-200/90 bg-white shadow-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-6 py-4">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-brand-blue" />
                <h3 className="text-sm font-bold text-slate-900">
                  {apiMode
                    ? `Invoice ${activeInvoice?.invoiceNumber || activeInvoice?.id.slice(0, 8) || "draft"}`
                    : "Extracted Inward Items · WellSpring Invoice #9084"}
                </h3>
                <Badge
                  variant="outline"
                  className="border-slate-300 bg-white text-[10px] font-bold text-slate-700"
                >
                  {STATUS_LABELS[invoiceStatus] ?? (apiMode ? "Draft" : "Demo")}
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {apiMode ? (
                  <>
                    Distributor:{" "}
                    <strong className="text-slate-800">
                      {activeInvoice?.supplierName || "Unassigned"}
                    </strong>{" "}
                    · PO: {activeInvoice?.purchaseOrderNumber ?? "—"} · File:{" "}
                    {activeInvoice?.originalFilename ?? "—"}
                  </>
                ) : (
                  <>
                    PO Target: <strong className="text-slate-800">PO-2026-0184</strong> ·
                    Distributor: WellSpring Logistics
                  </>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {apiMode && !isPosted && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={disabled}
                  onClick={() => void handleSave()}
                  className="rounded-xl h-8 text-xs font-bold"
                >
                  <Database className="size-3 mr-1" /> Save Lines
                </Button>
              )}
              {apiMode && !isVerified && !isPosted && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={disabled}
                  onClick={() => void handleVerify()}
                  className="rounded-xl h-8 text-xs font-bold text-brand-blue"
                >
                  <ShieldCheck className="size-3.5 mr-1" /> Verify
                </Button>
              )}
              <Button
                size="sm"
                disabled={disabled || isPosted}
                onClick={() => void handlePost()}
                className="rounded-xl h-8 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                <Check className="size-3.5 mr-1" />
                {isPosted ? "Stock Posted" : "Post Verified Stock"}
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto p-2">
            <table className="w-full min-w-[1050px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-[10px] font-bold uppercase text-slate-500">
                  <th className="py-3 pl-4">Recognized Medicine</th>
                  <th className="py-3">Batch Number</th>
                  <th className="py-3">Expiry Date</th>
                  <th className="py-3 text-right">Invoiced Qty</th>
                  <th className="py-3 text-right">Trade Price</th>
                  <th className="py-3 text-right">MRP</th>
                  <th className="py-3 text-center">PO Match</th>
                  <th className="py-3 pr-4 text-right">Line</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {items.map((item) => (
                  <tr key={item.key} className="hover:bg-slate-50">
                    <td className="py-2 pl-4">
                      <select
                        value={item.medicineId}
                        disabled={disabled || isPosted}
                        onChange={(e) => chooseMedicine(item.key, e.target.value)}
                        className="h-8 w-56 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold"
                      >
                        <option value="">Select medicine…</option>
                        {selectableMedicines.map((medicine) => (
                          <option key={medicine.id} value={medicine.id}>
                            {medicine.name}
                          </option>
                        ))}
                      </select>
                      {item.medicineName && (
                        <p className="mt-0.5 text-[10px] text-slate-400">{item.medicineName}</p>
                      )}
                    </td>
                    <td className="py-2">
                      <Input
                        value={item.batchNumber}
                        disabled={disabled || isPosted}
                        onChange={(e) => updateItem(item.key, { batchNumber: e.target.value })}
                        className="h-8 w-28 rounded-lg font-mono text-xs"
                      />
                    </td>
                    <td className="py-2">
                      <Input
                        type="date"
                        value={item.expiryDate}
                        disabled={disabled || isPosted}
                        onChange={(e) => updateItem(item.key, { expiryDate: e.target.value })}
                        className="h-8 w-36 rounded-lg text-xs"
                      />
                    </td>
                    <td className="py-2 text-right">
                      <Input
                        type="number"
                        min="1"
                        value={item.quantity}
                        disabled={disabled || isPosted}
                        onChange={(e) => updateItem(item.key, { quantity: Number(e.target.value) })}
                        className="ml-auto h-8 w-20 rounded-lg text-right text-xs font-bold"
                      />
                    </td>
                    <td className="py-2 text-right">
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.unitPrice}
                        disabled={disabled || isPosted}
                        onChange={(e) =>
                          updateItem(item.key, { unitPrice: Number(e.target.value) })
                        }
                        className="ml-auto h-8 w-24 rounded-lg text-right text-xs"
                      />
                    </td>
                    <td className="py-2 text-right">
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.mrp}
                        disabled={disabled || isPosted}
                        onChange={(e) => updateItem(item.key, { mrp: Number(e.target.value) })}
                        className="ml-auto h-8 w-24 rounded-lg text-right text-xs"
                      />
                    </td>
                    <td className="py-2 text-center">{matchBadge(item.matchStatus)}</td>
                    <td className="py-2 pr-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={disabled || isPosted || items.length === 1}
                        onClick={() =>
                          setItems((current) => current.filter((entry) => entry.key !== item.key))
                        }
                        className="h-7 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5 text-xs text-slate-600">
            <div className="flex items-center gap-3">
              {!isPosted && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={disabled}
                  onClick={() => setItems((current) => [...current, newLine()])}
                  className="h-7 rounded-lg text-xs font-bold"
                >
                  <Plus className="size-3 mr-1" /> Add Line
                </Button>
              )}
              <span>
                Total Invoiced Lines:{" "}
                <strong className="text-slate-900">{items.length} Items</strong> · Total Inward
                Units:{" "}
                <strong className="text-slate-900">{totalUnits.toLocaleString()} Units</strong>
              </span>
            </div>
            <span>
              Net Invoice Payable:{" "}
              <strong className="text-emerald-700 font-bold text-sm">
                Rs.{" "}
                {totalValue.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </strong>
            </span>
          </div>
        </div>
      )}

      {/* Recent uploads */}
      {apiMode && (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Recent Supplier Invoices
            </h3>
            <Button
              size="sm"
              variant="ghost"
              disabled={loadingList}
              onClick={() => void refreshInvoices()}
              className="h-7 text-xs font-bold"
            >
              <RefreshCw className={`size-3 mr-1 ${loadingList ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] font-bold uppercase text-slate-400">
                  <th className="py-2.5 pl-5">Invoice</th>
                  <th className="py-2.5">Distributor</th>
                  <th className="py-2.5">File</th>
                  <th className="py-2.5">Status</th>
                  <th className="py-2.5 text-right">Total</th>
                  <th className="py-2.5 pr-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {invoices.length === 0 && !loadingList && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No supplier invoices uploaded yet.
                    </td>
                  </tr>
                )}
                {invoices.slice(0, 10).map((invoice) => (
                  <tr key={invoice.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pl-5 font-mono font-bold text-brand-blue">
                      {invoice.invoiceNumber || invoice.id.slice(0, 8)}
                    </td>
                    <td className="py-2.5">{invoice.supplierName || "—"}</td>
                    <td className="py-2.5 max-w-[220px] truncate text-slate-500">
                      {invoice.originalFilename}
                    </td>
                    <td className="py-2.5">
                      <Badge variant="outline" className="text-[10px] font-bold">
                        {STATUS_LABELS[invoice.status] ?? invoice.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-right font-bold">
                      {invoice.totalAmount != null
                        ? `Rs. ${invoice.totalAmount.toLocaleString()}`
                        : "—"}
                    </td>
                    <td className="py-2.5 pr-5 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={disabled}
                        onClick={() => void resumeInvoice(invoice)}
                        className="h-7 text-xs font-bold text-brand-blue"
                      >
                        Open
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
