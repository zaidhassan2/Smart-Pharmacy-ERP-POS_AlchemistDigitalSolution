import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePermission } from "../../auth/session.js";
import { writeAudit } from "../../lib/audit.js";
import { isDateOnlyString, parseDateOnly } from "../../lib/dates.js";
import { errors } from "../../lib/errors.js";
import { created, ok, parse } from "../../lib/http.js";
import { prisma } from "../../lib/prisma.js";
import { clientIp } from "../../plugins/auth-types.js";
import { presentBatch, presentMedicine } from "../../presenters/index.js";
import { createBatchWithMovement } from "../../services/batch.service.js";
import { getOperationalContext } from "../../services/settings.service.js";
import { parseBarcodePayload } from "./gs1.js";
import { consumeLookupQuota, lookupExternalProduct } from "./lookup.service.js";

const dateOnly = z
  .string()
  .refine((value) => isDateOnlyString(value), "Expected a date in YYYY-MM-DD format")
  .transform((value) => parseDateOnly(value));

const optionalText = (max: number) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().max(max).optional(),
  );

const lookupSchema = z.object({
  symbology: optionalText(40),
  payload: z.string().trim().min(1).max(500),
});

const medicineFieldsSchema = z.object({
  name: z.string().trim().min(2).max(200),
  genericFormula: z.string().trim().min(2).max(300),
  categoryId: z.string().uuid(),
  brandName: optionalText(200),
  manufacturer: optionalText(200),
  barcode: optionalText(64),
  gtin: optionalText(14),
  strength: optionalText(80),
  activeIngredient: optionalText(500),
  registrationNumber: optionalText(80),
  description: optionalText(2000),
  dosage: optionalText(80),
  packSize: optionalText(80),
  unitType: optionalText(60),
  minStockThreshold: z.coerce.number().int().min(0).optional(),
  defaultPurchasePrice: z.coerce.number().min(0).max(10_000_000).optional(),
  defaultMrp: z.coerce.number().min(0).max(10_000_000).optional(),
});

const identifierSchema = z.object({
  kind: z.enum(["GTIN", "BARCODE", "ALIAS"]),
  value: z.string().trim().min(1).max(64),
});

const confirmSchema = z.object({
  scanEventId: z.string().uuid().optional(),
  medicineId: z.string().uuid().optional(),
  medicine: medicineFieldsSchema.optional(),
  identifiers: z.array(identifierSchema).max(10).optional(),
  supplierId: z.string().uuid().optional(),
  batch: z.object({
    batchNumber: z.string().trim().min(1).max(80),
    mfgDate: dateOnly.optional(),
    expiryDate: dateOnly,
    quantity: z.coerce.number().int().positive().max(1_000_000),
    purchasePrice: z.coerce.number().min(0).max(10_000_000),
    mrp: z.coerce.number().min(0).max(10_000_000),
    serialNumber: optionalText(120),
    location: optionalText(80),
  }),
  reason: optionalText(300),
});

const historyQuery = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

/** Normalise GTIN candidates for DB matching (14-digit AI01 value or raw digits). */
function gtinCandidates(parsedGtin: string | undefined, rawPayload: string): string[] {
  const candidates = new Set<string>();
  if (parsedGtin) candidates.add(parsedGtin);
  const digits = rawPayload.replace(/\D/g, "");
  if ([8, 12, 13, 14].includes(digits.length)) candidates.add(digits);
  return [...candidates];
}

export async function scannerRoutes(app: FastifyInstance): Promise<void> {
  // -------------------------------------------------------------------------
  // Lookup: parse a scanned payload and identify the product.
  // -------------------------------------------------------------------------
  app.post(
    "/scanner/lookup",
    {
      schema: {
        tags: ["scanner"],
        summary: "Parse a barcode payload and identify the medicine",
      },
    },
    async (request, reply) => {
      const auth = requirePermission(request, "inventory.scan");
      const body = parse(lookupSchema, request.body);
      const parsed = parseBarcodePayload(body.payload, body.symbology);

      const scanEvent = await prisma.scanEvent.create({
        data: {
          userId: auth.user.id,
          symbology: parsed.symbology ?? body.symbology ?? null,
          rawPayload: parsed.raw.slice(0, 500),
          gtin: parsed.gtin ?? null,
          parsedFields: {
            kind: parsed.kind,
            batch: parsed.batch ?? null,
            serial: parsed.serial ?? null,
            productionDate: parsed.productionDate?.iso ?? null,
            packagingDate: parsed.packagingDate?.iso ?? null,
            bestBefore: parsed.bestBefore?.iso ?? null,
            expiryDate: parsed.expiryDate?.iso ?? null,
            gtinCheckDigitValid: parsed.gtinCheckDigitValid ?? null,
            ai: parsed.ai,
            warnings: parsed.warnings,
          },
          status: "SCANNED",
        },
      });

      // Non-product payloads stop here — never treated as medicine data.
      // Exception: plain-text symbologies (e.g. Code 128 carton codes) can be
      // registered product aliases, so check identifiers before giving up.
      if (parsed.kind === "URL" || parsed.kind === "TEXT") {
        if (parsed.kind === "TEXT") {
          const aliasMatch = await prisma.medicine.findFirst({
            where: { identifiers: { some: { value: parsed.raw.slice(0, 64) } } },
            include: { category: true },
          });
          if (aliasMatch) {
            await prisma.scanEvent.update({
              where: { id: scanEvent.id },
              data: {
                status: "IDENTIFIED",
                lookupSource: "internal",
                matchedMedicineId: aliasMatch.id,
              },
            });
            const context = await getOperationalContext();
            return ok(reply, {
              scanEventId: scanEvent.id,
              parsed,
              match: {
                type: "existing" as const,
                source: "internal" as const,
                medicine: presentMedicine(
                  { ...aliasMatch, batches: [] },
                  { today: context.today, expiryLeadDays: context.expiryLeadDays },
                ),
              },
            });
          }
        }
        await prisma.scanEvent.update({
          where: { id: scanEvent.id },
          data: { status: "FAILED", error: parsed.warnings[0] ?? "Unrecognised payload" },
        });
        return ok(reply, {
          scanEventId: scanEvent.id,
          parsed,
          match: { type: "none" as const, reason: parsed.kind === "URL" ? "url_payload" : "unrecognised" },
        });
      }

      // Priority 1: existing inventory — GTIN column, barcode, alias identifiers.
      const gtins = gtinCandidates(parsed.gtin, parsed.raw);
      const identifierValues = [...new Set([parsed.raw.slice(0, 64), ...gtins])];
      const medicine = await prisma.medicine.findFirst({
        where: {
          OR: [
            ...(parsed.gtin ? [{ gtin: parsed.gtin }] : []),
            { barcode: parsed.raw.slice(0, 64) },
            ...gtins.map((gtin) => ({ barcode: gtin })),
            { identifiers: { some: { value: { in: identifierValues } } } },
          ],
        },
        include: { category: true },
      });

      if (medicine) {
        await prisma.scanEvent.update({
          where: { id: scanEvent.id },
          data: {
            status: "IDENTIFIED",
            lookupSource: "internal",
            matchedMedicineId: medicine.id,
          },
        });
        const context = await getOperationalContext();
        return ok(reply, {
          scanEventId: scanEvent.id,
          parsed,
          match: {
            type: "existing" as const,
            source: "internal" as const,
            medicine: presentMedicine(
              { ...medicine, batches: [] },
              { today: context.today, expiryLeadDays: context.expiryLeadDays },
            ),
          },
        });
      }

      // Priority 2: trusted external lookup by GTIN (rate-limited + cached).
      const lookupGtin = parsed.gtin ?? (gtins.length === 1 ? gtins[0] : undefined);
      if (lookupGtin && /^\d{8,14}$/.test(lookupGtin)) {
        const quotaKey = `${auth.user.id}:${clientIp(request)}`;
        if (!consumeLookupQuota(quotaKey)) {
          return ok(reply, {
            scanEventId: scanEvent.id,
            parsed,
            match: {
              type: "none" as const,
              reason: "rate_limited",
              message: "External product lookup rate limit reached; enter details manually.",
            },
          });
        }
        const hit = await lookupExternalProduct(lookupGtin);
        if (hit) {
          await prisma.scanEvent.update({
            where: { id: scanEvent.id },
            data: { status: "IDENTIFIED", lookupSource: `external:${hit.provider}`, gtin: lookupGtin },
          });
          return ok(reply, {
            scanEventId: scanEvent.id,
            parsed,
            match: {
              type: "external" as const,
              source: `external:${hit.provider}` as const,
              confidence: "external" as const,
              product: hit.product,
            },
          });
        }
      }

      await prisma.scanEvent.update({
        where: { id: scanEvent.id },
        data: { status: "IDENTIFIED", lookupSource: "none" },
      });
      return ok(reply, {
        scanEventId: scanEvent.id,
        parsed,
        match: { type: "none" as const, reason: "not_found" },
      });
    },
  );

  // -------------------------------------------------------------------------
  // Confirm: create/find the medicine and receive the stock batch atomically.
  // -------------------------------------------------------------------------
  app.post(
    "/scanner/confirm",
    {
      schema: {
        tags: ["scanner"],
        summary: "Confirm a scanned product and receive its stock batch",
      },
    },
    async (request, reply) => {
      const auth = requirePermission(request, "inventory.scan");
      const body = parse(confirmSchema, request.body);
      const context = await getOperationalContext();

      if (body.batch.expiryDate.getTime() <= context.today.getTime()) {
        throw errors.validation("Cannot receive stock into an already expired batch");
      }
      if (body.batch.mfgDate && body.batch.mfgDate.getTime() > body.batch.expiryDate.getTime()) {
        throw errors.validation("Manufacturing date cannot be after the expiry date");
      }
      if (body.supplierId) {
        const supplier = await prisma.supplier.findUnique({ where: { id: body.supplierId } });
        if (!supplier || !supplier.isActive) {
          throw errors.validation("The selected supplier is not active");
        }
      }

      const result = await prisma.$transaction(async (tx) => {
        let medicineId = body.medicineId;
        let createdMedicine = false;

        if (medicineId) {
          const existing = await tx.medicine.findUnique({ where: { id: medicineId } });
          if (!existing) throw errors.notFound("Medicine");
          // Enrich only empty identifiers — never overwrite verified data.
          const patch: Record<string, string> = {};
          if (body.medicine?.gtin && !existing.gtin) patch.gtin = body.medicine.gtin;
          if (body.medicine?.barcode && !existing.barcode) patch.barcode = body.medicine.barcode;
          if (Object.keys(patch).length > 0) {
            await tx.medicine.update({ where: { id: medicineId }, data: patch });
          }
        } else {
          if (!body.medicine) {
            throw errors.validation("Medicine details are required to create a new product");
          }
          const input = body.medicine;
          const category = await tx.category.findUnique({ where: { id: input.categoryId } });
          if (!category) throw errors.validation("The selected category does not exist");

          // Duplicate prevention: barcode or GTIN already assigned.
          const orFilters: Array<Record<string, string>> = [];
          if (input.barcode) orFilters.push({ barcode: input.barcode });
          if (input.gtin) orFilters.push({ gtin: input.gtin });
          if (orFilters.length > 0) {
            const duplicate = await tx.medicine.findFirst({ where: { OR: orFilters } });
            if (duplicate) {
              throw errors.conflict(
                "A medicine with this barcode/GTIN already exists. Select the existing product instead of creating a duplicate.",
                { existingMedicineId: duplicate.id, existingName: duplicate.name },
              );
            }
          }

          const medicine = await tx.medicine.create({
            data: {
              name: input.name,
              genericFormula: input.genericFormula,
              brandName: input.brandName ?? null,
              categoryId: input.categoryId,
              manufacturer: input.manufacturer ?? null,
              barcode: input.barcode ?? null,
              gtin: input.gtin ?? null,
              strength: input.strength ?? null,
              activeIngredient: input.activeIngredient ?? null,
              registrationNumber: input.registrationNumber ?? null,
              description: input.description ?? null,
              dosage: input.dosage ?? null,
              packSize: input.packSize ?? null,
              unitType: input.unitType ?? "Pack",
              minStockThreshold: input.minStockThreshold ?? null,
              defaultPurchasePrice: input.defaultPurchasePrice ?? body.batch.purchasePrice,
              defaultMrp: input.defaultMrp ?? body.batch.mrp,
            },
          });
          medicineId = medicine.id;
          createdMedicine = true;
        }

        if (!medicineId) throw errors.validation("A medicine is required");

        // Register barcode identifiers (scanned aliases, GTINs, extra codes).
        // A value already bound to a different medicine is a hard conflict —
        // identifiers are never silently moved between products.
        const identifierInputs: Array<{ kind: string; value: string }> = [
          ...(body.identifiers ?? []),
        ];
        if (body.medicine?.gtin) {
          identifierInputs.push({ kind: "GTIN", value: body.medicine.gtin });
        }
        if (body.medicine?.barcode && body.medicine.barcode !== body.medicine.gtin) {
          identifierInputs.push({ kind: "BARCODE", value: body.medicine.barcode });
        }
        for (const identifier of identifierInputs) {
          const value = identifier.value.trim();
          if (!value) continue;
          const existing = await tx.medicineIdentifier.findUnique({ where: { value } });
          if (existing && existing.medicineId !== medicineId) {
            throw errors.conflict(
              `Identifier "${value}" is already assigned to another medicine`,
              { identifier: value, existingMedicineId: existing.medicineId },
            );
          }
          await tx.medicineIdentifier.upsert({
            where: { value },
            update: {},
            create: {
              medicineId,
              kind: identifier.kind,
              value,
              source: "SCAN",
            },
          });
        }

        const batch = await createBatchWithMovement(tx, {
          medicineId,
          supplierId: body.supplierId ?? null,
          batchNumber: body.batch.batchNumber,
          mfgDate: body.batch.mfgDate ?? null,
          expiryDate: body.batch.expiryDate,
          quantity: body.batch.quantity,
          purchasePrice: body.batch.purchasePrice,
          mrp: body.batch.mrp,
          location: body.batch.location ?? null,
          serialNumber: body.batch.serialNumber ?? null,
          userId: auth.user.id,
          referenceType: "SCANNER",
          referenceId: body.scanEventId ?? null,
          reason: body.reason ?? "Scanned goods inward",
          movementType: "PURCHASE_RECEIPT",
        });

        return { batch, medicineId, createdMedicine };
      });

      // Link the scan event to the confirmed records (best-effort, outside tx).
      if (body.scanEventId) {
        await prisma.scanEvent
          .update({
            where: { id: body.scanEventId },
            data: {
              status: "CONFIRMED",
              medicineId: result.medicineId,
              batchId: result.batch.id,
              confirmedAt: new Date(),
            },
          })
          .catch(() => undefined);
      }

      await writeAudit({
        userId: auth.user.id,
        action: "SCAN_STOCK_RECEIVED",
        module: "inventory",
        entityType: "medicine_batch",
        entityId: result.batch.id,
        after: {
          medicineId: result.medicineId,
          createdMedicine: result.createdMedicine,
          batchNumber: result.batch.batchNumber,
          quantity: body.batch.quantity,
          scanEventId: body.scanEventId ?? null,
        },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      const medicine = await prisma.medicine.findUnique({
        where: { id: result.medicineId },
        include: { category: true },
      });
      return created(reply, {
        batch: presentBatch(result.batch, {
          today: context.today,
          expiryLeadDays: context.expiryLeadDays,
        }),
        medicine: medicine
          ? presentMedicine({ ...medicine, batches: [] }, {
              today: context.today,
              expiryLeadDays: context.expiryLeadDays,
            })
          : null,
      });
    },
  );

  // -------------------------------------------------------------------------
  // History: recent scan events for the scanner UI.
  // -------------------------------------------------------------------------
  app.get(
    "/scanner/history",
    {
      schema: {
        tags: ["scanner"],
        summary: "List recent scanner events",
      },
    },
    async (request, reply) => {
      requirePermission(request, "inventory.scan");
      const query = parse(historyQuery, request.query);
      const events = await prisma.scanEvent.findMany({
        orderBy: { createdAt: "desc" },
        take: query.limit,
        include: {
          user: { select: { name: true } },
          matchedMedicine: { select: { id: true, name: true } },
          medicine: { select: { id: true, name: true } },
        },
      });
      return ok(reply, {
        events: events.map((event) => ({
          id: event.id,
          createdAt: event.createdAt,
          userName: event.user.name,
          symbology: event.symbology,
          rawPayload: event.rawPayload.slice(0, 120),
          gtin: event.gtin,
          parsedFields: event.parsedFields,
          lookupSource: event.lookupSource,
          status: event.status,
          error: event.error,
          matchedMedicine: event.matchedMedicine,
          medicine: event.medicine,
          confirmedAt: event.confirmedAt,
        })),
      });
    },
  );
}
