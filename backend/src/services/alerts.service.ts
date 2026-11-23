import { addDaysToDateOnly, daysBetween } from "../lib/dates.js";
import { prisma } from "../lib/prisma.js";
import { getOperationalContext } from "./settings.service.js";

interface EvaluationResult {
  created: number;
  reopened: number;
  updated: number;
  resolved: number;
}

interface DesiredAlert {
  type: "EXPIRED" | "EXPIRING_SOON" | "LOW_STOCK";
  severity: string;
  medicineId: string;
  batchId?: string | null;
  title: string;
  message: string;
  dedupeKey: string;
  metadata: Record<string, unknown>;
}

/**
 * Recompute expiry / low-stock alerts.
 *
 * - One active alert per underlying condition (dedupe_key is unique).
 * - Conditions that no longer hold are resolved, not deleted.
 * - Called by the background job, the alerts endpoint, and after stock mutations.
 */
export async function evaluateAlerts(userId?: string | null): Promise<EvaluationResult> {
  const context = await getOperationalContext();
  const today = context.today;
  const horizon = addDaysToDateOnly(today, context.expiryLeadDays);

  const [batches, medicines] = await Promise.all([
    prisma.medicineBatch.findMany({
      where: {
        currentQty: { gt: 0 },
        status: { in: ["ACTIVE", "QUARANTINED"] },
        expiryDate: { lte: horizon },
      },
      include: { medicine: { include: { category: true } } },
    }),
    prisma.medicine.findMany({
      where: { isActive: true },
      include: {
        category: true,
        batches: {
          where: { status: "ACTIVE", currentQty: { gt: 0 }, expiryDate: { gt: today } },
        },
      },
    }),
  ]);

  const desired = new Map<string, DesiredAlert>();

  for (const batch of batches) {
    if (batch.expiryDate.getTime() <= today.getTime()) {
      const daysExpired = Math.abs(daysBetween(today, batch.expiryDate));
      desired.set(`EXPIRED:${batch.id}`, {
        type: "EXPIRED",
        severity: "critical",
        medicineId: batch.medicineId,
        batchId: batch.id,
        title: `Expired stock: ${batch.medicine.name}`,
        message: `Batch ${batch.batchNumber} expired ${daysExpired} day(s) ago with ${batch.currentQty} unit(s) on hand. Quarantine and write off or return to supplier.`,
        dedupeKey: `EXPIRED:${batch.id}`,
        metadata: {
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate.toISOString().slice(0, 10),
          quantity: batch.currentQty,
          daysExpired,
          category: batch.medicine.category.name,
        },
      });
    } else if (batch.status === "ACTIVE") {
      const daysRemaining = daysBetween(today, batch.expiryDate);
      desired.set(`EXPIRING:${batch.id}`, {
        type: "EXPIRING_SOON",
        severity: daysRemaining <= 7 ? "critical" : daysRemaining <= 15 ? "warning" : "info",
        medicineId: batch.medicineId,
        batchId: batch.id,
        title: `Expiring soon: ${batch.medicine.name}`,
        message: `Batch ${batch.batchNumber} expires in ${daysRemaining} day(s) (${batch.expiryDate.toISOString().slice(0, 10)}) with ${batch.currentQty} unit(s) remaining.`,
        dedupeKey: `EXPIRING:${batch.id}`,
        metadata: {
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate.toISOString().slice(0, 10),
          quantity: batch.currentQty,
          daysRemaining,
          category: batch.medicine.category.name,
        },
      });
    }
  }

  for (const medicine of medicines) {
    const threshold = Math.max(
      medicine.minStockThreshold ?? 0,
      context.lowStockThreshold,
    );
    const stock = medicine.batches.reduce((sum, batch) => sum + batch.currentQty, 0);
    if (stock <= threshold) {
      const suggestedReorder = Math.max(threshold * 2 - stock, threshold);
      desired.set(`LOW_STOCK:${medicine.id}`, {
        type: "LOW_STOCK",
        severity: stock === 0 ? "critical" : "warning",
        medicineId: medicine.id,
        title: `Low stock: ${medicine.name}`,
        message: `${medicine.name} has ${stock} saleable unit(s); the threshold is ${threshold}. Suggested reorder: ${suggestedReorder} unit(s).`,
        dedupeKey: `LOW_STOCK:${medicine.id}`,
        metadata: {
          stock,
          threshold,
          shortage: Math.max(0, threshold - stock),
          suggestedReorderQty: suggestedReorder,
          category: medicine.category.name,
        },
      });
    }
  }

  const existing = await prisma.alert.findMany({
    where: { type: { in: ["EXPIRED", "EXPIRING_SOON", "LOW_STOCK"] } },
  });
  const existingByKey = new Map(existing.map((alert) => [alert.dedupeKey, alert]));

  const result: EvaluationResult = { created: 0, reopened: 0, updated: 0, resolved: 0 };

  for (const [key, alert] of desired) {
    const current = existingByKey.get(key);
    if (!current) {
      const created = await prisma.alert.create({
        data: {
          type: alert.type,
          severity: alert.severity,
          status: "OPEN",
          medicineId: alert.medicineId,
          batchId: alert.batchId ?? null,
          title: alert.title,
          message: alert.message,
          metadata: alert.metadata as never,
          dedupeKey: alert.dedupeKey,
        },
      });
      await prisma.alertEvent.create({
        data: { alertId: created.id, action: "CREATED", userId: userId ?? null },
      });
      result.created += 1;
      continue;
    }
    if (current.status === "RESOLVED") {
      await prisma.alert.update({
        where: { id: current.id },
        data: {
          status: "OPEN",
          resolvedAt: null,
          acknowledgedAt: null,
          acknowledgedById: null,
          message: alert.message,
          severity: alert.severity,
          metadata: alert.metadata as never,
        },
      });
      await prisma.alertEvent.create({
        data: { alertId: current.id, action: "REOPENED", userId: userId ?? null },
      });
      result.reopened += 1;
    } else if (current.message !== alert.message || current.severity !== alert.severity) {
      await prisma.alert.update({
        where: { id: current.id },
        data: {
          message: alert.message,
          severity: alert.severity,
          metadata: alert.metadata as never,
        },
      });
      result.updated += 1;
    }
  }

  const stale = existing.filter(
    (alert) => alert.status !== "RESOLVED" && !desired.has(alert.dedupeKey),
  );
  for (const alert of stale) {
    await prisma.alert.update({
      where: { id: alert.id },
      data: { status: "RESOLVED", resolvedAt: new Date() },
    });
    await prisma.alertEvent.create({
      data: {
        alertId: alert.id,
        action: "AUTO_RESOLVED",
        userId: userId ?? null,
        detail: "Condition no longer present",
      },
    });
    result.resolved += 1;
  }

  return result;
}
