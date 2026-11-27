import { useCallback, useEffect, useRef, useState } from "react";
import {
  Barcode,
  Camera,
  CameraOff,
  CheckCircle2,
  Flashlight,
  FlashlightOff,
  History,
  ImageUp,
  Keyboard,
  Loader2,
  ScanLine,
  SwitchCamera,
  TriangleAlert,
} from "lucide-react";
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  scannerApi,
  type ScannerHistoryEvent,
  type ScannerLookupResult,
} from "@/lib/api-endpoints";
import { ApiError, errorMessage } from "@/lib/api-client";
import { decodeImageWithRetries, ocrExtractFields } from "@/lib/barcode-image";
import type { CategoryInfo, Supplier } from "@/types/pharmacy";

type Phase = "scan" | "form" | "done";

interface FormState {
  // Product
  name: string;
  genericFormula: string;
  categoryId: string;
  brandName: string;
  manufacturer: string;
  barcode: string;
  gtin: string;
  strength: string;
  activeIngredient: string;
  registrationNumber: string;
  dosage: string;
  packSize: string;
  description: string;
  // Batch / receipt
  batchNumber: string;
  mfgDate: string;
  expiryDate: string;
  quantity: string;
  purchasePrice: string;
  mrp: string;
  serialNumber: string;
  location: string;
  supplierId: string;
}

const EMPTY_FORM: FormState = {
  name: "",
  genericFormula: "",
  categoryId: "",
  brandName: "",
  manufacturer: "",
  barcode: "",
  gtin: "",
  strength: "",
  activeIngredient: "",
  registrationNumber: "",
  dosage: "",
  packSize: "",
  description: "",
  batchNumber: "",
  mfgDate: "",
  expiryDate: "",
  quantity: "",
  purchasePrice: "",
  mrp: "",
  serialNumber: "",
  location: "",
  supplierId: "",
};

interface MedicineScannerViewProps {
  apiMode: boolean;
  categories: CategoryInfo[];
  suppliers: Supplier[];
  onStockAdded?: () => void;
}

export function MedicineScannerView({
  apiMode,
  categories,
  suppliers,
  onStockAdded,
}: MedicineScannerViewProps) {
  const [phase, setPhase] = useState<Phase>("scan");
  const [lookup, setLookup] = useState<ScannerLookupResult | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [medicineId, setMedicineId] = useState<string | undefined>(undefined);
  const [isNewMedicine, setIsNewMedicine] = useState(true);
  const [autoFields, setAutoFields] = useState<Set<keyof FormState>>(new Set());
  const [busy, setBusy] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [activeCamera, setActiveCamera] = useState<string | undefined>(undefined);
  const [scanning, setScanning] = useState(false);
  const [history, setHistory] = useState<ScannerHistoryEvent[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [detections, setDetections] = useState<Array<{
    text: string;
    format?: string | undefined;
  }> | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [unverified, setUnverified] = useState<Set<keyof FormState>>(new Set());

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const lastDecodeRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadHistory = useCallback(async () => {
    if (!apiMode) return;
    try {
      const result = await scannerApi.history(50);
      setHistory(result.events);
    } catch {
      // History is best-effort.
    }
  }, [apiMode]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  // -------------------------------------------------------------------------
  // Camera lifecycle
  // -------------------------------------------------------------------------

  const stopCamera = useCallback(() => {
    if (collectRef.current.timer !== null) {
      clearTimeout(collectRef.current.timer);
      collectRef.current.timer = null;
    }
    collectRef.current.map.clear();
    setDetections(null);
    controlsRef.current?.stop();
    controlsRef.current = null;
    setScanning(false);
    setTorchOn(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  // Multi-detection collection: gather unique decodes for a short window so
  // the admin can pick the right symbol when several barcodes are in frame.
  const collectRef = useRef<{
    map: Map<string, { format?: string | undefined }>;
    timer: ReturnType<typeof setTimeout> | null;
  }>({ map: new Map(), timer: null });

  const finishCollection = () => {
    const entries = [...collectRef.current.map.entries()];
    collectRef.current.map.clear();
    collectRef.current.timer = null;
    stopCamera();
    if (entries.length === 0) return;
    if (entries.length === 1) {
      const [text, meta] = entries[0]!;
      void handleDecoded(text, meta.format);
      return;
    }
    setDetections(entries.map(([text, meta]) => ({ text, format: meta.format })));
  };

  const collectDetection = (text: string, format?: string) => {
    if (!collectRef.current.map.has(text)) {
      collectRef.current.map.set(text, { format });
    }
    if (collectRef.current.timer === null) {
      collectRef.current.timer = setTimeout(finishCollection, 1600);
    }
  };

  const toggleTorch = async () => {
    const track = (videoRef.current?.srcObject as MediaStream | null)?.getVideoTracks?.()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torchOn } as MediaTrackConstraintSet] });
      setTorchOn((v) => !v);
    } catch {
      setTorchSupported(false);
    }
  };

  const startCamera = useCallback(
    async (deviceId?: string) => {
      if (!apiMode) return;
      setCameraError(null);
      stopCamera();
      const video = videoRef.current;
      if (!video) return;
      try {
        const reader = readerRef.current ?? new BrowserMultiFormatReader();
        readerRef.current = reader;
        const devices = await BrowserMultiFormatReader.listVideoInputDevices();
        setCameras(devices);
        const chosen = deviceId ?? devices[0]?.deviceId;
        setActiveCamera(chosen);
        const controls = await reader.decodeFromVideoDevice(chosen, video, (result) => {
          if (!result) return;
          const text = result.getText();
          const format = result.getBarcodeFormat()?.toString() ?? undefined;
          const now = Date.now();
          // Debounce: ignore the same barcode while it stays in frame.
          if (lastDecodeRef.current.text === text && now - lastDecodeRef.current.at < 4000) {
            return;
          }
          lastDecodeRef.current = { text, at: now };
          collectDetection(text, format);
        });
        controlsRef.current = controls;
        setScanning(true);

        // Best-effort continuous autofocus + torch capability detection.
        const track = (video.srcObject as MediaStream | null)?.getVideoTracks?.()[0];
        if (track) {
          track
            .applyConstraints({
              advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet],
            })
            .catch(() => undefined);
          const caps = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
          setTorchSupported(Boolean(caps.torch));
        }
      } catch (error) {
        const name = error instanceof Error ? error.name : "";
        if (name === "NotAllowedError" || name === "SecurityError") {
          setCameraError(
            "Camera permission denied. Allow camera access or upload an image instead.",
          );
        } else if (name === "NotFoundError" || name === "OverconstrainedError") {
          setCameraError("No camera found on this device.");
        } else {
          setCameraError("Camera unavailable. You can upload an image or enter details manually.");
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [apiMode, stopCamera],
  );

  const handleDecoded = useCallback(async (text: string, format?: string) => {
    setBusy(true);
    try {
      const result = await scannerApi.lookup(text, format);
      setLookup(result);
      applyLookupToForm(result);
      setPhase("form");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }, []);

  const handleUpload = useCallback(
    async (file: File) => {
      setBusy(true);
      try {
        const reader = readerRef.current ?? new BrowserMultiFormatReader();
        readerRef.current = reader;
        const result = await decodeImageWithRetries(reader, file);
        if (result) {
          await handleDecoded(result.getText(), result.getBarcodeFormat()?.toString());
          return;
        }
        // Barcode decoding failed — fall back to OCR extraction.
        setOcrBusy(true);
        try {
          const ocr = await ocrExtractFields(file);
          applyOcrToForm(ocr);
          toast.info(
            ocr.gtinCandidates.length > 0 || ocr.name
              ? "Barcode not found — OCR extracted text below. Verify every field before saving."
              : "No barcode or readable text found. Enter details manually.",
          );
        } catch {
          toast.error(
            "No barcode could be decoded and OCR failed. Try a clearer photo or enter details manually.",
          );
        } finally {
          setOcrBusy(false);
        }
      } catch {
        toast.error("Could not process that image.");
      } finally {
        setBusy(false);
      }
    },
    [handleDecoded],
  );

  // -------------------------------------------------------------------------
  // Form population
  // -------------------------------------------------------------------------

  const applyLookupToForm = (result: ScannerLookupResult) => {
    const next: FormState = { ...EMPTY_FORM };
    const auto = new Set<keyof FormState>();
    const p = result.parsed;

    // GS1-extracted values always populate when present.
    if (p.gtin) {
      next.gtin = p.gtin;
      next.barcode = p.gtin;
      auto.add("gtin");
      auto.add("barcode");
    }
    if (p.batch) {
      next.batchNumber = p.batch;
      auto.add("batchNumber");
    }
    if (p.expiryDate?.iso) {
      next.expiryDate = p.expiryDate.iso;
      auto.add("expiryDate");
    }
    if (p.productionDate?.iso) {
      next.mfgDate = p.productionDate.iso;
      auto.add("mfgDate");
    }
    if (p.bestBefore?.iso && !next.expiryDate) {
      next.expiryDate = p.bestBefore.iso;
      auto.add("expiryDate");
    }
    if (p.serial) {
      next.serialNumber = p.serial;
      auto.add("serialNumber");
    }

    if (result.match.type === "existing") {
      const m = result.match.medicine;
      setMedicineId(m.id);
      setIsNewMedicine(false);
      next.name = m.name ?? "";
      next.genericFormula = m.genericFormula ?? "";
      next.categoryId = m.categoryId ?? "";
      next.brandName = m.brandName ?? "";
      next.manufacturer = m.manufacturer ?? "";
      next.barcode = m.barcode || next.barcode;
      next.dosage = m.dosage ?? "";
      next.packSize = m.packSize ?? "";
      next.description = m.description ?? "";
      for (const key of [
        "name",
        "genericFormula",
        "categoryId",
        "brandName",
        "manufacturer",
        "dosage",
        "packSize",
        "description",
      ] as const) {
        if (next[key]) auto.add(key);
      }
    } else {
      setMedicineId(undefined);
      setIsNewMedicine(true);
      if (result.match.type === "external") {
        const product = result.match.product;
        if (product.name) {
          next.name = product.name;
          auto.add("name");
        }
        if (product.genericName) {
          next.genericFormula = product.genericName;
          auto.add("genericFormula");
        }
        if (product.brand) {
          next.brandName = product.brand;
          auto.add("brandName");
        }
        if (product.activeIngredient) {
          next.activeIngredient = product.activeIngredient;
          auto.add("activeIngredient");
        }
        if (product.manufacturer) {
          next.manufacturer = product.manufacturer;
          auto.add("manufacturer");
        }
        if (product.packSize) {
          next.packSize = product.packSize;
          auto.add("packSize");
        }
        if (product.strength) {
          next.strength = product.strength;
          auto.add("strength");
        }
        if (product.description) {
          next.description = product.description;
          auto.add("description");
        }
        if (product.registrationNumber) {
          next.registrationNumber = product.registrationNumber;
          auto.add("registrationNumber");
        }
      }
    }

    setForm(next);
    setAutoFields(auto);
    setUnverified(new Set());
  };

  // OCR fallback: prefill the form but mark every value as unverified.
  const applyOcrToForm = (ocr: {
    gtinCandidates: string[];
    name?: string | undefined;
    batch?: string | undefined;
    mfgDate?: string | undefined;
    expiryDate?: string | undefined;
    serial?: string | undefined;
    mrp?: string | undefined;
  }) => {
    const next: FormState = { ...EMPTY_FORM };
    const ocrFields = new Set<keyof FormState>();
    const gtin = ocr.gtinCandidates.find((v) => [8, 12, 13, 14].includes(v.length));
    if (gtin) {
      next.gtin = gtin;
      next.barcode = gtin;
      ocrFields.add("gtin");
      ocrFields.add("barcode");
    }
    if (ocr.name) {
      next.name = ocr.name;
      ocrFields.add("name");
    }
    if (ocr.batch) {
      next.batchNumber = ocr.batch;
      ocrFields.add("batchNumber");
    }
    if (ocr.mfgDate) {
      next.mfgDate = ocr.mfgDate;
      ocrFields.add("mfgDate");
    }
    if (ocr.expiryDate) {
      next.expiryDate = ocr.expiryDate;
      ocrFields.add("expiryDate");
    }
    if (ocr.serial) {
      next.serialNumber = ocr.serial;
      ocrFields.add("serialNumber");
    }
    if (ocr.mrp) {
      next.mrp = ocr.mrp;
      ocrFields.add("mrp");
    }
    setForm(next);
    setAutoFields(new Set());
    setUnverified(ocrFields);
    setLookup(null);
    setMedicineId(undefined);
    setIsNewMedicine(true);
    setPhase("form");
  };

  const startManualEntry = () => {
    setLookup(null);
    setForm(EMPTY_FORM);
    setAutoFields(new Set());
    setUnverified(new Set());
    setMedicineId(undefined);
    setIsNewMedicine(true);
    setPhase("form");
  };

  const resetToScan = () => {
    setPhase("scan");
    setLookup(null);
    setForm(EMPTY_FORM);
    setAutoFields(new Set());
    setUnverified(new Set());
    setMedicineId(undefined);
    setIsNewMedicine(true);
    void loadHistory();
  };

  // -------------------------------------------------------------------------
  // Submit
  // -------------------------------------------------------------------------

  const missingRequired: string[] = [];
  if (isNewMedicine) {
    if (!form.name.trim()) missingRequired.push("Medicine name");
    if (!form.genericFormula.trim()) missingRequired.push("Generic formula");
    if (!form.categoryId) missingRequired.push("Category");
  }
  if (!form.batchNumber.trim()) missingRequired.push("Batch number");
  if (!form.expiryDate) missingRequired.push("Expiry date");
  if (!form.quantity || Number(form.quantity) <= 0) missingRequired.push("Quantity");
  if (form.purchasePrice === "" || Number(form.purchasePrice) < 0)
    missingRequired.push("Purchase price");
  if (form.mrp === "" || Number(form.mrp) < 0) missingRequired.push("MRP");

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const fieldClass = (key: keyof FormState, required = false) => {
    const empty = typeof form[key] === "string" ? !(form[key] as string).trim() : false;
    const base = "h-9 text-xs rounded-xl";
    if (required && empty) return `${base} border-red-300 focus-visible:ring-red-400`;
    if (unverified.has(key) && !empty) return `${base} border-amber-300 bg-amber-50/70`;
    if (autoFields.has(key) && !empty) return `${base} border-emerald-300 bg-emerald-50/60`;
    return base;
  };

  const autoBadge = (key: keyof FormState) => {
    if (unverified.has(key) && form[key]) {
      return (
        <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 uppercase">
          ocr
        </span>
      );
    }
    return autoFields.has(key) && form[key] ? (
      <span className="ml-1 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 uppercase">
        auto
      </span>
    ) : null;
  };

  const handleConfirm = async () => {
    if (missingRequired.length > 0) {
      toast.error(`Missing required fields: ${missingRequired.join(", ")}`);
      return;
    }
    setBusy(true);
    try {
      await scannerApi.confirm({
        scanEventId: lookup?.scanEventId,
        medicineId: isNewMedicine ? undefined : medicineId,
        medicine: isNewMedicine
          ? {
              name: form.name.trim(),
              genericFormula: form.genericFormula.trim(),
              categoryId: form.categoryId,
              brandName: form.brandName || undefined,
              manufacturer: form.manufacturer || undefined,
              barcode: form.barcode || undefined,
              gtin: form.gtin || undefined,
              strength: form.strength || undefined,
              activeIngredient: form.activeIngredient || undefined,
              registrationNumber: form.registrationNumber || undefined,
              description: form.description || undefined,
              dosage: form.dosage || undefined,
              packSize: form.packSize || undefined,
              defaultPurchasePrice: form.purchasePrice ? Number(form.purchasePrice) : undefined,
              defaultMrp: form.mrp ? Number(form.mrp) : undefined,
            }
          : undefined,
        supplierId: form.supplierId || undefined,
        batch: {
          batchNumber: form.batchNumber.trim(),
          mfgDate: form.mfgDate || undefined,
          expiryDate: form.expiryDate,
          quantity: Number(form.quantity),
          purchasePrice: Number(form.purchasePrice),
          mrp: Number(form.mrp),
          serialNumber: form.serialNumber || undefined,
          location: form.location || undefined,
        },
      });
      toast.success("Stock batch received successfully.");
      setPhase("done");
      onStockAdded?.();
      void loadHistory();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        toast.error(errorMessage(error));
      } else {
        toast.error(errorMessage(error));
      }
    } finally {
      setBusy(false);
    }
  };

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  if (!apiMode) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        The Medicine Scanner requires the backend API to be configured.
      </div>
    );
  }

  const parsed = lookup?.parsed;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <ScanLine className="size-5 text-brand-blue" /> Medicine Scanner
          </h2>
          <p className="text-xs text-slate-500">
            Scan a medicine barcode or GS1 DataMatrix to pre-fill inventory entry.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="rounded-xl text-xs"
          onClick={() => setShowHistory((v) => !v)}
        >
          <History className="mr-1.5 size-3.5" />
          {showHistory ? "Hide History" : "Scan History"}
        </Button>
      </div>

      {/* Multiple detections — let the admin pick the right symbol */}
      {detections && phase === "scan" && (
        <div className="rounded-2xl border border-cyan-200 bg-cyan-50/60 p-4">
          <p className="mb-2 text-xs font-bold text-cyan-900">
            Multiple barcodes detected — select the correct one:
          </p>
          <div className="flex flex-col gap-2">
            {detections.map((d) => (
              <button
                key={d.text}
                type="button"
                onClick={() => {
                  setDetections(null);
                  void handleDecoded(d.text, d.format);
                }}
                className="flex items-center justify-between rounded-xl border border-cyan-200 bg-white px-3 py-2 text-left text-xs hover:border-cyan-400"
              >
                <span className="font-mono text-slate-700 break-all">{d.text}</span>
                <Badge variant="secondary" className="ml-2 shrink-0 text-[10px]">
                  {d.format ?? "CODE"}
                </Badge>
              </button>
            ))}
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="mt-2 text-xs"
            onClick={() => {
              setDetections(null);
              void startCamera();
            }}
          >
            Resume scanning
          </Button>
        </div>
      )}

      {/* State A — scanning */}
      {phase === "scan" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="relative overflow-hidden rounded-xl bg-slate-950 aspect-[4/3]">
              <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
              {!scanning && !cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-400">
                  <Camera className="size-8" />
                  <span className="text-xs">Camera is off</span>
                </div>
              )}
              {scanning && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-40 w-64 rounded-lg border-2 border-cyan-400/80 shadow-[0_0_0_9999px_rgba(2,6,23,0.45)]" />
                </div>
              )}
              {busy && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60">
                  <Loader2 className="size-6 animate-spin text-cyan-300" />
                </div>
              )}
            </div>

            {cameraError && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                {cameraError}
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {!scanning ? (
                <Button size="sm" className="rounded-xl text-xs" onClick={() => void startCamera()}>
                  <Camera className="mr-1.5 size-3.5" /> Start Camera
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-xl text-xs"
                  onClick={stopCamera}
                >
                  <CameraOff className="mr-1.5 size-3.5" /> Stop
                </Button>
              )}
              {cameras.length > 1 && (
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-xl text-xs"
                  onClick={() => {
                    const idx = cameras.findIndex((c) => c.deviceId === activeCamera);
                    void startCamera(cameras[(idx + 1) % cameras.length]?.deviceId);
                  }}
                >
                  <SwitchCamera className="mr-1.5 size-3.5" /> Switch Camera
                </Button>
              )}
              {torchSupported && (
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-xl text-xs"
                  onClick={() => void toggleTorch()}
                >
                  {torchOn ? (
                    <FlashlightOff className="mr-1.5 size-3.5" />
                  ) : (
                    <Flashlight className="mr-1.5 size-3.5" />
                  )}
                  {torchOn ? "Torch Off" : "Torch"}
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                className="rounded-xl text-xs"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy || ocrBusy}
              >
                {ocrBusy ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <ImageUp className="mr-1.5 size-3.5" />
                )}
                {ocrBusy ? "Reading text…" : "Upload Image"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="rounded-xl text-xs"
                onClick={startManualEntry}
              >
                <Keyboard className="mr-1.5 size-3.5" /> Manual Entry
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUpload(file);
                  e.target.value = "";
                }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-500">
            <p className="mb-2 font-semibold text-slate-700">Supported formats</p>
            <div className="flex flex-wrap gap-1.5">
              {[
                "GS1 DataMatrix",
                "QR Code",
                "EAN-13",
                "EAN-8",
                "UPC-A",
                "UPC-E",
                "Code 128",
                "GS1-128",
              ].map((f) => (
                <Badge key={f} variant="secondary" className="text-[10px]">
                  {f}
                </Badge>
              ))}
            </div>
            <p className="mt-3 leading-relaxed">
              Point the camera at the medicine packaging. GS1 barcodes automatically provide batch,
              expiry and serial data when present. Quantity and prices are always entered manually.
            </p>
          </div>
        </div>
      )}

      {/* State B/C — parsed + identified info banner */}
      {(phase === "form" || phase === "done") && parsed && phase === "form" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="outline" className="font-mono">
              {parsed.symbology ?? parsed.kind}
            </Badge>
            <span className="font-mono text-slate-500 break-all">{parsed.raw}</span>
            {parsed.gtin && <Badge variant="secondary">GTIN {parsed.gtin}</Badge>}
            {parsed.batch && <Badge variant="secondary">Batch {parsed.batch}</Badge>}
            {parsed.expiryDate && <Badge variant="secondary">Exp {parsed.expiryDate.iso}</Badge>}
            {parsed.serial && <Badge variant="secondary">S/N {parsed.serial}</Badge>}
            {lookup?.match.type === "existing" && (
              <Badge className="bg-emerald-600">Existing product</Badge>
            )}
            {lookup?.match.type === "external" && (
              <Badge className="bg-sky-600">External lookup ({lookup.match.source})</Badge>
            )}
            {lookup?.match.type === "none" && (
              <Badge variant="outline" className="text-amber-700 border-amber-300">
                Not identified — complete manually
              </Badge>
            )}
          </div>
          <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-slate-400">
            {parsed.kind === "GS1"
              ? "GS1 barcode decoded — application identifiers extracted"
              : parsed.kind === "GTIN"
                ? "1D barcode decoded — GTIN check-digit verified"
                : parsed.kind === "URL"
                  ? "QR decoded — URL payload (never opened automatically)"
                  : "Barcode decoded — unrecognised payload"}
            {parsed.gtinCheckDigitValid === false && " · check digit invalid"}
          </p>
          {parsed.warnings.length > 0 && (
            <p className="mt-1 text-[11px] text-amber-700">{parsed.warnings[0]}</p>
          )}
        </div>
      )}

      {/* State D — smart entry form */}
      {phase === "form" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              {isNewMedicine ? "New Medicine" : "Existing Medicine"} — Stock Batch
            </h3>
            <Button variant="ghost" size="sm" className="text-xs" onClick={resetToScan}>
              ← New scan
            </Button>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Product info */}
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                Product Information
              </p>
              {!isNewMedicine && (
                <p className="rounded-lg bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800">
                  Matched existing product — a new batch will be added. Product details are not
                  overwritten.
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs">Medicine Name *</Label>
                  <Input
                    className={fieldClass("name", true)}
                    value={form.name}
                    onChange={(e) => set("name", e.target.value)}
                    placeholder="e.g. Amoxicillin 500mg Capsules"
                  />
                  {autoBadge("name")}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Generic Formula *</Label>
                  <Input
                    className={fieldClass("genericFormula", true)}
                    value={form.genericFormula}
                    onChange={(e) => set("genericFormula", e.target.value)}
                    placeholder="e.g. Amoxicillin"
                  />
                  {autoBadge("genericFormula")}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Category *</Label>
                  <select
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs"
                    value={form.categoryId}
                    onChange={(e) => set("categoryId", e.target.value)}
                  >
                    <option value="">Select category…</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Brand Name</Label>
                  <Input
                    className={fieldClass("brandName")}
                    value={form.brandName}
                    onChange={(e) => set("brandName", e.target.value)}
                  />
                  {autoBadge("brandName")}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Manufacturer</Label>
                  <Input
                    className={fieldClass("manufacturer")}
                    value={form.manufacturer}
                    onChange={(e) => set("manufacturer", e.target.value)}
                  />
                  {autoBadge("manufacturer")}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Strength</Label>
                  <Input
                    className={fieldClass("strength")}
                    value={form.strength}
                    onChange={(e) => set("strength", e.target.value)}
                    placeholder="e.g. 500mg"
                  />
                  {autoBadge("strength")}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Dosage Form</Label>
                  <Input
                    className={fieldClass("dosage")}
                    value={form.dosage}
                    onChange={(e) => set("dosage", e.target.value)}
                    placeholder="e.g. Tablets"
                  />
                  {autoBadge("dosage")}
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs">Active Ingredient</Label>
                  <Input
                    className={fieldClass("activeIngredient")}
                    value={form.activeIngredient}
                    onChange={(e) => set("activeIngredient", e.target.value)}
                  />
                  {autoBadge("activeIngredient")}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Barcode / GTIN</Label>
                  <Input
                    className={fieldClass("barcode")}
                    value={form.barcode}
                    onChange={(e) => set("barcode", e.target.value)}
                  />
                  {autoBadge("barcode")}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">GTIN (14)</Label>
                  <Input
                    className={fieldClass("gtin")}
                    value={form.gtin}
                    onChange={(e) => set("gtin", e.target.value)}
                  />
                  {autoBadge("gtin")}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Pack Size</Label>
                  <Input
                    className={fieldClass("packSize")}
                    value={form.packSize}
                    onChange={(e) => set("packSize", e.target.value)}
                    placeholder="e.g. 21 capsules"
                  />
                  {autoBadge("packSize")}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Registration No.</Label>
                  <Input
                    className={fieldClass("registrationNumber")}
                    value={form.registrationNumber}
                    onChange={(e) => set("registrationNumber", e.target.value)}
                  />
                  {autoBadge("registrationNumber")}
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs">Description</Label>
                  <Input
                    className={fieldClass("description")}
                    value={form.description}
                    onChange={(e) => set("description", e.target.value)}
                  />
                  {autoBadge("description")}
                </div>
              </div>
            </div>

            {/* Batch / receipt info */}
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                Batch &amp; Receipt Information
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Batch / Lot Number *</Label>
                  <Input
                    className={fieldClass("batchNumber", true)}
                    value={form.batchNumber}
                    onChange={(e) => set("batchNumber", e.target.value)}
                  />
                  {autoBadge("batchNumber")}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Serial Number</Label>
                  <Input
                    className={fieldClass("serialNumber")}
                    value={form.serialNumber}
                    onChange={(e) => set("serialNumber", e.target.value)}
                  />
                  {autoBadge("serialNumber")}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Manufacturing Date</Label>
                  <Input
                    type="date"
                    className={fieldClass("mfgDate")}
                    value={form.mfgDate}
                    onChange={(e) => set("mfgDate", e.target.value)}
                  />
                  {autoBadge("mfgDate")}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Expiry Date *</Label>
                  <Input
                    type="date"
                    className={fieldClass("expiryDate", true)}
                    value={form.expiryDate}
                    onChange={(e) => set("expiryDate", e.target.value)}
                  />
                  {autoBadge("expiryDate")}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Quantity Received *</Label>
                  <Input
                    type="number"
                    min={1}
                    className={fieldClass("quantity", true)}
                    value={form.quantity}
                    onChange={(e) => set("quantity", e.target.value)}
                    placeholder="Always manual"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Supplier</Label>
                  <select
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs"
                    value={form.supplierId}
                    onChange={(e) => set("supplierId", e.target.value)}
                  >
                    <option value="">No supplier</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Purchase Price *</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    className={fieldClass("purchasePrice", true)}
                    value={form.purchasePrice}
                    onChange={(e) => set("purchasePrice", e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">MRP *</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    className={fieldClass("mrp", true)}
                    value={form.mrp}
                    onChange={(e) => set("mrp", e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Location</Label>
                  <Input
                    className={fieldClass("location")}
                    value={form.location}
                    onChange={(e) => set("location", e.target.value)}
                    placeholder="e.g. Rack A1"
                  />
                </div>
              </div>

              {missingRequired.length > 0 && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-[11px] text-red-700">
                  Missing required: {missingRequired.join(", ")}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <Button
                  className="flex-1 rounded-xl text-xs"
                  onClick={() => void handleConfirm()}
                  disabled={busy}
                >
                  {busy ? (
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="mr-1.5 size-4" />
                  )}
                  Review &amp; Receive Stock
                </Button>
                <Button
                  variant="outline"
                  className="rounded-xl text-xs"
                  onClick={resetToScan}
                  disabled={busy}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* State E — success */}
      {phase === "done" && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center">
          <CheckCircle2 className="mx-auto size-10 text-emerald-600" />
          <h3 className="mt-3 text-base font-bold text-emerald-900">Stock received</h3>
          <p className="mt-1 text-xs text-emerald-700">
            Batch <span className="font-mono font-semibold">{form.batchNumber}</span> was added to
            inventory with a purchase-receipt stock movement.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button size="sm" className="rounded-xl text-xs" onClick={resetToScan}>
              <Barcode className="mr-1.5 size-3.5" /> Scan Another
            </Button>
          </div>
        </div>
      )}

      {/* Scan history */}
      {showHistory && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Recent Scans</h3>
          {history.length === 0 ? (
            <p className="text-xs text-slate-400">No scans yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-400">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Payload</th>
                    <th className="py-2 pr-3">GTIN</th>
                    <th className="py-2 pr-3">Product</th>
                    <th className="py-2 pr-3">Source</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((event) => (
                    <tr key={event.id} className="border-b border-slate-50">
                      <td className="py-2 pr-3 whitespace-nowrap text-slate-500">
                        {new Date(event.createdAt).toLocaleString()}
                      </td>
                      <td className="max-w-[180px] truncate py-2 pr-3 font-mono text-slate-600">
                        {event.rawPayload}
                      </td>
                      <td className="py-2 pr-3 font-mono">{event.gtin ?? "—"}</td>
                      <td className="py-2 pr-3">
                        {event.medicine?.name ?? event.matchedMedicine?.name ?? "—"}
                      </td>
                      <td className="py-2 pr-3 text-slate-500">{event.lookupSource ?? "—"}</td>
                      <td className="py-2">
                        <Badge
                          variant="outline"
                          className={
                            event.status === "CONFIRMED"
                              ? "border-emerald-300 text-emerald-700"
                              : event.status === "FAILED"
                                ? "border-red-300 text-red-600"
                                : "border-slate-300 text-slate-500"
                          }
                        >
                          {event.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
