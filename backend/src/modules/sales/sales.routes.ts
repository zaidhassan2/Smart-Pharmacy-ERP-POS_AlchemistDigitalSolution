import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePermission } from "../../auth/session.js";
import { writeAudit } from "../../lib/audit.js";
import { errors } from "../../lib/errors.js";
import { created, ok, okPage, parse } from "../../lib/http.js";
import { D, money, percentOf, sumMoney } from "../../lib/money.js";
import { paginationSchema, pageMeta, idParamSchema } from "../../lib/pagination.js";
import { prisma } from "../../lib/prisma.js";
import { presentMedicine, presentSale } from "../../presenters/index.js";
import {
  lockSaleableBatches,
  recordMovement,
  type LockedBatch,
} from "../../services/inventory.service.js";
import { getOperationalContext, nextDocumentNumber } from "../../services/settings.service.js";
import {
  findIdempotentResponse,
  hashRequest,
  idempotencyKeyFrom,
  reserveIdempotencyKey,
} from "../../services/idempotency.service.js";
import { clientIp } from "../../plugins/auth-types.js";

const cartItemSchema = z.object({
  medicineId: z.string().uuid(),
  quantity: z.coerce.number().int().positive().max(100_000),
});

const quoteSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(100),
  discountPercent: z.coerce.number().min(0).max(100).default(0),
  customerId: z.string().uuid().optional(),
});

const saleSchema = quoteSchema.extend({
  paymentMethod: z.enum(["CASH", "CARD", "BANK_TRANSFER", "OTHER"]).default("CASH"),
  amountPaid: z.coerce.number().min(0).max(100_000_000).optional(),
  notes: z.string().trim().max(1000).optional(),
  idempotencyKey: z.string().trim().min(8).max(200).optional(),
});

const reversalSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

interface AllocationLine {
  medicineId: string;
  batchId: string;
  batchNumber: string;
  quantity: number;
  unitPrice: string;
  unitCost: string;
  expiryDate: Date;
}

interface PricedLine {
  medicineId: string;
  medicineName: string;
  quantity: number;
  allocations: AllocationLine[];
}

function allocateFromLocked(
  medicineId: string,
  requested: number,
  batches: LockedBatch[],
): AllocationLine[] {
  const available = batches.reduce((sum, batch) => sum + batch.current_qty, 0);
  if (available < requested) {
    throw errors.insufficientStock(
      `Insufficient saleable stock for this medicine: requested ${requested}, available ${available}`,
      { medicineId, requested, available },
    );
  }
  const allocations: AllocationLine[] = [];
  let remaining = requested;
  for (const batch of batches) {
    if (remaining <= 0) break;
    const take = Math.min(batch.current_qty, remaining);
    if (take <= 0) continue;
    allocations.push({
      medicineId,
      batchId: batch.id,
      batchNumber: batch.batch_number,
      quantity: take,
      unitPrice: batch.mrp,
      unitCost: batch.purchase_price,
      expiryDate: batch.expiry_date,
    });
    remaining -= take;
  }
  if (remaining > 0) {
    throw errors.insufficientStock("Insufficient saleable stock after FEFO allocation");
  }
  return allocations;
}

function calculateTotals(
  lines: Array<{ quantity: number; unitPrice: string }>,
  discountPercent: number,
  taxRate: number,
  taxEnabled: boolean,
  taxInclusive: boolean,
) {
  const subtotal = sumMoney(lines.map((line) => D(line.unitPrice).mul(line.quantity)));
  const discount = percentOf(subtotal, discountPercent);
  const taxable = subtotal.minus(discount);
  let tax = D(0);
  let grandTotal = taxable;
  if (taxEnabled && taxRate > 0) {
    if (taxInclusive) {
      // Prices already include tax: extract the tax component without changing the payable total.
      tax = money(taxable.mul(taxRate).div(D(100).plus(taxRate)));
      grandTotal = taxable;
    } else {
      tax = percentOf(taxable, taxRate);
      grandTotal = taxable.plus(tax);
    }
  }
  return {
    subtotal: money(subtotal),
    discount: money(discount),
    tax: money(tax),
    grandTotal: money(grandTotal),
  };
}

export async function salesRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/pos/products",
    { schema: { tags: ["pos"], summary: "Saleable catalogue with FEFO batch availability" } },
    async (request, reply) => {
      requirePermission(request, "pos.sell");
      const context = await getOperationalContext();
      const query = parse(
        z.object({
          search: z.string().trim().max(200).optional(),
          categoryId: z.string().uuid().optional(),
          limit: z.coerce.number().int().min(1).max(500).default(200),
        }),
        request.query,
      );
      const search = query.search?.trim();
      const medicines = await prisma.medicine.findMany({
        where: {
          isActive: true,
          ...(query.categoryId ? { categoryId: query.categoryId } : {}),
          ...(search
            ? {
                OR: [
                  { name: { contains: search, mode: "insensitive" } },
                  { genericFormula: { contains: search, mode: "insensitive" } },
                  { brandName: { contains: search, mode: "insensitive" } },
                  { barcode: { contains: search, mode: "insensitive" } },
                ],
              }
            : {}),
        },
        include: {
          category: true,
          batches: {
            where: {
              status: "ACTIVE",
              currentQty: { gt: 0 },
              expiryDate: { gt: context.today },
            },
            orderBy: [{ expiryDate: "asc" }, { createdAt: "asc" }],
            include: { supplier: true },
          },
        },
        orderBy: { name: "asc" },
        take: query.limit,
      });

      const presented = medicines
        .map((medicine) =>
          presentMedicine(medicine, {
            today: context.today,
            expiryLeadDays: context.expiryLeadDays,
          }),
        )
        .filter((medicine) => medicine.totalStock > 0)
        .map((medicine) => ({
          ...medicine,
          activeBatch: medicine.batches.find(
            (batch) => batch.rawStatus === "ACTIVE" && batch.availableQty > 0,
          ),
          fefoBatch: medicine.batches[0] ?? null,
        }));

      return ok(reply, {
        currency: context.currency,
        taxEnabled: context.taxEnabled,
        taxRate: context.taxRate,
        taxInclusive: context.taxInclusive,
        products: presented,
      });
    },
  );

  app.post(
    "/pos/quote",
    { schema: { tags: ["pos"], summary: "Server-side FEFO quote (no stock mutation)" } },
    async (request, reply) => {
      requirePermission(request, "pos.sell");
      const body = parse(quoteSchema, request.body);
      const context = await getOperationalContext();
      const seen = new Set<string>();
      for (const item of body.items) {
        if (seen.has(item.medicineId)) {
          throw errors.validation("Duplicate medicine lines are not allowed; merge quantities");
        }
        seen.add(item.medicineId);
      }

      const lines: PricedLine[] = [];
      for (const item of [...body.items].sort((a, b) => a.medicineId.localeCompare(b.medicineId))) {
        const medicine = await prisma.medicine.findUnique({
          where: { id: item.medicineId },
          include: { category: true },
        });
        if (!medicine || !medicine.isActive) {
          throw errors.validation("One of the selected medicines is unavailable");
        }
        const batches = await prisma.medicineBatch.findMany({
          where: {
            medicineId: item.medicineId,
            status: "ACTIVE",
            currentQty: { gt: 0 },
            expiryDate: { gt: context.today },
          },
          orderBy: [{ expiryDate: "asc" }, { createdAt: "asc" }],
        });
        const allocations = allocateFromLocked(
          item.medicineId,
          item.quantity,
          batches.map((batch) => ({
            id: batch.id,
            medicine_id: batch.medicineId,
            batch_number: batch.batchNumber,
            expiry_date: batch.expiryDate,
            current_qty: batch.currentQty,
            purchase_price: batch.purchasePrice.toString(),
            mrp: batch.mrp.toString(),
            status: batch.status,
            supplier_id: batch.supplierId,
          })),
        );
        lines.push({
          medicineId: item.medicineId,
          medicineName: medicine.name,
          quantity: item.quantity,
          allocations,
        });
      }

      const totals = calculateTotals(
        lines.flatMap((line) => line.allocations),
        body.discountPercent,
        context.taxRate,
        context.taxEnabled,
        context.taxInclusive,
      );
      return ok(reply, {
        currency: context.currency,
        lines: lines.map((line) => ({
          medicineId: line.medicineId,
          medicineName: line.medicineName,
          quantity: line.quantity,
          allocations: line.allocations.map((allocation) => ({
            batchId: allocation.batchId,
            batchNumber: allocation.batchNumber,
            quantity: allocation.quantity,
            unitPrice: Number(allocation.unitPrice),
            expiryDate: allocation.expiryDate.toISOString().slice(0, 10),
          })),
        })),
        totals: {
          subtotal: Number(totals.subtotal),
          discount: Number(totals.discount),
          tax: Number(totals.tax),
          grandTotal: Number(totals.grandTotal),
        },
      });
    },
  );

  app.post(
    "/pos/sales",
    { schema: { tags: ["pos"], summary: "Confirm a FEFO sale and deduct stock" } },
    async (request, reply) => {
      const auth = requirePermission(request, "pos.sell");
      const body = parse(saleSchema, request.body);
      const context = await getOperationalContext();

      const headerKey = idempotencyKeyFrom(request.headers["idempotency-key"]);
      const idempotencyKey = headerKey ?? body.idempotencyKey ?? null;
      const requestHash = hashRequest({ body, user: auth.user.id });

      if (idempotencyKey) {
        const stored = await findIdempotentResponse("sale", idempotencyKey, requestHash);
        if (stored) return reply.status(stored.statusCode).send(stored.response);
      }

      const seen = new Set<string>();
      for (const item of body.items) {
        if (seen.has(item.medicineId)) {
          throw errors.validation("Duplicate medicine lines are not allowed; merge quantities");
        }
        seen.add(item.medicineId);
      }
      if (body.customerId) {
        const customer = await prisma.customer.findUnique({ where: { id: body.customerId } });
        if (!customer) throw errors.validation("The selected customer does not exist");
      }

      const saleId = await prisma.$transaction(async (tx) => {
        if (idempotencyKey) {
          await reserveIdempotencyKey(tx, "sale", idempotencyKey, requestHash);
        }

        // Deterministic ordering avoids deadlocks between concurrent cashiers.
        const ordered = [...body.items].sort((a, b) =>
          a.medicineId.localeCompare(b.medicineId),
        );

        const allocationsByLine: Array<{
          medicineId: string;
          quantity: number;
          allocations: AllocationLine[];
        }> = [];

        for (const item of ordered) {
          const medicine = await tx.medicine.findUnique({
            where: { id: item.medicineId },
            include: { category: true },
          });
          if (!medicine || !medicine.isActive) {
            throw errors.validation("One of the selected medicines is unavailable");
          }
          // Row-level locks: two cashiers cannot allocate the same units.
          const batches = await lockSaleableBatches(tx, item.medicineId, context.today);
          const allocations = allocateFromLocked(item.medicineId, item.quantity, batches);
          allocationsByLine.push({
            medicineId: item.medicineId,
            quantity: item.quantity,
            allocations,
          });
        }

        const totals = calculateTotals(
          allocationsByLine.flatMap((line) => line.allocations),
          body.discountPercent,
          context.taxRate,
          context.taxEnabled,
          context.taxInclusive,
        );

        const amountPaid = body.amountPaid != null ? money(body.amountPaid) : totals.grandTotal;
        if (amountPaid.lt(totals.grandTotal)) {
          throw errors.validation(
            "Partial payments are not enabled for counter sales. Collect the full amount.",
          );
        }
        const change = amountPaid.minus(totals.grandTotal);

        const invoiceNumber = await nextDocumentNumber(tx, "INVOICE", context.timeZone);
        const sale = await tx.sale.create({
          data: {
            invoiceNumber,
            customerId: body.customerId ?? null,
            cashierId: auth.user.id,
            subtotal: totals.subtotal,
            discount: totals.discount,
            tax: totals.tax,
            grandTotal: totals.grandTotal,
            amountPaid,
            changeDue: change,
            paymentStatus: "PAID",
            status: "COMPLETED",
            notes: body.notes ?? null,
            idempotencyKey,
          },
        });

        for (const line of allocationsByLine) {
          const lineTotal = sumMoney(
            line.allocations.map((allocation) => D(allocation.unitPrice).mul(allocation.quantity)),
          );
          const saleItem = await tx.saleItem.create({
            data: {
              saleId: sale.id,
              medicineId: line.medicineId,
              quantity: line.quantity,
              unitPrice: line.allocations[0]?.unitPrice ?? "0",
              lineTotal,
            },
          });

          for (const allocation of line.allocations) {
            const batch = await tx.medicineBatch.findUnique({
              where: { id: allocation.batchId },
            });
            if (!batch) throw errors.notFound("Batch");
            const previous = batch.currentQty;
            const next = previous - allocation.quantity;
            if (next < 0) {
              throw errors.insufficientStock("Stock changed while completing the sale; retry");
            }
            await tx.medicineBatch.update({
              where: { id: batch.id },
              data: {
                currentQty: next,
                ...(next === 0 ? { status: "DEPLETED" as const } : {}),
              },
            });
            await tx.saleBatchAllocation.create({
              data: {
                saleItemId: saleItem.id,
                batchId: batch.id,
                quantity: allocation.quantity,
                unitCost: allocation.unitCost,
                unitPrice: allocation.unitPrice,
              },
            });
            await recordMovement(tx, {
              medicineId: line.medicineId,
              batchId: batch.id,
              type: "SALE",
              quantityChange: -allocation.quantity,
              previousQty: previous,
              newQty: next,
              referenceType: "SALE",
              referenceId: sale.id,
              reason: `Sold on ${invoiceNumber}`,
              userId: auth.user.id,
            });
          }
        }

        await tx.payment.create({
          data: {
            saleId: sale.id,
            method: body.paymentMethod,
            amount: amountPaid,
          },
        });

        return sale.id;
      });

      const sale = await prisma.sale.findUnique({
        where: { id: saleId },
        include: {
          customer: true,
          cashier: { select: { name: true } },
          items: {
            include: {
              medicine: true,
              allocations: { include: { batch: true } },
            },
          },
          payments: true,
        },
      });
      if (!sale) throw errors.notFound("Sale");

      await writeAudit({
        userId: auth.user.id,
        action: "SALE_COMPLETED",
        module: "pos",
        entityType: "sale",
        entityId: sale.id,
        after: {
          invoiceNumber: sale.invoiceNumber,
          grandTotal: sale.grandTotal.toString(),
          items: sale.items.length,
        },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      const payload = { success: true, data: presentSale(sale) };
      if (idempotencyKey) {
        await prisma.idempotencyKey.update({
          where: { scope_key: { scope: "sale", key: idempotencyKey } },
          data: { statusCode: 201, response: payload as never },
        });
      }
      return reply.status(201).send(payload);
    },
  );

  app.get(
    "/sales",
    { schema: { tags: ["sales"], summary: "Sales history" } },
    async (request, reply) => {
      requirePermission(request, "sales.view");
      const query = parse(
        paginationSchema.extend({
          customerId: z.string().uuid().optional(),
          cashierId: z.string().uuid().optional(),
          status: z
            .enum(["all", "COMPLETED", "PARTIALLY_RETURNED", "RETURNED", "REVERSED"])
            .default("all"),
          from: z.coerce.date().optional(),
          to: z.coerce.date().optional(),
        }),
        request.query,
      );
      const search = query.search?.trim();
      const where = {
        ...(query.customerId ? { customerId: query.customerId } : {}),
        ...(query.cashierId ? { cashierId: query.cashierId } : {}),
        ...(query.status !== "all" ? { status: query.status as never } : {}),
        ...(query.from || query.to
          ? {
              createdAt: {
                ...(query.from ? { gte: query.from } : {}),
                ...(query.to ? { lte: query.to } : {}),
              },
            }
          : {}),
        ...(search
          ? {
              OR: [
                { invoiceNumber: { contains: search, mode: "insensitive" as const } },
                { customer: { name: { contains: search, mode: "insensitive" as const } } },
                { cashier: { name: { contains: search, mode: "insensitive" as const } } },
              ],
            }
          : {}),
      };
      const [total, sales] = await Promise.all([
        prisma.sale.count({ where }),
        prisma.sale.findMany({
          where,
          include: {
            customer: true,
            cashier: { select: { name: true } },
            items: { include: { medicine: true, allocations: { include: { batch: true } } } },
            payments: true,
          },
          orderBy: { createdAt: "desc" },
          skip: (query.page - 1) * query.pageSize,
          take: query.pageSize,
        }),
      ]);
      return okPage(reply, sales.map(presentSale), pageMeta(query, total));
    },
  );

  app.get(
    "/sales/:id",
    { schema: { tags: ["sales"], summary: "Get a sale" } },
    async (request, reply) => {
      requirePermission(request, "sales.view");
      const { id } = parse(idParamSchema, request.params);
      const sale = await prisma.sale.findUnique({
        where: { id },
        include: {
          customer: true,
          cashier: { select: { name: true } },
          items: { include: { medicine: true, allocations: { include: { batch: true } } } },
          payments: true,
        },
      });
      if (!sale) throw errors.notFound("Sale");
      return ok(reply, presentSale(sale));
    },
  );

  app.get(
    "/sales/:id/receipt",
    { schema: { tags: ["sales"], summary: "Receipt payload for printing" } },
    async (request, reply) => {
      requirePermission(request, "sales.view");
      const { id } = parse(idParamSchema, request.params);
      const context = await getOperationalContext();
      const sale = await prisma.sale.findUnique({
        where: { id },
        include: {
          customer: true,
          cashier: { select: { name: true } },
          items: { include: { medicine: true, allocations: { include: { batch: true } } } },
          payments: true,
        },
      });
      if (!sale) throw errors.notFound("Sale");
      const settings = context.settings;
      return ok(reply, {
        pharmacy: {
          name: settings.pharmacy.name,
          address: settings.pharmacy.address,
          phone: settings.pharmacy.phone,
          email: settings.pharmacy.email,
          licenseNumber: settings.pharmacy.licenseNumber,
          currency: settings.pharmacy.currency,
          footer: settings.pharmacy.receiptFooterNote,
        },
        sale: presentSale(sale),
      });
    },
  );

  app.post(
    "/sales/:id/reverse",
    { schema: { tags: ["sales"], summary: "Reverse a completed sale (admin only)" } },
    async (request, reply) => {
      const auth = requirePermission(request, "sales.reverse");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(reversalSchema, request.body ?? {});

      await prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
          SELECT id, status FROM sales WHERE id = ${id}::text FOR UPDATE
        `;
        const header = locked[0];
        if (!header) throw errors.notFound("Sale");
        if (header.status !== "COMPLETED") {
          throw errors.invalidState("Only a completed sale without returns can be reversed");
        }
        const sale = await tx.sale.findUnique({
          where: { id },
          include: {
            items: { include: { allocations: true } },
            customerReturns: true,
          },
        });
        if (!sale) throw errors.notFound("Sale");
        if (sale.customerReturns.length > 0) {
          throw errors.invalidState("A sale with customer returns cannot be reversed");
        }

        for (const item of sale.items) {
          for (const allocation of item.allocations) {
            const batch = await tx.medicineBatch.findUnique({
              where: { id: allocation.batchId },
            });
            if (!batch) continue;
            const previous = batch.currentQty;
            const next = previous + allocation.quantity;
            await tx.medicineBatch.update({
              where: { id: batch.id },
              data: {
                currentQty: next,
                ...(batch.status === "DEPLETED" ? { status: "ACTIVE" as const } : {}),
              },
            });
            await recordMovement(tx, {
              medicineId: item.medicineId,
              batchId: batch.id,
              type: "REVERSAL",
              quantityChange: allocation.quantity,
              previousQty: previous,
              newQty: next,
              referenceType: "SALE_REVERSAL",
              referenceId: sale.id,
              reason: `Sale ${sale.invoiceNumber} reversed: ${body.reason}`,
              userId: auth.user.id,
            });
          }
        }

        await tx.sale.update({
          where: { id },
          data: {
            status: "REVERSED",
            paymentStatus: "REFUNDED",
            refundedTotal: sale.grandTotal,
          },
        });
      });

      await writeAudit({
        userId: auth.user.id,
        action: "SALE_REVERSED",
        module: "pos",
        entityType: "sale",
        entityId: id,
        after: { reason: body.reason, status: "REVERSED" },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      const sale = await prisma.sale.findUnique({
        where: { id },
        include: {
          customer: true,
          cashier: { select: { name: true } },
          items: { include: { medicine: true, allocations: { include: { batch: true } } } },
          payments: true,
        },
      });
      if (!sale) throw errors.notFound("Sale");
      return ok(reply, presentSale(sale));
    },
  );
}
