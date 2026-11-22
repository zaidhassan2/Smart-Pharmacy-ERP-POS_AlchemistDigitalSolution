import { useState } from "react";
import {
  UploadCloud,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Database,
  Check,
  RefreshCw,
  Edit2,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

interface ExtractedItem {
  id: string;
  medicineName: string;
  category: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  tradePrice: number;
  mrp: number;
  matchStatus: "Exact Match" | "Partial Match" | "Quantity Mismatch" | "New Medicine";
  matchedPo: string;
}

export function AiInvoiceUploadView() {
  const [fileUploaded, setFileUploaded] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanComplete, setScanComplete] = useState(false);
  const [progress, setProgress] = useState(0);

  const [items, setItems] = useState<ExtractedItem[]>([
    {
      id: "ex-1",
      medicineName: "Panadol Extra 500mg",
      category: "Tablets",
      batchNumber: "MF24190",
      expiryDate: "15 Jan 2028",
      quantity: 500,
      tradePrice: 24.5,
      mrp: 30.0,
      matchStatus: "Exact Match",
      matchedPo: "PO-2026-0184",
    },
    {
      id: "ex-2",
      medicineName: "Risek 40mg Capsules",
      category: "Capsules",
      batchNumber: "MF24188",
      expiryDate: "18 Jan 2028",
      quantity: 300,
      tradePrice: 145.0,
      mrp: 180.0,
      matchStatus: "Exact Match",
      matchedPo: "PO-2026-0184",
    },
    {
      id: "ex-3",
      medicineName: "Cetirizine 10mg Tablets",
      category: "Tablets",
      batchNumber: "MF24192",
      expiryDate: "22 Nov 2027",
      quantity: 250,
      tradePrice: 28.0,
      mrp: 38.0,
      matchStatus: "Partial Match",
      matchedPo: "PO-2026-0184",
    },
    {
      id: "ex-4",
      medicineName: "Brufen 400mg Tablets",
      category: "Tablets",
      batchNumber: "MF24160",
      expiryDate: "14 Jun 2028",
      quantity: 750,
      tradePrice: 40.0,
      mrp: 50.0,
      matchStatus: "Quantity Mismatch",
      matchedPo: "PO-2026-0184",
    },
  ]);

  const handleSimulateUpload = () => {
    setFileUploaded(true);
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

  const handleConfirmInward = () => {
    toast.success("All 4 reconciled medicines have been confirmed and added to active inventory.");
  };

  const matchBadge = (status: ExtractedItem["matchStatus"]) => {
    switch (status) {
      case "Exact Match":
        return (
          <Badge
            variant="outline"
            className="border-emerald-200 bg-emerald-50 text-emerald-700 font-bold"
          >
            Exact Match
          </Badge>
        );
      case "Partial Match":
        return (
          <Badge variant="outline" className="border-cyan-200 bg-cyan-50 text-cyan-800 font-bold">
            Partial Match
          </Badge>
        );
      case "Quantity Mismatch":
        return (
          <Badge
            variant="outline"
            className="border-amber-200 bg-amber-50 text-amber-800 font-bold"
          >
            Qty Mismatch (750 vs 800)
          </Badge>
        );
      default:
        return (
          <Badge
            variant="outline"
            className="border-purple-200 bg-purple-50 text-purple-800 font-bold"
          >
            New Medicine
          </Badge>
        );
    }
  };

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
            Scan PDF or image invoices received from pharma distributors, parse line
            items, and reconcile against purchase orders.
          </p>
        </div>
      </div>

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

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button
            onClick={handleSimulateUpload}
            className="rounded-xl bg-brand-blue text-xs font-bold text-white hover:bg-deep-blue"
          >
            <Sparkles className="size-3.5 mr-1.5" />
            <span>Process Invoice (WellSpring PO-184)</span>
          </Button>
          <label className="cursor-pointer">
            <input
              type="file"
              className="hidden"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={handleSimulateUpload}
            />
            <Button
              variant="outline"
              type="button"
              className="rounded-xl text-xs font-semibold text-slate-700"
            >
              Browse Local File
            </Button>
          </label>
        </div>
      </div>

      {/* Progress Indicator */}
      {isScanning && (
        <div className="rounded-2xl border border-cyan-200 bg-cyan-50/60 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-deep-blue mb-2">
            <span className="flex items-center gap-2">
              <RefreshCw className="size-3.5 animate-spin text-brand-blue" />
              Scanning document with optical text recognition and reconciling PO-2026-0184...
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
          <div className="flex flex-wrap items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-brand-blue" />
                <h3 className="text-sm font-bold text-slate-900">
                  Extracted Inward Items · WellSpring Invoice #9084
                </h3>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                PO Target: <strong className="text-slate-800">PO-2026-0184</strong> · Distributor:
                WellSpring Logistics
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleSimulateUpload}
                className="rounded-xl h-8 text-xs font-bold"
              >
                <RefreshCw className="size-3 mr-1" /> Re-Scan
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmInward}
                className="rounded-xl h-8 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                <Check className="size-3.5 mr-1" /> Confirm & Inward to Inventory
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto p-2">
            <table className="w-full min-w-[850px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-[10px] font-bold uppercase text-slate-500">
                  <th className="py-3 pl-4">Recognized Medicine</th>
                  <th className="py-3">Category</th>
                  <th className="py-3">Batch Number</th>
                  <th className="py-3">Expiry Date</th>
                  <th className="py-3 text-right">Invoiced Qty</th>
                  <th className="py-3 text-right">Trade Price (PKR)</th>
                  <th className="py-3 text-right">MRP (PKR)</th>
                  <th className="py-3 text-center">PO Match Status</th>
                  <th className="py-3 pr-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {items.map((it) => (
                  <tr key={it.id} className="hover:bg-slate-50">
                    <td className="py-3 pl-4 font-bold text-slate-900">{it.medicineName}</td>
                    <td className="py-3">{it.category}</td>
                    <td className="py-3 font-mono font-semibold text-brand-blue">
                      {it.batchNumber}
                    </td>
                    <td className="py-3">{it.expiryDate}</td>
                    <td className="py-3 text-right font-bold text-slate-900">
                      {it.quantity} units
                    </td>
                    <td className="py-3 text-right">Rs. {it.tradePrice.toFixed(2)}</td>
                    <td className="py-3 text-right font-semibold text-slate-900">
                      Rs. {it.mrp.toFixed(2)}
                    </td>
                    <td className="py-3 text-center">{matchBadge(it.matchStatus)}</td>
                    <td className="py-3 pr-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs font-semibold text-slate-500 hover:text-brand-blue"
                        onClick={() => toast.info(`Editing ${it.medicineName}`)}
                      >
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5 text-xs text-slate-600">
            <span>
              Total Invoiced Lines: <strong className="text-slate-900">4 Items</strong> · Total
              Inward Units: <strong className="text-slate-900">1,800 Units</strong>
            </span>
            <span>
              Net Invoice Payable:{" "}
              <strong className="text-emerald-700 font-bold text-sm">Rs. 92,750</strong>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
