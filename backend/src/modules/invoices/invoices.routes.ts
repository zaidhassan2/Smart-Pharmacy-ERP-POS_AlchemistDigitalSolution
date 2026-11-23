import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePermission } from "../../auth/session.js";
import { writeAudit } from "../../lib/audit.js";
import { errors } from "../../lib/errors.js";
import { created, ok, okPage, parse } from "../../lib/http.js";
import { money, sumMoney } from "../../lib/money.js";
import { paginationArgs, paginationSchema, pageMeta, idParamSchema } from "../../lib/pagination.js";
import { prisma } from "../../lib/prisma.js";
import { createBatchWithMovement } from "../../services/batch.service.js";
import { extractInvoice } from "../../services/ai/provider.js";
import { normalizeExtraction, parseLooseDate } from "../../services/ai/extraction-schema.js";
import { rematchInvoice } from "../../services/ai/matching.js";
import {
  deleteStoredFile,
  readStoredFile,
  safeDownloadName,
  savePrivateFile,
  validateUpload,
} from "../../services/storage.js";
import { getOperationalContext } from "../../services/settings.service.js";
import { clientIp } from "../../plugins/auth-types.js";

const invoiceItemSchema = z.object({
  medicineName: z.string().trim().min(1).max(300),
  genericFormula: z.string().trim().max(300).optional().nullable(),
  categorySuggestion: z.string().trim().max(120).optional().nullable(),
  medicineId: z.string().uuid().optional().nullable(),
  batchNumber: z.string().trim().min(1).max(80),
  mfgDate: z.unknown().optional(),
  expiryDate: z.unknown().optional(),
  quantity: z.coerce.number().int().positive().max(1_000_000),
  unitPrice: z.coerce.number().min(0).max(10_000_000),
  mrp: z.coerce.number().min(0).max(10_000_000),
  note: z.string().trim().max(300).optional().nullable(),
});

const editItemsSchema = z.object({
  supplierId: z.string().uuid().nullable().optional(),
  purchaseOrderId: z.string().uuid().nullable().optional(),
  invoiceNumber: z.string().trim().max(80).nullable().optional(),
  invoiceDate: z.unknown().optional(),
  items: z.array(invoiceItemSchema).min(1).max(200),
});

function invoiceInclude() {
  return {
    supplier: true,
    purchaseOrder: { select: { id: true, poNumber: true, status: true } },
    verifiedBy: { select: { name: true } },
    items: { orderBy: { createdAt: "asc" as const } },
    jobs: { orderBy: { createdAt: "desc" as const }, take: 10 },
    receipt: { select: { id: true, receiptNumber: true, receivedAt: true } },
  } as const;
}

function presentInvoice(invoice: {
  id: string;
  supplierId: string | null;
  purchaseOrderId: string | null;
  invoiceNumber: string | null;
  invoiceDate: Date | null;
  originalFilename: string;
  fileType: string;
  fileSize: number;
  status: string;
  totalAmount: { toString(): string } | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  verifiedAt: Date | null;
  postedAt: Date | null;
  supplier?: { name: string } | null;
  purchaseOrder?: { id: string; poNumber: string; status: string } | null;
  verifiedBy?: { name: string } | null;
  items?: Array<{
    id: string;
    medicineId: string | null;
    medicineName: string;
    genericFormula: string | null;
    categorySuggestion: string | null;
    batchNumber: string;
    mfgDate: Date | null;
    expiryDate: Date | null;
    quantity: number;
    unitPrice: { toString(): string };
    mrp: { toString(): string };
    confidence: { toString(): string };
    matchStatus: string;
    purchaseOrderItemId: string | null;
    note: string | null;
  }>;
  jobs?: Array<{
    id: string;
    status: string;
    provider: string | null;
    attempts: number;
    error: string | null;
    startedAt: Date | null;
    finishedAt: Date | null;
    createdAt: Date;
  }>;
  receipt?: { id: string; receiptNumber: string; receivedAt: Date } | null;
}) {
  return {
    id: invoice.id,
    supplierId: invoice.supplierId,
    supplierName: invoice.supplier?.name ?? "",
    purchaseOrderId: invoice.purchaseOrderId,
    purchaseOrderNumber: invoice.purchaseOrder?.poNumber ?? null,
    invoiceNumber: invoice.invoiceNumber ?? "",
    invoiceDate: invoice.invoiceDate?.toISOString().slice(0, 10) ?? null,
    originalFilename: invoice.originalFilename,
    fileType: invoice.fileType,
    fileSize: invoice.fileSize,
    status: invoice.status,
    totalAmount: invoice.totalAmount ? Number(invoice.totalAmount.toString()) : null,
    notes: invoice.notes ?? "",
    verifiedBy: invoice.verifiedBy?.name ?? null,
    verifiedAt: invoice.verifiedAt?.toISOString() ?? null,
    postedAt: invoice.postedAt?.toISOString() ?? null,
    createdAt: invoice.createdAt.toISOString(),
    updatedAt: invoice.updatedAt.toISOString(),
    receipt: invoice.receipt
      ? {
          id: invoice.receipt.id,
          receiptNumber: invoice.receipt.receiptNumber,
          receivedAt: invoice.receipt.receivedAt.toISOString(),
        }
      : null,
    items: (invoice.items ?? []).map((item) => ({
      id: item.id,
      medicineId: item.medicineId,
      medicineName: item.medicineName,
      genericFormula: item.genericFormula ?? "",
      categorySuggestion: item.categorySuggestion ?? "",
      batchNumber: item.batchNumber,
      mfgDate: item.mfgDate?.toISOString().slice(0, 10) ?? null,
      expiryDate: item.expiryDate?.toISOString().slice(0, 10) ?? null,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice.toString()),
      mrp: Number(item.mrp.toString()),
      confidence: Number(item.confidence.toString()),
      matchStatus: item.matchStatus,
      purchaseOrderItemId: item.purchaseOrderItemId,
      note: item.note ?? "",
    })),
    jobs: (invoice.jobs ?? []).map((job) => ({
      id: job.id,
      status: job.status,
      provider: job.provider,
      attempts: job.attempts,
      error: job.error,
      startedAt: job.startedAt?.toISOString() ?? null,
      finishedAt: job.finishedAt?.toISOString() ?? null,
      createdAt: job.createdAt.toISOString(),
    })),
  };
}

export async function invoiceRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    "/invoices/upload",
    { schema: { tags: ["invoices"], summary: "Upload a supplier invoice document" } },
    async (request, reply) => {
      const auth = requirePermission(request, "invoices.manage");
      const file = await request.file();
      if (!file) throw errors.validation("No invoice file was uploaded");
      let buffer: Buffer;
      try {
        buffer = await file.toBuffer();
      } catch {
        throw errors.validation("The uploaded file exceeds the maximum allowed size");
      }
      const upload = validateUpload(buffer, file.mimetype);

      const fields = file.fields as Record<string, { value?: unknown } | undefined>;
      const supplierId =
        typeof fields.supplierId?.value === "string" ? fields.supplierId.value : undefined;
      const purchaseOrderId =
        typeof fields.purchaseOrderId?.value === "string"
          ? fields.purchaseOrderId.value
          : undefined;

      if (supplierId) {
        const supplier = await prisma.supplier.findUnique({ where: { id: supplierId } });
        if (!supplier) throw errors.validation("The selected supplier does not exist");
      }
      if (purchaseOrderId) {
        const po = await prisma.purchaseOrder.findUnique({ where: { id: purchaseOrderId } });
        if (!po) throw errors.validation("The selected purchase order does not exist");
      }

      const duplicate = await prisma.supplierInvoice.findFirst({
        where: { fileHash: upload.hash, status: { not: "FAILED" } },
      });
      if (duplicate) {
        throw errors.conflict(
          `This document has already been uploaded (invoice ${duplicate.id}).`,
        );
      }

      const storageKey = await savePrivateFile(upload);
      try {
        const invoice = await prisma.supplierInvoice.create({
          data: {
            supplierId: supplierId ?? null,
            purchaseOrderId: purchaseOrderId ?? null,
            originalFilename: file.filename.slice(0, 255),
            fileType: upload.mimeType,
            storageKey,
            fileHash: upload.hash,
            fileSize: buffer.length,
            status: "UPLOADED",
            jobs: {
              create: { status: "UPLOADED", provider: "pending" },
            },
          },
          include: invoiceInclude(),
        });

        await writeAudit({
          userId: auth.user.id,
          action: "INVOICE_UPLOADED",
          module: "invoices",
          entityType: "supplier_invoice",
          entityId: invoice.id,
          after: { originalFilename: invoice.originalFilename, fileType: invoice.fileType },
          ip: clientIp(request),
          correlationId: request.correlationId,
        });

        return created(reply, presentInvoice(invoice));
      } catch (error) {
        await deleteStoredFile(storageKey);
        throw error;
      }
    },
  );

  app.get(
    "/invoices",
    { schema: { tags: ["invoices"], summary: "List supplier invoices" } },
    async (request, reply) => {
      requirePermission(request, "invoices.view");
      const query = parse(
        paginationSchema.extend({
          status: z
            .enum([
              "all",
              "UPLOADED",
              "PROCESSING",
              "EXTRACTION_COMPLETED",
              "NEEDS_REVIEW",
              "VERIFIED",
              "STOCK_POSTED",
              "FAILED",
            ])
            .default("all"),
          supplierId: z.string().uuid().optional(),
        }),
        request.query,
      );
      const search = query.search?.trim();
      const where = {
        ...(query.status !== "all" ? { status: query.status as never } : {}),
        ...(query.supplierId ? { supplierId: query.supplierId } : {}),
        ...(search
          ? {
              OR: [
                { invoiceNumber: { contains: search, mode: "insensitive" as const } },
                { originalFilename: { contains: search, mode: "insensitive" as const } },
                { supplier: { name: { contains: search, mode: "insensitive" as const } } },
              ],
            }
          : {}),
      };
      const [total, invoices] = await Promise.all([
        prisma.supplierInvoice.count({ where }),
        prisma.supplierInvoice.findMany({
          where,
          include: invoiceInclude(),
          orderBy: { createdAt: "desc" },
          ...paginationArgs(query),
        }),
      ]);
      return okPage(reply, invoices.map(presentInvoice), pageMeta(query, total));
    },
  );

  app.get(
    "/invoices/:id",
    { schema: { tags: ["invoices"], summary: "Get a supplier invoice with extracted lines" } },
    async (request, reply) => {
      requirePermission(request, "invoices.view");
      const { id } = parse(idParamSchema, request.params);
      const invoice = await prisma.supplierInvoice.findUnique({
        where: { id },
        include: invoiceInclude(),
      });
      if (!invoice) throw errors.notFound("Supplier invoice");
      return ok(reply, presentInvoice(invoice));
    },
  );

  app.get(
    "/invoices/:id/file",
    { schema: { tags: ["invoices"], summary: "Download the private invoice document" } },
    async (request, reply) => {
      requirePermission(request, "invoices.view");
      const { id } = parse(idParamSchema, request.params);
      const invoice = await prisma.supplierInvoice.findUnique({ where: { id } });
      if (!invoice) throw errors.notFound("Supplier invoice");
      const buffer = await readStoredFile(invoice.storageKey);
      return reply
        .header("content-type", invoice.fileType)
        .header("content-disposition", `attachment; filename="${safeDownloadName(invoice.originalFilename)}"`)
        .header("x-content-type-options", "nosniff")
        .header("cache-control", "private, no-store")
        .send(buffer);
    },
  );

  app.post(
    "/invoices/:id/process",
    {
      schema: {
        tags: ["invoices"],
        summary: "Run AI extraction and purchase-order reconciliation (no stock posting)",
      },
    },
    async (request, reply) => {
      const auth = requirePermission(request, "invoices.manage");
      const { id } = parse(idParamSchema, request.params);
      const invoice = await prisma.supplierInvoice.findUnique({ where: { id } });
      if (!invoice) throw errors.notFound("Supplier invoice");
      if (["PROCESSING", "VERIFIED", "STOCK_POSTED"].includes(invoice.status)) {
        throw errors.invalidState(
          invoice.status === "PROCESSING"
            ? "This invoice is already being processed"
            : "A verified or posted invoice cannot be re-processed",
        );
      }

      const job = await prisma.invoiceProcessingJob.create({
        data: {
          invoiceId: id,
          status: "PROCESSING",
          provider: "pending",
          attempts: 1,
          startedAt: new Date(),
        },
      });
      await prisma.supplierInvoice.update({ where: { id }, data: { status: "PROCESSING" } });

      try {
        const buffer = await readStoredFile(invoice.storageKey);
        const extraction = await extractInvoice({
          buffer,
          mimeType: invoice.fileType,
          filename: invoice.originalFilename,
        });

        if (!extraction.data) {
          await prisma.$transaction([
            prisma.invoiceProcessingJob.update({
              where: { id: job.id },
              data: {
                status: "NEEDS_REVIEW",
                provider: extraction.provider,
                finishedAt: new Date(),
                error: extraction.warning ?? null,
              },
            }),
            prisma.supplierInvoice.update({
              where: { id },
              data: { status: "NEEDS_REVIEW" },
            }),
          ]);
          const updated = await prisma.supplierInvoice.findUnique({
            where: { id },
            include: invoiceInclude(),
          });
          return ok(reply, {
            invoice: presentInvoice(updated!),
            warning: extraction.warning,
          });
        }

        const normalized = normalizeExtraction(extraction.data);
        await prisma.$transaction(async (tx) => {
          await tx.supplierInvoiceItem.deleteMany({ where: { invoiceId: id } });
          await tx.supplierInvoiceItem.createMany({
            data: normalized.items.map((item) => ({
              invoiceId: id,
              medicineName: item.medicineName,
              genericFormula: item.genericFormula ?? null,
              categorySuggestion: item.categorySuggestion ?? null,
              batchNumber: item.batchNumber,
              mfgDate: item.mfgDate,
              expiryDate: item.expiryDate,
              quantity: item.quantity,
              unitPrice: money(item.unitPrice),
              mrp: money(item.mrp),
              confidence: item.confidence,
            })),
          });
          await tx.supplierInvoice.update({
            where: { id },
            data: {
              invoiceNumber: normalized.invoiceNumber ?? invoice.invoiceNumber,
              invoiceDate: normalized.invoiceDate ?? invoice.invoiceDate,
              totalAmount:
                normalized.totalAmount != null
                  ? money(normalized.totalAmount)
                  : sumMoney(
                      normalized.items.map((item) => money(item.unitPrice * item.quantity)),
                    ),
              extractedData: {
                supplierName: normalized.supplierName ?? null,
                invoiceNumber: normalized.invoiceNumber ?? null,
                invoiceDate: normalized.invoiceDate?.toISOString().slice(0, 10) ?? null,
                items: normalized.items.map((item) => ({
                  ...item,
                  mfgDate: item.mfgDate?.toISOString().slice(0, 10) ?? null,
                  expiryDate: item.expiryDate?.toISOString().slice(0, 10) ?? null,
                })),
              },
            },
          });
          await rematchInvoice(tx, id);
          const items = await tx.supplierInvoiceItem.findMany({ where: { invoiceId: id } });
          const complete = items.every(
            (item) =>
              item.medicineId != null &&
              item.expiryDate != null &&
              item.batchNumber.length > 0 &&
              Number(item.confidence.toString()) >= 0.8,
          );
          await tx.supplierInvoice.update({
            where: { id },
            data: { status: complete ? "EXTRACTION_COMPLETED" : "NEEDS_REVIEW" },
          });
          await tx.invoiceProcessingJob.update({
            where: { id: job.id },
            data: {
              status: complete ? "EXTRACTION_COMPLETED" : "NEEDS_REVIEW",
              provider: extraction.provider,
              finishedAt: new Date(),
            },
          });
        });

        await writeAudit({
          userId: auth.user.id,
          action: "INVOICE_EXTRACTED",
          module: "invoices",
          entityType: "supplier_invoice",
          entityId: id,
          after: { provider: extraction.provider, lines: normalized.items.length },
          ip: clientIp(request),
          correlationId: request.correlationId,
        });

        const updated = await prisma.supplierInvoice.findUnique({
          where: { id },
          include: invoiceInclude(),
        });
        return ok(reply, { invoice: presentInvoice(updated!) });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Invoice extraction failed";
        await prisma.$transaction([
          prisma.invoiceProcessingJob.update({
            where: { id: job.id },
            data: { status: "FAILED", error: message.slice(0, 1000), finishedAt: new Date() },
          }),
          prisma.supplierInvoice.update({
            where: { id },
            data: { status: "FAILED", notes: message.slice(0, 1000) },
          }),
        ]);
        await writeAudit({
          userId: auth.user.id,
          action: "INVOICE_EXTRACTION_FAILED",
          module: "invoices",
          entityType: "supplier_invoice",
          entityId: id,
          after: { message: message.slice(0, 300) },
          ip: clientIp(request),
          correlationId: request.correlationId,
        });
        throw error;
      }
    },
  );

  app.patch(
    "/invoices/:id/items",
    { schema: { tags: ["invoices"], summary: "Manually correct extracted invoice lines" } },
    async (request, reply) => {
      const auth = requirePermission(request, "invoices.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(editItemsSchema, request.body);
      const invoice = await prisma.supplierInvoice.findUnique({ where: { id } });
      if (!invoice) throw errors.notFound("Supplier invoice");
      if (!["UPLOADED", "EXTRACTION_COMPLETED", "NEEDS_REVIEW", "FAILED"].includes(invoice.status)) {
        throw errors.invalidState("This invoice can no longer be edited");
      }

      for (const item of body.items) {
        if (item.medicineId) {
          const medicine = await prisma.medicine.findUnique({ where: { id: item.medicineId } });
          if (!medicine) throw errors.validation("A selected medicine does not exist");
        }
      }

      await prisma.$transaction(async (tx) => {
        await tx.supplierInvoiceItem.deleteMany({ where: { invoiceId: id } });
        await tx.supplierInvoiceItem.createMany({
          data: body.items.map((item) => ({
            invoiceId: id,
            medicineId: item.medicineId ?? null,
            medicineName: item.medicineName,
            genericFormula: item.genericFormula ?? null,
            categorySuggestion: item.categorySuggestion ?? null,
            batchNumber: item.batchNumber,
            mfgDate: parseLooseDate(item.mfgDate),
            expiryDate: parseLooseDate(item.expiryDate),
            quantity: item.quantity,
            unitPrice: money(item.unitPrice),
            mrp: money(item.mrp),
            confidence: item.medicineId ? 1 : 0.5,
            note: item.note ?? null,
          })),
        });
        await tx.supplierInvoice.update({
          where: { id },
          data: {
            ...(body.supplierId !== undefined ? { supplierId: body.supplierId } : {}),
            ...(body.purchaseOrderId !== undefined
              ? { purchaseOrderId: body.purchaseOrderId }
              : {}),
            ...(body.invoiceNumber !== undefined ? { invoiceNumber: body.invoiceNumber } : {}),
            ...(body.invoiceDate !== undefined
              ? { invoiceDate: parseLooseDate(body.invoiceDate) }
              : {}),
            totalAmount: sumMoney(
              body.items.map((item) => money(item.unitPrice * item.quantity)),
            ),
            status: "NEEDS_REVIEW",
          },
        });
        await rematchInvoice(tx, id);
      });

      await writeAudit({
        userId: auth.user.id,
        action: "INVOICE_ITEMS_EDITED",
        module: "invoices",
        entityType: "supplier_invoice",
        entityId: id,
        after: { lines: body.items.length },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      const updated = await prisma.supplierInvoice.findUnique({
        where: { id },
        include: invoiceInclude(),
      });
      return ok(reply, presentInvoice(updated!));
    },
  );

  app.post(
    "/invoices/:id/verify",
    { schema: { tags: ["invoices"], summary: "Pharmacist verification (no stock yet)" } },
    async (request, reply) => {
      const auth = requirePermission(request, "invoices.manage");
      const { id } = parse(idParamSchema, request.params);
      const context = await getOperationalContext();

      const invoice = await prisma.supplierInvoice.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!invoice) throw errors.notFound("Supplier invoice");
      if (!["EXTRACTION_COMPLETED", "NEEDS_REVIEW", "FAILED"].includes(invoice.status)) {
        throw errors.invalidState("Only an unverified invoice can be verified");
      }
      if (invoice.items.length === 0) {
        throw errors.invalidState("Add at least one invoice line before verifying");
      }

      for (const item of invoice.items) {
        if (!item.medicineId) {
          throw errors.validation(
            `Line "${item.medicineName}" is not matched to a catalogue medicine`,
          );
        }
        if (!item.batchNumber) {
          throw errors.validation(`Line "${item.medicineName}" is missing a batch number`);
        }
        if (!item.expiryDate) {
          throw errors.validation(`Line "${item.medicineName}" is missing an expiry date`);
        }
        if (item.expiryDate.getTime() <= context.today.getTime()) {
          throw errors.validation(
            `Line "${item.medicineName}" has an expiry date that has already passed`,
          );
        }
      }

      if (invoice.supplierId && invoice.invoiceNumber) {
        const duplicate = await prisma.supplierInvoice.findFirst({
          where: {
            id: { not: id },
            supplierId: invoice.supplierId,
            invoiceNumber: invoice.invoiceNumber,
            status: "STOCK_POSTED",
          },
        });
        if (duplicate) {
          throw errors.conflict("A posted invoice with this supplier and invoice number exists");
        }
      }

      const total = sumMoney(
        invoice.items.map((item) => money(Number(item.unitPrice.toString()) * item.quantity)),
      );
      const updated = await prisma.supplierInvoice.update({
        where: { id },
        data: {
          status: "VERIFIED",
          verifiedById: auth.user.id,
          verifiedAt: new Date(),
          totalAmount: total,
        },
        include: invoiceInclude(),
      });

      await writeAudit({
        userId: auth.user.id,
        action: "INVOICE_VERIFIED",
        module: "invoices",
        entityType: "supplier_invoice",
        entityId: id,
        after: { totalAmount: total.toString(), lines: invoice.items.length },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      return ok(reply, presentInvoice(updated));
    },
  );

  app.post(
    "/invoices/:id/post",
    {
      schema: {
        tags: ["invoices"],
        summary: "Post verified invoice stock atomically (batches + movements)",
      },
    },
    async (request, reply) => {
      const auth = requirePermission(request, "invoices.manage");
      const { id } = parse(idParamSchema, request.params);
      const context = await getOperationalContext();

      await prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
          SELECT id, status FROM supplier_invoices WHERE id = ${id}::text FOR UPDATE
        `;
        const header = locked[0];
        if (!header) throw errors.notFound("Supplier invoice");
        if (header.status === "STOCK_POSTED") {
          throw errors.conflict("This invoice has already been posted to stock");
        }
        if (header.status !== "VERIFIED") {
          throw errors.invalidState("Only a verified invoice can be posted to stock");
        }

        const invoice = await tx.supplierInvoice.findUnique({
          where: { id },
          include: { items: true },
        });
        if (!invoice) throw errors.notFound("Supplier invoice");
        if (invoice.items.length === 0) throw errors.invalidState("The invoice has no lines");

        if (invoice.supplierId && invoice.invoiceNumber) {
          const duplicate = await tx.supplierInvoice.findFirst({
            where: {
              id: { not: id },
              supplierId: invoice.supplierId,
              invoiceNumber: invoice.invoiceNumber,
              status: "STOCK_POSTED",
            },
          });
          if (duplicate) {
            throw errors.conflict(
              "A posted invoice with this supplier and invoice number already exists",
            );
          }
        }

        let purchaseOrder: {
          id: string;
          poNumber: string;
          status: string;
          items: Array<{
            id: string;
            medicineId: string;
            orderedQty: number;
            receivedQty: number;
            unitPrice: { toString(): string };
          }>;
        } | null = null;
        let receiptId: string | null = null;

        if (invoice.purchaseOrderId) {
          const poLock = await tx.$queryRaw<Array<{ id: string; status: string }>>`
            SELECT id, status FROM purchase_orders WHERE id = ${invoice.purchaseOrderId}::text FOR UPDATE
          `;
          const poHeader = poLock[0];
          if (!poHeader) throw errors.notFound("Purchase order");
          const po = await tx.purchaseOrder.findUnique({
            where: { id: invoice.purchaseOrderId },
            include: { items: true, receipts: true },
          });
          if (!po) throw errors.notFound("Purchase order");
          purchaseOrder = {
            id: po.id,
            poNumber: po.poNumber,
            status: po.status,
            items: po.items.map((item) => ({
              id: item.id,
              medicineId: item.medicineId,
              orderedQty: item.orderedQty,
              receivedQty: item.receivedQty,
              unitPrice: item.unitPrice,
            })),
          };
          if (!["ORDERED", "PARTIALLY_RECEIVED"].includes(po.status)) {
            throw errors.invalidState(
              "Stock can only be posted against an ordered or partially received purchase order",
            );
          }
          const receipt = await tx.purchaseOrderReceipt.create({
            data: {
              receiptNumber: `GRN-${po.poNumber}-${String(po.receipts.length + 1).padStart(2, "0")}`,
              purchaseOrderId: po.id,
              receivedById: auth.user.id,
              supplierInvoiceId: invoice.id,
              notes: `Supplier invoice ${invoice.invoiceNumber ?? invoice.id} posted`,
            },
          });
          receiptId = receipt.id;
        }

        for (const item of invoice.items) {
          if (!item.medicineId || !item.expiryDate) {
            throw errors.invalidState(
              `Line "${item.medicineName}" is incomplete and cannot be posted`,
            );
          }
          if (item.expiryDate.getTime() <= context.today.getTime()) {
            throw errors.invalidState(`Line "${item.medicineName}" is expired and cannot be posted`);
          }

          const poItem = item.purchaseOrderItemId
            ? purchaseOrder?.items.find((candidate) => candidate.id === item.purchaseOrderItemId)
            : null;
          if (poItem) {
            const outstanding = poItem.orderedQty - poItem.receivedQty;
            if (item.quantity > outstanding) {
              throw errors.validation(
                `Line "${item.medicineName}" exceeds the purchase order outstanding quantity (${outstanding})`,
              );
            }
          }

          const batch = await createBatchWithMovement(tx, {
            medicineId: item.medicineId,
            supplierId: invoice.supplierId,
            batchNumber: item.batchNumber,
            mfgDate: item.mfgDate,
            expiryDate: item.expiryDate,
            quantity: item.quantity,
            purchasePrice: Number(item.unitPrice),
            mrp: Number(item.mrp),
            userId: auth.user.id,
            referenceType: "SUPPLIER_INVOICE",
            referenceId: invoice.id,
            reason: `Supplier invoice ${invoice.invoiceNumber ?? invoice.id}`,
            movementType: "PURCHASE_RECEIPT",
          });

          if (receiptId && poItem) {
            await tx.purchaseOrderReceiptItem.create({
              data: {
                receiptId,
                purchaseOrderItemId: poItem.id,
                batchId: batch.id,
                quantity: item.quantity,
                purchasePrice: Number(item.unitPrice),
                expiryDate: item.expiryDate,
              },
            });
          }

          if (poItem) {
            await tx.purchaseOrderItem.update({
              where: { id: poItem.id },
              data: { receivedQty: { increment: item.quantity } },
            });
          }
        }

        if (purchaseOrder) {
          const items = await tx.purchaseOrderItem.findMany({
            where: { purchaseOrderId: purchaseOrder.id },
          });
          const fullyReceived = items.every((item) => item.receivedQty >= item.orderedQty);
          await tx.purchaseOrder.update({
            where: { id: purchaseOrder.id },
            data: { status: fullyReceived ? "RECEIVED" : "PARTIALLY_RECEIVED" },
          });
        }

        await tx.supplierInvoice.update({
          where: { id },
          data: { status: "STOCK_POSTED", postedAt: new Date() },
        });
      });

      await writeAudit({
        userId: auth.user.id,
        action: "INVOICE_STOCK_POSTED",
        module: "invoices",
        entityType: "supplier_invoice",
        entityId: id,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      const updated = await prisma.supplierInvoice.findUnique({
        where: { id },
        include: invoiceInclude(),
      });
      return ok(reply, presentInvoice(updated!));
    },
  );
}
