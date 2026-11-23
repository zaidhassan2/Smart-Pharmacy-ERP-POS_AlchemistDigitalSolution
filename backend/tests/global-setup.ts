import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { TEST_DATABASE_URL } from "./test-env.js";

export default function globalSetup(): void {
  const prismaBin = resolve("node_modules/.bin/prisma");
  execFileSync(prismaBin, ["migrate", "deploy"], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  });
}
