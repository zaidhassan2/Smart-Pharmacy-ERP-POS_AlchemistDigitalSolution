import type { MovementType, Prisma } from "@prisma/client";
import { errors } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import type { Tx } from "../lib/prisma.js";

export interface MovementInput {
  medicineId: string;
  batchId?: string | null;
  type: MovementType;
  quantityChange: number;
  previousQty: number;
  newQty: number;
  referenceType?: string | null;
  referenceId?: string | null;
  reason?: string | null;
  userId?: string | null;
}

export async function recordMovement(
  tx: Prisma.TransactionClient,
  input: MovementInput,
): Promise<void> {
  await tx.stockMovement.create({
    data: {
      medicineId: input.medicineId,
      batchId: input.batchId ?? null,
      type: input.type,
      quantityChange: input.quantityChange,
      previousQty: input.previousQty,
      newQty: input.newQty,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      reason: input.reason ?? null,
      userId: input.userId ?? null,
    },
  });
}

export interface LockedBatch {
  id: string;
  medicine_id: string;
  batch_number: string;
  expiry_date: Date;
  current_qty: number;
  purchase_price: string;
  mrp: string;
  status: string;
  supplier_id: string | null;
}

/**
 * Lock all FEFO-eligible batches for a medicine.
 *
 * "Eligible" means: ACTIVE status, remaining quantity, and an expiry date strictly
 * after the pharmacy-local current date (a batch expiring today is blocked by default).
 */
export async function lockSaleableBatches(
  tx: Prisma.TransactionClient,
  medicineId: string,
  today: Date,
): Promise<LockedBatch[]> {
  return tx.$queryRaw<LockedBatch[]>`
    SELECT id, medicine_id, batch_number, expiry_date, current_qty,
           purchase_price, mrp, status, supplier_id
    FROM medicine_batches
    WHERE medicine_id = ${medicineId}::text
      AND status = 'ACTIVE'
      AND current_qty > 0
      AND expiry_date > ${today}::date
    ORDER BY expiry_date ASC, created_at ASC
    FOR UPDATE
  `;
}

/** Saleable quantity: non-expired ACTIVE batches only. */
export async function saleableQuantity(medicineId: string): Promise<number> {
  const today = new Date(new Date().toISOString().slice(0, 10));
  const result = await prisma.medicineBatch.aggregate({
    where: {
      medicineId,
      status: "ACTIVE",
      currentQty: { gt: 0 },
      expiryDate: { gt: today },
    },
    _sum: { currentQty: true },
  });
  return result._sum.currentQty ?? 0;
}

export async function decrementBatch(
  tx: Prisma.TransactionClient,
  batchId: string,
  quantity: number,
  movement: Omit<MovementInput, "batchId" | "medicineId" | "previousQty" | "newQty"> & {
    medicineId: string;
  },
): Promise<void> {
  if (quantity <= 0) throw errors.validation("Quantity must be positive");
  const updated = await tx.medicineBatch.update({
    where: { id: batchId },
    data: { currentQty: { decrement: quantity } },
  });
  if (updated.currentQty < 0) {
    throw errors.insufficientStock("Batch stock cannot become negative");
  }
  await recordMovement(tx, {
    ...movement,
    batchId,
    medicineId: movement.medicineId,
    previousQty: updated.currentQty + quantity,
    newQty: updated.currentQty,
  });
  if (updated.currentQty === 0 && updated.status === "ACTIVE") {
    await tx.medicineBatch.update({ where: { id: batchId }, data: { status: "DEPLETED" } });
  }
}

export type { Tx };
