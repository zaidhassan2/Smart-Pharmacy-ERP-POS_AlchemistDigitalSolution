import type { FastifyReply, FastifyRequest } from "fastify";
import type { AuthContext } from "../auth/session.js";

declare module "fastify" {
  interface FastifyRequest {
    auth: AuthContext | null;
    correlationId: string;
  }
  interface FastifyContextConfig {
    /** Route is reachable without a session. */
    public?: boolean;
    /** Skip CSRF verification (used by the login endpoint). */
    skipCsrf?: boolean;
  }
}

export function clientIp(request: FastifyRequest): string {
  const forwarded = request.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0]?.trim() ?? request.ip;
  }
  return request.ip;
}

export function setSessionCookies(
  reply: FastifyReply,
  input: {
    sessionCookieName: string;
    csrfCookieName: string;
    token: string;
    csrfToken: string;
    expiresAt: Date;
    secure: boolean;
    sameSite: "lax" | "strict" | "none";
  },
): void {
  reply.setCookie(input.sessionCookieName, input.token, {
    httpOnly: true,
    secure: input.secure,
    sameSite: input.sameSite,
    path: "/",
    expires: input.expiresAt,
  });
  reply.setCookie(input.csrfCookieName, input.csrfToken, {
    httpOnly: false,
    secure: input.secure,
    sameSite: input.sameSite,
    path: "/",
    expires: input.expiresAt,
  });
}

export function clearSessionCookies(
  reply: FastifyReply,
  sessionCookieName: string,
  csrfCookieName: string,
): void {
  reply.clearCookie(sessionCookieName, { path: "/" });
  reply.clearCookie(csrfCookieName, { path: "/" });
}
