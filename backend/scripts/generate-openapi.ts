/** Generate docs/openapi.json from the registered Fastify routes. */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { buildApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

async function main(): Promise<void> {
  const app = await buildApp({ logger: false, enableDocs: true, enableRateLimit: false });
  await app.ready();
  const spec = app.swagger();
  const target = resolve("docs/openapi.json");
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, `${JSON.stringify(spec, null, 2)}\n`, "utf8");
  console.log(`Wrote ${target}`);
  await app.close();
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
