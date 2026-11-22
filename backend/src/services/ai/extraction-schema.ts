import { z } from "zod";
import { AppError } from "../../lib/errors.js";

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

/** Accepts YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY and "DD MMM YYYY" (common on PK invoices). */
export function parseLooseDate(value: unknown): Date | null {
  if (value == null) return null;
  if (value instanceof Date) return value;
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;

  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (match) {
    return safeDate(Number(match[1]), Number(match[2]), Number(match[3]));
  }
  match = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/.exec(text);
  if (match) {
    const year = Number(match[3]) < 100 ? 2000 + Number(match[3]) : Number(match[3]);
    return safeDate(year, Number(match[2]), Number(match[1]));
  }
  match = /^(\d{1,2})[\s-]([A-Za-z]{3,9})[\s-](\d{2,4})$/.exec(text);
  if (match) {
    const month = MONTHS[match[2]!.toLowerCase()];
    if (!month) return null;
    const year = Number(match[3]) < 100 ? 2000 + Number(match[3]) : Number(match[3]);
    return safeDate(year, month, Number(match[1]));
  }
  return null;
}

function safeDate(year: number, month: number, day: number): Date | null {
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return date;
}

const numberish = z.preprocess((value) => {
  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.-]/g, "");
    return cleaned === "" ? undefined : Number(cleaned);
  }
  return value;
}, z.number().finite());

const itemSchema = z.object({
  medicineName: z.string().trim().min(1).max(300),
  genericFormula: z.string().trim().max(300).optional(),
  categorySuggestion: z.string().trim().max(120).optional(),
  batchNumber: z.string().trim().max(80).optional(),
  mfgDate: z.unknown().optional(),
  expiryDate: z.unknown().optional(),
  quantity: z.preprocess((value) => {
    if (typeof value === "string") return Number(value.replace(/[^0-9.-]/g, ""));
    return value;
  }, z.number().int().positive().max(1_000_000)),
  unitPrice: numberish,
  mrp: numberish.optional(),
  confidence: z.preprocess(
    (value) => (typeof value === "number" ? value : value == null ? 0 : Number(value)),
    z.number().min(0).max(1),
  ),
});

const payloadSchema = z.object({
  supplierName: z.string().trim().max(200).optional(),
  invoiceNumber: z.string().trim().max(80).optional(),
  invoiceDate: z.unknown().optional(),
  totalAmount: numberish.optional(),
  items: z.array(itemSchema).min(1, "The invoice has no readable line items"),
});

export interface NormalizedInvoiceItem {
  medicineName: string;
  genericFormula?: string;
  categorySuggestion?: string;
  batchNumber: string;
  mfgDate: Date | null;
  expiryDate: Date | null;
  quantity: number;
  unitPrice: number;
  mrp: number;
  confidence: number;
}

export interface NormalizedInvoice {
  supplierName?: string;
  invoiceNumber?: string;
  invoiceDate: Date | null;
  totalAmount?: number;
  items: NormalizedInvoiceItem[];
}

/** Validate provider output. Invalid AI output never reaches the database as trusted data. */
export function normalizeExtraction(payload: unknown): NormalizedInvoice {
  const parsed = payloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new AppError("AI_PROVIDER_ERROR", "The AI provider returned an invalid invoice structure", {
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  const value = parsed.data;
  return {
    supplierName: value.supplierName,
    invoiceNumber: value.invoiceNumber,
    invoiceDate: parseLooseDate(value.invoiceDate),
    totalAmount: value.totalAmount,
    items: value.items.map((item) => ({
      medicineName: item.medicineName,
      genericFormula: item.genericFormula,
      categorySuggestion: item.categorySuggestion,
      batchNumber: item.batchNumber ?? "",
      mfgDate: parseLooseDate(item.mfgDate),
      expiryDate: parseLooseDate(item.expiryDate),
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      mrp: item.mrp ?? item.unitPrice,
      confidence: item.confidence,
    })),
  };
}
