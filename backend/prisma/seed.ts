/**
 * Idempotent database seed.
 *
 * Always seeds: permissions, system roles, singleton settings.
 * Seeds demo catalogue/procurement data only when SEED_DEMO_DATA=true.
 * The administrator account is created only when ADMIN_EMAIL and ADMIN_PASSWORD
 * are provided; there is deliberately no default password.
 */
import { PrismaClient } from "@prisma/client";
import { hashPassword, passwordSchema } from "../src/auth/password.js";
import { PERMISSIONS, ROLE_DEFINITIONS } from "../src/auth/permissions.js";
import { env } from "../src/config/env.js";
import { addDaysToDateOnly, todayInTimeZone } from "../src/lib/dates.js";

const prisma = new PrismaClient();
const TODAY = todayInTimeZone("Asia/Karachi");

async function seedPermissionsAndRoles(): Promise<void> {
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
      create: {
        key: role.key,
        name: role.name,
        description: role.description,
        isSystem: true,
      },
    });

    const permissions = await prisma.permission.findMany({
      where: { code: { in: role.permissions } },
      select: { id: true },
    });

    await prisma.rolePermission.deleteMany({ where: { roleId: record.id } });
    await prisma.rolePermission.createMany({
      data: permissions.map((permission) => ({
        roleId: record.id,
        permissionId: permission.id,
      })),
      skipDuplicates: true,
    });
  }
  console.log(`Seeded ${PERMISSIONS.length} permissions and ${ROLE_DEFINITIONS.length} roles`);
}

async function seedSettings(): Promise<void> {
  await prisma.pharmacySetting.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      name: "MediFlow Pharmacy",
      licenseNumber: "DRAP-PH-2026-0042",
      ntnNumber: "4123456-7",
      ownerName: "Dr. Sarah Khan, RPh",
      phone: "+92 21 3456 7890",
      email: "care@mediflow.pk",
      address: "Plot 14, Block 6, Clifton",
      city: "Karachi",
      currency: "PKR",
      timezone: "Asia/Karachi",
      receiptFooterNote: "Get well soon. Medicines once sold are only returnable within 7 days with receipt.",
    },
  });
  await prisma.invoiceSetting.upsert({
    where: { id: "singleton" },
    update: {},
    create: { id: "singleton" },
  });
  await prisma.taxSetting.upsert({
    where: { id: "singleton" },
    update: {},
    create: { id: "singleton", taxEnabled: false, taxRate: 0, taxInclusive: false },
  });
  await prisma.alertSetting.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      expiryLeadDays: 30,
      lowStockThreshold: 50,
      evaluationEnabled: true,
    },
  });
  console.log("Seeded singleton settings");
}

async function seedAdmin(): Promise<void> {
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.ADMIN_PASSWORD;
  if (!email) {
    console.log("ADMIN_EMAIL is not set; skipping administrator provisioning");
    return;
  }
  if (!password) {
    console.warn(
      "ADMIN_PASSWORD is not set; skipping administrator provisioning. Use `npm run provision:admin`.",
    );
    return;
  }
  const passwordCheck = passwordSchema.safeParse(password);
  if (!passwordCheck.success) {
    throw new Error(
      `ADMIN_PASSWORD does not satisfy the password policy: ${passwordCheck.error.issues
        .map((issue) => issue.message)
        .join("; ")}`,
    );
  }

  const role = await prisma.role.findUniqueOrThrow({ where: { key: "ADMIN_PHARMACIST" } });
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        name: env.ADMIN_NAME ?? existing.name,
        roleId: role.id,
        isActive: true,
      },
    });
    console.log(`Administrator ${email} already exists; ensured role and active state`);
    return;
  }

  await prisma.user.create({
    data: {
      name: env.ADMIN_NAME ?? "Pharmacy Administrator",
      email,
      passwordHash: await hashPassword(password),
      roleId: role.id,
    },
  });
  console.log(`Created administrator ${email}`);
}

async function seedDemoCashier(): Promise<void> {
  const email = env.SEED_DEMO_CASHIER_EMAIL?.trim().toLowerCase();
  const password = env.SEED_DEMO_CASHIER_PASSWORD;
  if (!email || !password) return;
  const passwordCheck = passwordSchema.safeParse(password);
  if (!passwordCheck.success) {
    throw new Error("SEED_DEMO_CASHIER_PASSWORD does not satisfy the password policy");
  }
  const role = await prisma.role.findUniqueOrThrow({ where: { key: "CASHIER" } });
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Cashier ${email} already exists`);
    return;
  }
  await prisma.user.create({
    data: {
      name: "Bilal Ahmed",
      email,
      passwordHash: await hashPassword(password),
      roleId: role.id,
    },
  });
  console.log(`Created demo cashier ${email}`);
}

interface DemoMedicine {
  name: string;
  generic: string;
  category: string;
  manufacturer: string;
  barcode: string;
  dosage: string;
  packSize: string;
  unitType: string;
  minStock: number;
  purchase: number;
  mrp: number;
  batches: Array<{ number: string; quantity: number; expiryInDays: number; purchase?: number; mrp?: number }>;
}

const DEMO_MEDICINES: DemoMedicine[] = [
  {
    name: "Panadol 500mg",
    generic: "Paracetamol",
    category: "Tablets",
    manufacturer: "GSK Pakistan",
    barcode: "8964000100011",
    dosage: "500 mg",
    packSize: "10 x 10 tablets",
    unitType: "Pack",
    minStock: 100,
    purchase: 145,
    mrp: 190,
    batches: [
      { number: "PN-2604A", quantity: 240, expiryInDays: 420 },
      { number: "PN-2607B", quantity: 120, expiryInDays: 720 },
    ],
  },
  {
    name: "Augmentin 625mg",
    generic: "Amoxicillin + Clavulanic Acid",
    category: "Tablets",
    manufacturer: "GSK Pakistan",
    barcode: "8964000100028",
    dosage: "625 mg",
    packSize: "2 x 7 tablets",
    unitType: "Pack",
    minStock: 60,
    purchase: 520,
    mrp: 640,
    batches: [{ number: "AG-2602C", quantity: 90, expiryInDays: 260 }],
  },
  {
    name: "Brufen 400mg",
    generic: "Ibuprofen",
    category: "Tablets",
    manufacturer: "Abbott Laboratories",
    barcode: "8964000100035",
    dosage: "400 mg",
    packSize: "10 x 10 tablets",
    unitType: "Pack",
    minStock: 80,
    purchase: 180,
    mrp: 235,
    batches: [{ number: "BR-2601D", quantity: 30, expiryInDays: 18 }],
  },
  {
    name: "Risek 20mg",
    generic: "Omeprazole",
    category: "Capsules",
    manufacturer: "Getz Pharma",
    barcode: "8964000100042",
    dosage: "20 mg",
    packSize: "2 x 14 capsules",
    unitType: "Pack",
    minStock: 70,
    purchase: 410,
    mrp: 505,
    batches: [{ number: "RS-2605E", quantity: 140, expiryInDays: 380 }],
  },
  {
    name: "Ciproxin 500mg",
    generic: "Ciprofloxacin",
    category: "Tablets",
    manufacturer: "Bayer Pakistan",
    barcode: "8964000100059",
    dosage: "500 mg",
    packSize: "1 x 10 tablets",
    unitType: "Pack",
    minStock: 50,
    purchase: 320,
    mrp: 395,
    batches: [{ number: "CP-2512F", quantity: 12, expiryInDays: -12 }],
  },
  {
    name: "Ventolin Inhaler",
    generic: "Salbutamol",
    category: "Drops",
    manufacturer: "GSK Pakistan",
    barcode: "8964000100066",
    dosage: "100 mcg/dose",
    packSize: "200 doses",
    unitType: "Piece",
    minStock: 25,
    purchase: 640,
    mrp: 780,
    batches: [{ number: "VT-2603G", quantity: 48, expiryInDays: 540 }],
  },
  {
    name: "Insulin Novomix 30",
    generic: "Insulin Aspart",
    category: "Injections",
    manufacturer: "Novo Nordisk",
    barcode: "8964000100073",
    dosage: "100 IU/mL",
    packSize: "3 mL pen",
    unitType: "Piece",
    minStock: 20,
    purchase: 1450,
    mrp: 1720,
    batches: [{ number: "IN-2606H", quantity: 24, expiryInDays: 150 }],
  },
  {
    name: "Hydryllin Syrup",
    generic: "Diphenhydramine",
    category: "Syrups",
    manufacturer: "Searle Pakistan",
    barcode: "8964000100080",
    dosage: "12.5 mg/5 mL",
    packSize: "120 mL bottle",
    unitType: "Bottle",
    minStock: 40,
    purchase: 210,
    mrp: 265,
    batches: [{ number: "HY-2601I", quantity: 64, expiryInDays: 300 }],
  },
  {
    name: "Polyfax Ointment",
    generic: "Polymyxin B + Bacitracin",
    category: "Ointments",
    manufacturer: "GSK Pakistan",
    barcode: "8964000100097",
    dosage: "20 g tube",
    packSize: "20 g",
    unitType: "Piece",
    minStock: 30,
    purchase: 260,
    mrp: 330,
    batches: [{ number: "PF-2604J", quantity: 55, expiryInDays: 600 }],
  },
  {
    name: "Surgical Face Masks",
    generic: "Disposable 3-ply mask",
    category: "Medical Supplies",
    manufacturer: "MediSafe",
    barcode: "8964000100103",
    dosage: "3-ply",
    packSize: "50 masks",
    unitType: "Box",
    minStock: 50,
    purchase: 350,
    mrp: 450,
    batches: [{ number: "MK-2602K", quantity: 18, expiryInDays: 900 }],
  },
  {
    name: "Ensure Vanilla",
    generic: "Nutritional supplement",
    category: "Nutraceuticals",
    manufacturer: "Abbott Laboratories",
    barcode: "8964000100110",
    dosage: "400 g tin",
    packSize: "400 g",
    unitType: "Tin",
    minStock: 20,
    purchase: 2100,
    mrp: 2450,
    batches: [{ number: "EN-2605L", quantity: 26, expiryInDays: 500 }],
  },
  {
    name: "Dettol Antiseptic",
    generic: "Chloroxylenol",
    category: "Medical Supplies",
    manufacturer: "Reckitt Benckiser",
    barcode: "8964000100127",
    dosage: "4.8% w/v",
    packSize: "250 mL",
    unitType: "Bottle",
    minStock: 35,
    purchase: 480,
    mrp: 590,
    batches: [{ number: "DT-2603M", quantity: 42, expiryInDays: 800 }],
  },
];

const CATEGORY_VISUALS: Record<string, { icon: string; color: string; description: string }> = {
  Tablets: { icon: "Pill", color: "var(--brand-blue)", description: "Oral solid dose tablets" },
  Capsules: { icon: "Pill", color: "var(--cyan-bright)", description: "Hard and soft gelatin capsules" },
  Syrups: { icon: "FlaskConical", color: "var(--success)", description: "Oral liquids and suspensions" },
  Injections: { icon: "Syringe", color: "var(--warning)", description: "Sterile injectables and pens" },
  Drops: { icon: "Droplet", color: "#0284c7", description: "Ophthalmic, otic and inhalation drops" },
  Ointments: { icon: "Sparkles", color: "#8b5cf6", description: "Topical semi-solid preparations" },
  Creams: { icon: "Sparkles", color: "#ec4899", description: "Topical creams and emulsions" },
  "Surgical & Devices": { icon: "Stethoscope", color: "#14b8a6", description: "Surgical consumables and devices" },
  Nutraceuticals: { icon: "HeartPulse", color: "#eab308", description: "Supplements and clinical nutrition" },
  "Medical Supplies": { icon: "PackageCheck", color: "#64748b", description: "General medical and hygiene supplies" },
};

async function seedDemoData(): Promise<void> {
  const categoryIds = new Map<string, string>();
  for (const [name, visual] of Object.entries(CATEGORY_VISUALS)) {
    const existing = await prisma.category.findFirst({
      where: { name: { equals: name, mode: "insensitive" } },
    });
    const category =
      existing ??
      (await prisma.category.create({
        data: {
          name,
          description: visual.description,
          icon: visual.icon,
          color: visual.color,
        },
      }));
    categoryIds.set(name, category.id);
  }
  console.log(`Ensured ${categoryIds.size} categories`);

  const supplierSeeds = [
    {
      name: "Muller & Phipps Pakistan",
      contactPerson: "Imran Qureshi",
      phone: "+92 21 111 687 687",
      email: "orders@mullerandphipps.com.pk",
      address: "Korangi Industrial Area",
      city: "Karachi",
      ntn: "0781234-5",
    },
    {
      name: "Pharma Bureau",
      contactPerson: "Sana Malik",
      phone: "+92 42 3577 8899",
      email: "sales@pharmabureau.com.pk",
      address: "Gulberg III",
      city: "Lahore",
      ntn: "1122334-6",
    },
    {
      name: "AGP Limited",
      contactPerson: "Faisal Siddiqui",
      phone: "+92 21 3506 0111",
      email: "supply@agp.com.pk",
      address: "SITE Area",
      city: "Karachi",
      ntn: "2233445-7",
    },
    {
      name: "Highnoon Laboratories",
      contactPerson: "Ayesha Raza",
      phone: "+92 42 3517 8899",
      email: "distribution@highnoon.com.pk",
      address: "Ferozepur Road",
      city: "Lahore",
      ntn: "3344556-8",
    },
  ];

  const supplierIds: string[] = [];
  for (const supplier of supplierSeeds) {
    const record = await prisma.supplier.upsert({
      where: { name: supplier.name },
      update: {},
      create: supplier,
    });
    supplierIds.push(record.id);
  }
  console.log(`Ensured ${supplierIds.length} suppliers`);

  for (const [index, medicine] of DEMO_MEDICINES.entries()) {
    const categoryId = categoryIds.get(medicine.category);
    if (!categoryId) throw new Error(`Unknown demo category ${medicine.category}`);
    const supplierId = supplierIds[index % supplierIds.length]!;

    const record = await prisma.medicine.upsert({
      where: { barcode: medicine.barcode },
      update: {
        name: medicine.name,
        genericFormula: medicine.generic,
        categoryId,
        manufacturer: medicine.manufacturer,
        dosage: medicine.dosage,
        packSize: medicine.packSize,
        unitType: medicine.unitType,
        minStockThreshold: medicine.minStock,
        defaultPurchasePrice: medicine.purchase,
        defaultMrp: medicine.mrp,
      },
      create: {
        name: medicine.name,
        genericFormula: medicine.generic,
        brandName: medicine.name.split(" ")[0] ?? medicine.name,
        categoryId,
        manufacturer: medicine.manufacturer,
        barcode: medicine.barcode,
        dosage: medicine.dosage,
        packSize: medicine.packSize,
        unitType: medicine.unitType,
        minStockThreshold: medicine.minStock,
        defaultPurchasePrice: medicine.purchase,
        defaultMrp: medicine.mrp,
      },
    });

    for (const batch of medicine.batches) {
      const existing = await prisma.medicineBatch.findFirst({
        where: { medicineId: record.id, supplierId, batchNumber: batch.number },
      });
      if (existing) continue;
      const expiryDate = addDaysToDateOnly(TODAY, batch.expiryInDays);
      await prisma.medicineBatch.create({
        data: {
          medicineId: record.id,
          supplierId,
          batchNumber: batch.number,
          mfgDate: addDaysToDateOnly(expiryDate, -540),
          expiryDate,
          purchasePrice: batch.purchase ?? medicine.purchase,
          mrp: batch.mrp ?? medicine.mrp,
          receivedQty: batch.quantity,
          currentQty: batch.quantity,
          status: batch.expiryInDays <= 0 ? "EXPIRED" : "ACTIVE",
          location: `Rack ${String.fromCharCode(65 + (index % 6))}-${(index % 4) + 1}`,
        },
      });
    }
  }
  console.log(`Ensured ${DEMO_MEDICINES.length} medicines with batches`);

  const customers = [
    { name: "Ayesha Siddiqui", phone: "+92 300 1234567", email: "ayesha.s@example.com", address: "Clifton, Karachi" },
    { name: "Hassan Raza", phone: "+92 321 7654321", email: "hassan.raza@example.com", address: "DHA Phase 5, Karachi" },
    { name: "Fatima Noor", phone: "+92 333 2468135", email: "fatima.noor@example.com", address: "Gulshan-e-Iqbal, Karachi" },
    { name: "Walk-in Patient", phone: "", email: "", address: "", isWalkIn: true },
  ];
  for (const customer of customers) {
    const existing = await prisma.customer.findFirst({
      where: { name: customer.name, phone: customer.phone || null },
    });
    if (!existing) {
      await prisma.customer.create({ data: customer });
    }
  }
  console.log(`Ensured ${customers.length} customers`);
}

async function main(): Promise<void> {
  await seedPermissionsAndRoles();
  await seedSettings();
  await seedAdmin();

  if (env.SEED_DEMO_DATA) {
    if (env.NODE_ENV === "production") {
      throw new Error("SEED_DEMO_DATA must not be enabled in production");
    }
    await seedDemoCashier();
    await seedDemoData();
  } else {
    console.log("SEED_DEMO_DATA is false; skipped demo catalogue data");
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
