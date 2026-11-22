import type { FastifyInstance, InjectOptions } from "fastify";
import { buildApp } from "../../src/app.js";
import { TEST_ADMIN, TEST_CASHIER } from "../test-env.js";

export interface TestAuth {
  cookie: string;
  csrf: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    permissions: string[];
  };
}

export async function makeApp(): Promise<FastifyInstance> {
  return buildApp({ logger: false, enableDocs: false, enableRateLimit: false });
}

export async function login(
  app: FastifyInstance,
  email = TEST_ADMIN.email,
  password = TEST_ADMIN.password,
): Promise<TestAuth> {
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/auth/login",
    payload: { email, password },
  });
  if (response.statusCode !== 200) {
    throw new Error(`Login failed (${response.statusCode}): ${response.body}`);
  }
  const body = response.json() as {
    data: { user: TestAuth["user"]; csrfToken: string };
  };
  const cookie = response.cookies.map((entry) => `${entry.name}=${entry.value}`).join("; ");
  return { cookie, csrf: body.data.csrfToken, user: body.data.user };
}

export async function loginAdmin(app: FastifyInstance): Promise<TestAuth> {
  return login(app, TEST_ADMIN.email, TEST_ADMIN.password);
}

export async function loginCashier(app: FastifyInstance): Promise<TestAuth> {
  return login(app, TEST_CASHIER.email, TEST_CASHIER.password);
}

export async function api(
  app: FastifyInstance,
  auth: TestAuth | null,
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  url: string,
  payload?: unknown,
  headers: Record<string, string> = {},
) {
  const mutation = ["POST", "PATCH", "PUT", "DELETE"].includes(method);
  const options: InjectOptions = {
    method,
    url: url.startsWith("/api/") ? url : `/api/v1${url}`,
    headers: {
      ...(auth ? { cookie: auth.cookie } : {}),
      ...(mutation && auth ? { "x-csrf-token": auth.csrf } : {}),
      ...headers,
    },
    ...(payload !== undefined ? { payload: payload as InjectOptions["payload"] } : {}),
  };
  return app.inject(options);
}

export function multipartBody(
  fields: Record<string, string>,
  file: { field: string; filename: string; contentType: string; content: Buffer },
): { payload: Buffer; contentType: string } {
  const boundary = `----mediflowtest${Date.now()}`;
  const parts: Buffer[] = [];
  for (const [name, value] of Object.entries(fields)) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`,
      ),
    );
  }
  parts.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${file.field}"; filename="${file.filename}"\r\nContent-Type: ${file.contentType}\r\n\r\n`,
    ),
  );
  parts.push(file.content);
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`));
  return {
    payload: Buffer.concat(parts),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}
