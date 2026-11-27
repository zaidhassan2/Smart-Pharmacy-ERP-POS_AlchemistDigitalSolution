import type { BatchStatus, Prisma } from "@prisma/client";
import { errors } from "../lib/errors.js";
import { recordMovement } from "./inventory.service.js";

export interface CreateBatchInput {
  medicineId: string;
  supplierId?: string | null;
  batchNumber: string;
  mfgDate?: Date | null;
  expiryDate: Date;
  quantity: number;
  purchasePrice: string | number;
  mrp: string | number;
  location?: string | null;
  serialNumber?: string | null;
  status?: BatchStatus;
  sourceBatchId?: string | null;
  userId?: string | null;
  referenceType?: string | null;
  referenceId?: string | null;
  reason?: string | null;
  movementType?:
    | "PURCHASE_RECEIPT"
    | "STOCK_ADJUSTMENT_IN"
    | "CUSTOMER_RETURN_RECEIVED"
    | "CUSTOMER_RETURN_APPROVED"
    | "REVERSAL";
}

/**
 * Create a batch and its opening stock movement atomically.
 * Caller must already be inside a transaction.
 */
export async function createBatchWithMovement(
  tx: Prisma.TransactionClient,
  input: CreateBatchInput,
) {
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
    throw errors.validation("Quantity must be a positive whole number");
  }
  if (input.mfgDate && input.mfgDate.getTime() > input.expiryDate.getTime()) {
    throw errors.validation("Manufacturing date cannot be after the expiry date");
  }
  const existing = await tx.medicineBatch.findFirst({
    where: {
      medicineId: input.medicineId,
      supplierId: input.supplierId ?? null,
      batchNumber: input.batchNumber,
    },
  });
  if (existing) {
    throw errors.duplicate(
      `Batch ${input.batchNumber} already exists for this medicine and supplier`,
    );
  }

  const batch = await tx.medicineBatch.create({
    data: {
      medicineId: input.medicineId,
      supplierId: input.supplierId ?? null,
      batchNumber: input.batchNumber,
      mfgDate: input.mfgDate ?? null,
      expiryDate: input.expiryDate,
      purchasePrice: input.purchasePrice,
      mrp: input.mrp,
      receivedQty: input.quantity,
      currentQty: input.quantity,
      status: input.status ?? "ACTIVE",
      location: input.location ?? null,
      serialNumber: input.serialNumber ?? null,
      sourceBatchId: input.sourceBatchId ?? null,
    },
  });

  await recordMovement(tx, {
    medicineId: input.medicineId,
    batchId: batch.id,
    type: input.movementType ?? "PURCHASE_RECEIPT",
    quantityChange: input.quantity,
    previousQty: 0,
    newQty: input.quantity,
    referenceType: input.referenceType ?? null,
    referenceId: input.referenceId ?? null,
    reason: input.reason ?? null,
    userId: input.userId ?? null,
  });

  return batch;
}
