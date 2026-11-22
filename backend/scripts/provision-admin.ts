/**
 * Provision (or repair) the initial administrator account.
 *
 * Usage:
 *   npm run provision:admin
 *   npm run provision:admin -- --email admin@example.com --name "Admin" --password "…"
 *
 * Values fall back to ADMIN_EMAIL / ADMIN_NAME / ADMIN_PASSWORD. Passwords are never
 * logged. Running again with a password rotates it and revokes existing sessions.
 */
import { PrismaClient } from "@prisma/client";
import { hashPassword, passwordSchema } from "../src/auth/password.js";
import { env } from "../src/config/env.js";

const prisma = new PrismaClient();

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

async function main(): Promise<void> {
  const email = (arg("email") ?? env.ADMIN_EMAIL)?.trim().toLowerCase();
  const name = arg("name") ?? env.ADMIN_NAME ?? "Pharmacy Administrator";
  const password = arg("password") ?? env.ADMIN_PASSWORD;

  if (!email) {
    throw new Error("Provide --email or set ADMIN_EMAIL");
  }
  if (!password) {
    throw new Error("Provide --password or set ADMIN_PASSWORD (never commit it)");
  }
  const check = passwordSchema.safeParse(password);
  if (!check.success) {
    throw new Error(
      `Password does not satisfy the policy: ${check.error.issues.map((issue) => issue.message).join("; ")}`,
    );
  }

  const role = await prisma.role.findUnique({ where: { key: "ADMIN_PHARMACIST" } });
  if (!role) {
    throw new Error("Roles are not seeded. Run `npm run db:seed` first.");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existing.id },
        data: {
          name,
          roleId: role.id,
          isActive: true,
          passwordHash: await hashPassword(password),
          passwordChangedAt: new Date(),
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
      await tx.userSession.updateMany({
        where: { userId: existing.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
    console.log(`Updated administrator ${email} and revoked existing sessions`);
    return;
  }

  await prisma.user.create({
    data: {
      name,
      email,
      passwordHash: await hashPassword(password),
      roleId: role.id,
    },
  });
  console.log(`Created administrator ${email}`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
