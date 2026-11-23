import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePermission } from "../../auth/session.js";
import { writeAudit } from "../../lib/audit.js";
import { ok, parse } from "../../lib/http.js";
import { prisma } from "../../lib/prisma.js";
import { ensureSettings, toSettingsView } from "../../services/settings.service.js";
import { clientIp } from "../../plugins/auth-types.js";

const optionalText = (max = 500) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().max(max).nullable().optional(),
  );

const prefixSchema = z
  .string()
  .trim()
  .min(1)
  .max(10)
  .regex(/^[A-Za-z0-9-]+$/, "Use letters, digits or hyphens only");

const updateSettingsSchema = z
  .object({
    pharmacyName: z.string().trim().min(2).max(160).optional(),
    licenseNumber: optionalText(60),
    ntnNumber: optionalText(60),
    ownerName: optionalText(160),
    phone: optionalText(40),
    email: z.preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? null : value),
      z.string().trim().email().max(320).nullable().optional(),
    ),
    address: optionalText(300),
    city: optionalText(80),
    currency: z
      .string()
      .trim()
      .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code")
      .optional(),
    timezone: z
      .string()
      .trim()
      .max(80)
      .refine((value) => {
        try {
          new Intl.DateTimeFormat("en-US", { timeZone: value });
          return true;
        } catch {
          return false;
        }
      }, "Unknown IANA timezone")
      .optional(),
    taxRate: z.coerce.number().min(0).max(100).optional(),
    taxEnabled: z.boolean().optional(),
    taxInclusive: z.boolean().optional(),
    invoicePrefix: prefixSchema.optional(),
    poPrefix: prefixSchema.optional(),
    returnPrefix: prefixSchema.optional(),
    debitPrefix: prefixSchema.optional(),
    numberPadding: z.coerce.number().int().min(1).max(10).optional(),
    includeYear: z.boolean().optional(),
    receiptFooterNote: optionalText(300),
    enableThermalReceipt: z.boolean().optional(),
    enableFefoEnforcement: z.boolean().optional(),
    defaultExpiryAlertDays: z.coerce.number().int().min(1).max(730).optional(),
    globalLowStockThreshold: z.coerce.number().int().min(0).max(1_000_000).optional(),
    alertEvaluationEnabled: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update",
  });

type UpdateSettings = z.infer<typeof updateSettingsSchema>;

async function presentSettings() {
  const settings = await ensureSettings();
  return {
    ...toSettingsView(settings),
    poPrefix: settings.invoice.poPrefix,
    returnPrefix: settings.invoice.returnPrefix,
    debitPrefix: settings.invoice.debitPrefix,
    numberPadding: settings.invoice.numberPadding,
    includeYear: settings.invoice.includeYear,
    alertEvaluationEnabled: settings.alert.evaluationEnabled,
    updatedAt: settings.pharmacy.updatedAt.toISOString(),
  };
}

export async function settingsRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/settings",
    { schema: { tags: ["settings"], summary: "Current pharmacy configuration" } },
    async (request, reply) => {
      requirePermission(request, "settings.view");
      return ok(reply, await presentSettings());
    },
  );

  app.patch(
    "/settings",
    { schema: { tags: ["settings"], summary: "Update pharmacy configuration" } },
    async (request, reply) => {
      const auth = requirePermission(request, "settings.manage");
      const body = parse(updateSettingsSchema, request.body);
      const before = await presentSettings();

      await prisma.$transaction(async (tx) => {
        const pharmacyData = {
          ...(body.pharmacyName !== undefined ? { name: body.pharmacyName } : {}),
          ...(body.licenseNumber !== undefined ? { licenseNumber: body.licenseNumber } : {}),
          ...(body.ntnNumber !== undefined ? { ntnNumber: body.ntnNumber } : {}),
          ...(body.ownerName !== undefined ? { ownerName: body.ownerName } : {}),
          ...(body.phone !== undefined ? { phone: body.phone } : {}),
          ...(body.email !== undefined ? { email: body.email } : {}),
          ...(body.address !== undefined ? { address: body.address } : {}),
          ...(body.city !== undefined ? { city: body.city } : {}),
          ...(body.currency !== undefined ? { currency: body.currency } : {}),
          ...(body.timezone !== undefined ? { timezone: body.timezone } : {}),
          ...(body.receiptFooterNote !== undefined
            ? { receiptFooterNote: body.receiptFooterNote }
            : {}),
          ...(body.enableThermalReceipt !== undefined
            ? { thermalReceiptEnabled: body.enableThermalReceipt }
            : {}),
          ...(body.enableFefoEnforcement !== undefined
            ? { fefoEnforced: body.enableFefoEnforcement }
            : {}),
        };
        if (Object.keys(pharmacyData).length > 0) {
          await tx.pharmacySetting.update({ where: { id: "singleton" }, data: pharmacyData });
        }

        const invoiceData = {
          ...(body.invoicePrefix !== undefined ? { invoicePrefix: body.invoicePrefix } : {}),
          ...(body.poPrefix !== undefined ? { poPrefix: body.poPrefix } : {}),
          ...(body.returnPrefix !== undefined ? { returnPrefix: body.returnPrefix } : {}),
          ...(body.debitPrefix !== undefined ? { debitPrefix: body.debitPrefix } : {}),
          ...(body.numberPadding !== undefined ? { numberPadding: body.numberPadding } : {}),
          ...(body.includeYear !== undefined ? { includeYear: body.includeYear } : {}),
        };
        if (Object.keys(invoiceData).length > 0) {
          await tx.invoiceSetting.update({ where: { id: "singleton" }, data: invoiceData });
        }

        const taxData = {
          ...(body.taxRate !== undefined ? { taxRate: body.taxRate } : {}),
          ...(body.taxEnabled !== undefined ? { taxEnabled: body.taxEnabled } : {}),
          ...(body.taxInclusive !== undefined ? { taxInclusive: body.taxInclusive } : {}),
        };
        if (Object.keys(taxData).length > 0) {
          await tx.taxSetting.update({ where: { id: "singleton" }, data: taxData });
        }

        const alertData = {
          ...(body.defaultExpiryAlertDays !== undefined
            ? { expiryLeadDays: body.defaultExpiryAlertDays }
            : {}),
          ...(body.globalLowStockThreshold !== undefined
            ? { lowStockThreshold: body.globalLowStockThreshold }
            : {}),
          ...(body.alertEvaluationEnabled !== undefined
            ? { evaluationEnabled: body.alertEvaluationEnabled }
            : {}),
        };
        if (Object.keys(alertData).length > 0) {
          await tx.alertSetting.update({ where: { id: "singleton" }, data: alertData });
        }
      });

      const after = await presentSettings();
      await writeAudit({
        userId: auth.user.id,
        action: "SETTINGS_UPDATED",
        module: "settings",
        entityType: "settings",
        entityId: "singleton",
        before,
        after,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      return ok(reply, after);
    },
  );
}
