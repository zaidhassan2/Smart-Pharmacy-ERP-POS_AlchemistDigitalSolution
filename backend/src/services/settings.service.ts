import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { todayInTimeZone, zonedParts } from "../lib/dates.js";

type Db = Prisma.TransactionClient | typeof prisma;

export const DEFAULT_PHARMACY_SETTINGS = {
  id: "singleton",
  name: "MediFlow Pharmacy",
  currency: "PKR",
  timezone: "Asia/Karachi",
} as const;

export async function ensureSettings(db: Db = prisma) {
  const [pharmacy, invoice, tax, alert] = await Promise.all([
    db.pharmacySetting.upsert({
      where: { id: "singleton" },
      update: {},
      create: { ...DEFAULT_PHARMACY_SETTINGS },
    }),
    db.invoiceSetting.upsert({ where: { id: "singleton" }, update: {}, create: { id: "singleton" } }),
    db.taxSetting.upsert({ where: { id: "singleton" }, update: {}, create: { id: "singleton" } }),
    db.alertSetting.upsert({ where: { id: "singleton" }, update: {}, create: { id: "singleton" } }),
  ]);
  return { pharmacy, invoice, tax, alert };
}

export async function getSettings() {
  return ensureSettings();
}

export interface SettingsView {
  pharmacyName: string;
  licenseNumber: string;
  ntnNumber: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  currency: string;
  timezone: string;
  taxRate: number;
  taxEnabled: boolean;
  taxInclusive: boolean;
  invoicePrefix: string;
  receiptFooterNote: string;
  enableThermalReceipt: boolean;
  enableFefoEnforcement: boolean;
  defaultExpiryAlertDays: number;
  globalLowStockThreshold: number;
}

export function toSettingsView(
  settings: Awaited<ReturnType<typeof ensureSettings>>,
): SettingsView {
  const { pharmacy, invoice, tax, alert } = settings;
  return {
    pharmacyName: pharmacy.name,
    licenseNumber: pharmacy.licenseNumber ?? "",
    ntnNumber: pharmacy.ntnNumber ?? "",
    ownerName: pharmacy.ownerName ?? "",
    phone: pharmacy.phone ?? "",
    email: pharmacy.email ?? "",
    address: pharmacy.address ?? "",
    city: pharmacy.city ?? "",
    currency: pharmacy.currency,
    timezone: pharmacy.timezone,
    taxRate: Number(tax.taxRate),
    taxEnabled: tax.taxEnabled,
    taxInclusive: tax.taxInclusive,
    invoicePrefix: invoice.invoicePrefix,
    receiptFooterNote: pharmacy.receiptFooterNote ?? "",
    enableThermalReceipt: pharmacy.thermalReceiptEnabled,
    enableFefoEnforcement: pharmacy.fefoEnforced,
    defaultExpiryAlertDays: alert.expiryLeadDays,
    globalLowStockThreshold: alert.lowStockThreshold,
  };
}

export interface OperationalContext {
  settings: Awaited<ReturnType<typeof ensureSettings>>;
  timeZone: string;
  currency: string;
  today: Date;
  expiryLeadDays: number;
  lowStockThreshold: number;
  taxRate: number;
  taxEnabled: boolean;
  taxInclusive: boolean;
  fefoEnforced: boolean;
}

export async function getOperationalContext(): Promise<OperationalContext> {
  const settings = await ensureSettings();
  const timeZone = settings.pharmacy.timezone;
  return {
    settings,
    timeZone,
    currency: settings.pharmacy.currency,
    today: todayInTimeZone(timeZone),
    expiryLeadDays: settings.alert.expiryLeadDays,
    lowStockThreshold: settings.alert.lowStockThreshold,
    taxRate: Number(settings.tax.taxRate),
    taxEnabled: settings.tax.taxEnabled,
    taxInclusive: settings.tax.taxInclusive,
    fefoEnforced: settings.pharmacy.fefoEnforced,
  };
}

export async function getTimezone(): Promise<string> {
  const pharmacy = await prisma.pharmacySetting.findUnique({ where: { id: "singleton" } });
  return pharmacy?.timezone ?? "Asia/Karachi";
}

export async function getCurrency(): Promise<string> {
  const pharmacy = await prisma.pharmacySetting.findUnique({ where: { id: "singleton" } });
  return pharmacy?.currency ?? "PKR";
}

export type DocumentKind = "INVOICE" | "PO" | "RETURN" | "DEBIT";

/**
 * Allocate the next sequential document number inside the caller's transaction.
 * `update ... increment` takes a row lock, so concurrent checkouts cannot reuse a number.
 */
export async function nextDocumentNumber(
  tx: Prisma.TransactionClient,
  kind: DocumentKind,
  timeZone: string,
): Promise<string> {
  await tx.invoiceSetting.upsert({
    where: { id: "singleton" },
    update: {},
    create: { id: "singleton" },
  });
  const year = zonedParts(new Date(), timeZone).year;

  const field = {
    INVOICE: "nextInvoice",
    PO: "nextPo",
    RETURN: "nextReturn",
    DEBIT: "nextDebit",
  }[kind] as "nextInvoice" | "nextPo" | "nextReturn" | "nextDebit";

  const updated = await tx.invoiceSetting.update({
    where: { id: "singleton" },
    data: { [field]: { increment: 1 } },
  });

  const sequence = updated[field] - 1;
  const prefix = {
    INVOICE: updated.invoicePrefix,
    PO: updated.poPrefix,
    RETURN: updated.returnPrefix,
    DEBIT: updated.debitPrefix,
  }[kind];
  const padded = String(sequence).padStart(updated.numberPadding, "0");
  return updated.includeYear ? `${prefix}-${year}-${padded}` : `${prefix}-${padded}`;
}
