import type { BrowserMultiFormatReader } from "@zxing/browser";
import type { Result } from "@zxing/library";

/**
 * Image preprocessing + OCR fallback helpers for the medicine scanner.
 * All decoding stays client-side; OCR output is always treated as unverified.
 */

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not load image"));
    };
    img.src = url;
  });
}

function toCanvas(img: HTMLImageElement, maxDim = 1600): HTMLCanvasElement {
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D unavailable");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

type PixelOp = (data: Uint8ClampedArray) => void;

function grayscale(data: Uint8ClampedArray): void {
  for (let i = 0; i < data.length; i += 4) {
    const y = 0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!;
    data[i] = data[i + 1] = data[i + 2] = y;
  }
}

function autocontrast(data: Uint8ClampedArray): void {
  let min = 255;
  let max = 0;
  for (let i = 0; i < data.length; i += 4) {
    const y = data[i]!;
    if (y < min) min = y;
    if (y > max) max = y;
  }
  const range = max - min || 1;
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.round(((data[i]! - min) / range) * 255);
    data[i] = data[i + 1] = data[i + 2] = v;
  }
}

function otsuThreshold(data: Uint8ClampedArray): number {
  const hist = new Array<number>(256).fill(0);
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    hist[data[i]!]! += 1;
    count += 1;
  }
  let sum = 0;
  for (let t = 0; t < 256; t += 1) sum += t * hist[t]!;
  let sumB = 0;
  let wB = 0;
  let bestT = 127;
  let bestVar = -1;
  for (let t = 0; t < 256; t += 1) {
    wB += hist[t]!;
    if (wB === 0) continue;
    const wF = count - wB;
    if (wF === 0) break;
    sumB += t * hist[t]!;
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const variance = wB * wF * (mB - mF) * (mB - mF);
    if (variance > bestVar) {
      bestVar = variance;
      bestT = t;
    }
  }
  return bestT;
}

function threshold(data: Uint8ClampedArray): void {
  const t = otsuThreshold(data);
  for (let i = 0; i < data.length; i += 4) {
    const v = data[i]! > t ? 255 : 0;
    data[i] = data[i + 1] = data[i + 2] = v;
  }
}

function applyOp(canvas: HTMLCanvasElement, op: PixelOp): HTMLCanvasElement {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  op(image.data);
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function cloneCanvas(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement("canvas");
  copy.width = canvas.width;
  copy.height = canvas.height;
  copy.getContext("2d")?.drawImage(canvas, 0, 0);
  return copy;
}

function rotateCanvas(canvas: HTMLCanvasElement, degrees: 90 | 180 | 270): HTMLCanvasElement {
  const rotated = document.createElement("canvas");
  rotated.width = degrees === 180 ? canvas.width : canvas.height;
  rotated.height = degrees === 180 ? canvas.height : canvas.width;
  const ctx = rotated.getContext("2d");
  if (!ctx) return canvas;
  ctx.translate(rotated.width / 2, rotated.height / 2);
  ctx.rotate((degrees * Math.PI) / 180);
  ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  return rotated;
}

function upscale(canvas: HTMLCanvasElement, factor: number): HTMLCanvasElement {
  const up = document.createElement("canvas");
  up.width = canvas.width * factor;
  up.height = canvas.height * factor;
  const ctx = up.getContext("2d");
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, up.width, up.height);
  return up;
}

const noop: PixelOp = () => undefined;

/**
 * Ordered decode attempts: original, grayscale, contrast, Otsu threshold,
 * each at 0/90/180/270 rotation, then 2x-upscaled threshold.
 */
function* decodeAttempts(base: HTMLCanvasElement): Generator<HTMLCanvasElement> {
  const variants: Array<{ op: PixelOp; label: string }> = [
    { op: noop, label: "original" },
    { op: grayscale, label: "grayscale" },
    {
      op: (d) => {
        grayscale(d);
        autocontrast(d);
      },
      label: "contrast",
    },
    {
      op: (d) => {
        grayscale(d);
        autocontrast(d);
        threshold(d);
      },
      label: "threshold",
    },
  ];
  for (const variant of variants) {
    const processed = applyOp(cloneCanvas(base), variant.op);
    for (const deg of [0, 90, 180, 270] as const) {
      yield deg === 0 ? processed : rotateCanvas(processed, deg);
    }
  }
  yield upscale(applyOp(cloneCanvas(base), variants[3]!.op), 2);
}

/**
 * Decode a barcode image with preprocessing retries.
 * Returns the first successful Result, or null when every attempt fails.
 */
export async function decodeImageWithRetries(
  reader: BrowserMultiFormatReader,
  file: File,
): Promise<Result | null> {
  const img = await loadImage(file);
  const base = toCanvas(img);
  for (const attempt of decodeAttempts(base)) {
    try {
      const result = reader.decodeFromCanvas(attempt);
      if (result) return result;
    } catch {
      // Try the next preprocessing variant.
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// OCR fallback (Tesseract.js, lazy-loaded)
// ---------------------------------------------------------------------------

export interface OcrExtraction {
  gtinCandidates: string[];
  name?: string | undefined;
  batch?: string | undefined;
  mfgDate?: string | undefined;
  expiryDate?: string | undefined;
  serial?: string | undefined;
  mrp?: string | undefined;
  rawText: string;
}

const GTIN_RE = /\b\d{8}\b|\b\d{12,14}\b/g;
const DATE_ISO_RE = /\b(19|20)\d{2}[-/.](0[1-9]|1[0-2])[-/.](0[1-9]|[12]\d|3[01])\b/g;
const DATE_DMY_RE = /\b(0[1-9]|[12]\d|3[01])[-/.](0[1-9]|1[0-2])[-/.]((19|20)\d{2})\b/g;
const MRP_RE = /(?:mrp|m\.r\.p\.?|rs\.?|₨|₹)\s*[:-]?\s*(\d[\d,]*(?:\.\d{1,2})?)/i;
const BATCH_RE =
  /(?:batch|lot|b\.?\s?no\.?|batch\s?no)\s*[:-]?\s*([A-Za-z0-9][A-Za-z0-9/-]{2,19})/i;
const SERIAL_RE = /(?:serial|s\/?n|s\.no)\s*[:-]?\s*([A-Za-z0-9][A-Za-z0-9-]{2,29})/i;

function normalizeDate(raw: string): string | undefined {
  const iso = raw.match(DATE_ISO_RE);
  if (iso) return iso[0]!.replace(/[/.]/g, "-");
  const dmy = raw.match(DATE_DMY_RE);
  if (dmy) {
    const [d, m, y] = dmy[0]!.split(/[-/.]/);
    return `${y}-${m}-${d}`;
  }
  return undefined;
}

function extractFromText(text: string): OcrExtraction {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2);

  const gtinCandidates = [...new Set(text.match(GTIN_RE) ?? [])].filter(
    (v) => !DATE_ISO_RE.test(v),
  );

  // Name: the longest alphabetic line that is not a known label/value.
  const nameLine = lines
    .filter(
      (l) =>
        /[A-Za-z]{4,}/.test(l) &&
        !/batch|lot|expiry|mfg|mrp|rs\.?|tablet|strip|strip|strip/i.test(l),
    )
    .sort((a, b) => b.length - a.length)[0];

  const batchMatch = text.match(BATCH_RE);
  const serialMatch = text.match(SERIAL_RE);
  const mrpMatch = text.match(MRP_RE);

  const dates = [...text.matchAll(new RegExp(DATE_ISO_RE.source + "|" + DATE_DMY_RE.source, "g"))]
    .map((m) => normalizeDate(m[0]))
    .filter((d): d is string => Boolean(d));

  return {
    gtinCandidates,
    name: nameLine?.slice(0, 200),
    batch: batchMatch?.[1],
    serial: serialMatch?.[1],
    mrp: mrpMatch?.[1]?.replace(/,/g, ""),
    mfgDate: dates[0],
    expiryDate: dates[1] ?? dates[0],
    rawText: text.slice(0, 4000),
  };
}

/**
 * Run OCR on an image and extract likely medicine fields.
 * Lazily imports Tesseract so the main bundle stays small.
 */
export async function ocrExtractFields(file: File): Promise<OcrExtraction> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    logger: () => undefined,
  });
  try {
    const { data } = await worker.recognize(file);
    return extractFromText(data.text);
  } finally {
    await worker.terminate();
  }
}
