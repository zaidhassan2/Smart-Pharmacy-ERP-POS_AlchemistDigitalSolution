import type { InvoiceItemMatchStatus, Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";

type Db = Prisma.TransactionClient | typeof prisma;

interface MatchResult {
  matchStatus: InvoiceItemMatchStatus;
  medicineId: string | null;
  purchaseOrderItemId: string | null;
}

async function findMedicine(
  db: Db,
  item: { medicineName: string; genericFormula?: string | null; medicineId?: string | null },
): Promise<{ id: string; confidence: number; exact: boolean } | null> {
  if (item.medicineId) {
    const existing = await db.medicine.findUnique({ where: { id: item.medicineId } });
    if (existing) return { id: existing.id, confidence: 1, exact: true };
  }
  const byName = await db.medicine.findFirst({
    where: { name: { equals: item.medicineName.trim(), mode: "insensitive" } },
  });
  if (byName) return { id: byName.id, confidence: 0.95, exact: true };

  if (item.genericFormula) {
    const byGeneric = await db.medicine.findFirst({
      where: { genericFormula: { equals: item.genericFormula.trim(), mode: "insensitive" } },
    });
    if (byGeneric) return { id: byGeneric.id, confidence: 0.85, exact: true };
  }

  const partial = await db.medicine.findFirst({
    where: {
      OR: [
        { name: { contains: item.medicineName.trim(), mode: "insensitive" } },
        { genericFormula: { contains: item.medicineName.trim(), mode: "insensitive" } },
      ],
      isActive: true,
    },
    orderBy: { name: "asc" },
  });
  if (partial) return { id: partial.id, confidence: 0.6, exact: false };
  return null;
}

/**
 * Re-run catalogue + purchase-order reconciliation for every invoice line.
 * Called after extraction and after any manual edit. Never posts stock.
 */
export async function rematchInvoice(db: Db, invoiceId: string): Promise<void> {
  const invoice = await db.supplierInvoice.findUnique({
    where: { id: invoiceId },
    include: { items: true, supplier: true },
  });
  if (!invoice) return;

  let supplierId = invoice.supplierId;
  if (!supplierId && invoice.extractedData) {
    const extracted = invoice.extractedData as { supplierName?: string };
    if (extracted.supplierName) {
      const supplier = await db.supplier.findFirst({
        where: { name: { equals: extracted.supplierName, mode: "insensitive" } },
      });
      if (supplier) {
        supplierId = supplier.id;
        await db.supplierInvoice.update({ where: { id: invoiceId }, data: { supplierId } });
      }
    }
  }

  let purchaseOrderId = invoice.purchaseOrderId;
  if (!purchaseOrderId && supplierId) {
    const po = await db.purchaseOrder.findFirst({
      where: { supplierId, status: { in: ["ORDERED", "PARTIALLY_RECEIVED"] } },
      orderBy: { createdAt: "desc" },
    });
    if (po) {
      purchaseOrderId = po.id;
      await db.supplierInvoice.update({ where: { id: invoiceId }, data: { purchaseOrderId } });
    }
  }

  const po = purchaseOrderId
    ? await db.purchaseOrder.findUnique({
        where: { id: purchaseOrderId },
        include: { items: true },
      })
    : null;

  for (const item of invoice.items) {
    const result: MatchResult = {
      matchStatus: "UNMATCHED",
      medicineId: item.medicineId,
      purchaseOrderItemId: null,
    };

    const medicine = await findMedicine(db, {
      medicineName: item.medicineName,
      genericFormula: item.genericFormula,
      medicineId: item.medicineId,
    });

    if (!medicine) {
      result.matchStatus = "NEW_MEDICINE";
    } else {
      result.medicineId = medicine.id;
      const poItem = po?.items.find((candidate) => candidate.medicineId === medicine.id);
      if (poItem) {
        result.purchaseOrderItemId = poItem.id;
        const outstanding = poItem.orderedQty - poItem.receivedQty;
        const qtyMatches = item.quantity === outstanding;
        const priceMatches =
          Math.abs(Number(item.unitPrice.toString()) - Number(poItem.unitPrice.toString())) < 0.01;
        if (qtyMatches && priceMatches) result.matchStatus = "EXACT_MATCH";
        else if (!qtyMatches) result.matchStatus = "QUANTITY_MISMATCH";
        else result.matchStatus = "PRICE_MISMATCH";
      } else {
        result.matchStatus = "PARTIAL_MATCH";
      }
    }

    let categorySuggestion = item.categorySuggestion;
    if (!categorySuggestion && result.medicineId) {
      const matched = await db.medicine.findUnique({
        where: { id: result.medicineId },
        include: { category: true },
      });
      categorySuggestion = matched?.category.name ?? null;
    }

    await db.supplierInvoiceItem.update({
      where: { id: item.id },
      data: {
        medicineId: result.medicineId,
        purchaseOrderItemId: result.purchaseOrderItemId,
        matchStatus: result.matchStatus,
        confidence: Math.max(Number(item.confidence.toString()), medicine?.confidence ?? 0),
        ...(categorySuggestion ? { categorySuggestion } : {}),
      },
    });
  }
}
