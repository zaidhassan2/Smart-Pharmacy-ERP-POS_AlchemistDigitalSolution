/** Recompute expiry / low-stock alerts once and print a summary. */
import { prisma } from "../src/lib/prisma.js";
import { evaluateAlerts } from "../src/services/alerts.service.js";

async function main(): Promise<void> {
  const result = await evaluateAlerts();
  console.log(
    `Alert evaluation: ${result.created} created, ${result.reopened} reopened, ${result.updated} updated, ${result.resolved} resolved`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
