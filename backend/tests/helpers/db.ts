import type { BatchStatus, Prisma } from "@prisma/client";
import { hashPassword } from "../../src/auth/password.js";
import { PERMISSIONS, ROLE_DEFINITIONS } from "../../src/auth/permissions.js";
import { addDaysToDateOnly, todayInTimeZone } from "../../src/lib/dates.js";
import { prisma } from "../../src/lib/prisma.js";
import { ensureSettings } from "../../src/services/settings.service.js";
import { TEST_ADMIN, TEST_CASHIER } from "../test-env.js";

export const TODAY = todayInTimeZone("Asia/Karachi");

export async function resetDatabase(): Promise<void> {
  const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  `;
  if (tables.length > 0) {
    const list = tables.map((table) => `"${table.tablename}"`).join(", ");
    await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
  }
  await seedCore();
}

export async function seedCore(): Promise<void> {
  for (const permission of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: permission.code },
      update: { module: permission.module, description: permission.description },
      create: permission,
    });
  }
  for (const role of ROLE_DEFINITIONS) {
    const record = await prisma.role.upsert({
      where: { key: role.key },
      update: { name: role.name, description: role.description, isSystem: true },
      create: { key: role.key, name: role.name, description: role.description, isSystem: true },
    });
    const permissions = await prisma.permission.findMany({
      where: { code: { in: role.permissions } },
      select: { id: true },
    });
    await prisma.rolePermission.deleteMany({ where: { roleId: record.id } });
    await prisma.rolePermission.createMany({
      data: permissions.map((permission) => ({ roleId: record.id, permissionId: permission.id })),
      skipDuplicates: true,
    });
  }
  await ensureSettings();
}

export async function createUser(input: {
  email: string;
  password: string;
  name: string;
  roleKey?: "ADMIN_PHARMACIST" | "CASHIER";
  isActive?: boolean;
}) {
  const role = await prisma.role.findUniqueOrThrow({
    where: { key: input.roleKey ?? "ADMIN_PHARMACIST" },
  });
  return prisma.user.create({
    data: {
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: await hashPassword(input.password),
      roleId: role.id,
      isActive: input.isActive ?? true,
    },
  });
}

export async function createAdmin() {
  return createUser({ ...TEST_ADMIN, roleKey: "ADMIN_PHARMACIST" });
}

export async function createCashier() {
  return createUser({ ...TEST_CASHIER, roleKey: "CASHIER" });
}

export async function createCategory(name = "Tablets") {
  const existing = await prisma.category.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
  });
  return existing ?? prisma.category.create({ data: { name } });
}

export async function createSupplier(name = "Test Supplier") {
  return prisma.supplier.upsert({ where: { name }, update: {}, create: { name } });
}

export async function createMedicine(input: {
  name?: string;
  categoryId: string;
  barcode?: string;
  purchasePrice?: number;
  mrp?: number;
  minStockThreshold?: number;
}) {
  return prisma.medicine.create({
    data: {
      name: input.name ?? "Test Paracetamol 500mg",
      genericFormula: "Paracetamol",
      categoryId: input.categoryId,
      barcode: input.barcode ?? `TEST-${Date.now()}-${Math.random()}`,
      defaultPurchasePrice: input.purchasePrice ?? 100,
      defaultMrp: input.mrp ?? 150,
      minStockThreshold: input.minStockThreshold ?? 10,
    },
  });
}

export async function createBatch(input: {
  medicineId: string;
  supplierId?: string | null;
  batchNumber?: string;
  quantity: number;
  expiryInDays: number;
  purchasePrice?: number;
  mrp?: number;
  status?: BatchStatus;
  currentQty?: number;
}) {
  const expiryDate = addDaysToDateOnly(TODAY, input.expiryInDays);
  return prisma.medicineBatch.create({
    data: {
      medicineId: input.medicineId,
      supplierId: input.supplierId ?? null,
      batchNumber: input.batchNumber ?? `B-${Date.now()}-${Math.random()}`,
      expiryDate,
      mfgDate: addDaysToDateOnly(expiryDate, -365),
      purchasePrice: input.purchasePrice ?? 100,
      mrp: input.mrp ?? 150,
      receivedQty: input.quantity,
      currentQty: input.currentQty ?? input.quantity,
      status: input.status ?? "ACTIVE",
    },
  });
}

export async function createCustomer(name = "Test Customer") {
  return prisma.customer.create({ data: { name, phone: "+92 300 0000000" } });
}

export async function setTax(enabled: boolean, rate: number, inclusive = false) {
  await prisma.taxSetting.update({
    where: { id: "singleton" },
    data: { taxEnabled: enabled, taxRate: rate, taxInclusive: inclusive },
  });
}

export function payload<T>(response: { json: () => unknown }): T {
  return (response.json() as { data: T }).data;
}

export type Json = Prisma.JsonValue;
