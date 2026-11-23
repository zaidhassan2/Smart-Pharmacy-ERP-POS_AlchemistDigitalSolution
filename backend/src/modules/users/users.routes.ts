import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { passwordSchema, hashPassword } from "../../auth/password.js";
import { requirePermission } from "../../auth/session.js";
import { revokeUserSessions } from "../../auth/session.js";
import { writeAudit } from "../../lib/audit.js";
import { errors } from "../../lib/errors.js";
import { created, ok, okPage, parse } from "../../lib/http.js";
import { idParamSchema, pageMeta, paginationArgs, paginationSchema } from "../../lib/pagination.js";
import { prisma } from "../../lib/prisma.js";
import { clientIp } from "../../plugins/auth-types.js";

const roleKeySchema = z.enum(["ADMIN_PHARMACIST", "CASHIER"]);

const userListQuery = paginationSchema.extend({
  role: roleKeySchema.optional(),
  status: z.enum(["all", "active", "inactive"]).default("all"),
});

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(320),
  password: passwordSchema,
  roleKey: roleKeySchema,
});

const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(160).optional(),
    email: z.string().trim().email().max(320).optional(),
    roleKey: roleKeySchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update",
  });

const resetPasswordSchema = z.object({
  newPassword: passwordSchema,
});

type UserWithRole = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  role: { key: string; name: string };
};

function frontendRole(roleKey: string): "admin" | "cashier" {
  return roleKey === "ADMIN_PHARMACIST" ? "admin" : "cashier";
}

function presentUser(user: UserWithRole) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: frontendRole(user.role.key),
    roleKey: user.role.key,
    roleName: user.role.name,
    status: user.isActive ? "Active" : "Inactive",
    isActive: user.isActive,
    lastActive: user.lastLoginAt ? user.lastLoginAt.toISOString() : "Never signed in",
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}

async function roleByKey(key: string) {
  const role = await prisma.role.findUnique({ where: { key } });
  if (!role) throw errors.validation(`Unknown role: ${key}`);
  return role;
}

async function assertNotLastAdmin(userId: string, targetRoleKey: string, willRemainActive: boolean) {
  const current = await prisma.user.findUnique({
    where: { id: userId },
    include: { role: true },
  });
  if (!current) throw errors.notFound("User");
  if (current.role.key !== "ADMIN_PHARMACIST") return;

  const stillAdmin = targetRoleKey === "ADMIN_PHARMACIST" && willRemainActive;
  if (stillAdmin) return;

  const activeAdmins = await prisma.user.count({
    where: { isActive: true, role: { key: "ADMIN_PHARMACIST" }, id: { not: userId } },
  });
  if (activeAdmins === 0) {
    throw errors.conflict("At least one active administrator account must remain");
  }
}

export async function userRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/users",
    { schema: { tags: ["users"], summary: "List staff accounts" } },
    async (request, reply) => {
      requirePermission(request, "users.manage");
      const query = parse(userListQuery, request.query);
      const where = {
        ...(query.role ? { role: { key: query.role } } : {}),
        ...(query.status === "active"
          ? { isActive: true }
          : query.status === "inactive"
            ? { isActive: false }
            : {}),
        ...(query.search
          ? {
              OR: [
                { name: { contains: query.search, mode: "insensitive" as const } },
                { email: { contains: query.search, mode: "insensitive" as const } },
              ],
            }
          : {}),
      };

      const [total, users] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.findMany({
          where,
          include: { role: true },
          orderBy: [{ isActive: "desc" }, { name: "asc" }],
          ...paginationArgs(query),
        }),
      ]);

      return okPage(reply, users.map(presentUser), pageMeta(query, total));
    },
  );

  app.get(
    "/users/roles",
    { schema: { tags: ["users"], summary: "List roles and their permissions" } },
    async (request, reply) => {
      requirePermission(request, "users.manage");
      const roles = await prisma.role.findMany({
        include: {
          permissions: { include: { permission: true } },
          _count: { select: { users: true } },
        },
        orderBy: { name: "asc" },
      });
      return ok(
        reply,
        roles.map((role) => ({
          id: role.id,
          key: role.key,
          name: role.name,
          description: role.description ?? "",
          isSystem: role.isSystem,
          userCount: role._count.users,
          permissions: role.permissions
            .map((entry) => entry.permission.code)
            .sort((a, b) => a.localeCompare(b)),
        })),
      );
    },
  );

  app.post(
    "/users",
    { schema: { tags: ["users"], summary: "Create a staff account" } },
    async (request, reply) => {
      const auth = requirePermission(request, "users.manage");
      const body = parse(createUserSchema, request.body);
      const email = body.email.toLowerCase();
      const role = await roleByKey(body.roleKey);

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) throw errors.duplicate("A user with this email already exists");

      const user = await prisma.user.create({
        data: {
          name: body.name,
          email,
          passwordHash: await hashPassword(body.password),
          roleId: role.id,
        },
        include: { role: true },
      });

      await writeAudit({
        userId: auth.user.id,
        action: "USER_CREATED",
        module: "users",
        entityType: "user",
        entityId: user.id,
        after: { name: user.name, email: user.email, roleKey: role.key },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      return created(reply, presentUser(user));
    },
  );

  app.patch(
    "/users/:id",
    { schema: { tags: ["users"], summary: "Update a staff account" } },
    async (request, reply) => {
      const auth = requirePermission(request, "users.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(updateUserSchema, request.body);

      const current = await prisma.user.findUnique({ where: { id }, include: { role: true } });
      if (!current) throw errors.notFound("User");

      if (id === auth.user.id && body.isActive === false) {
        throw errors.conflict("You cannot deactivate your own account");
      }

      const nextRoleKey = body.roleKey ?? current.role.key;
      const nextActive = body.isActive ?? current.isActive;
      if (nextRoleKey !== current.role.key || nextActive !== current.isActive) {
        await assertNotLastAdmin(id, nextRoleKey, nextActive);
      }

      if (body.email && body.email.toLowerCase() !== current.email) {
        const duplicate = await prisma.user.findUnique({
          where: { email: body.email.toLowerCase() },
        });
        if (duplicate) throw errors.duplicate("A user with this email already exists");
      }

      const role = body.roleKey ? await roleByKey(body.roleKey) : current.role;
      const user = await prisma.user.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.email !== undefined ? { email: body.email.toLowerCase() } : {}),
          ...(body.roleKey !== undefined ? { roleId: role.id } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        },
        include: { role: true },
      });

      // A deactivated or demoted account must not keep an active session.
      if (body.isActive === false || body.roleKey !== undefined) {
        await revokeUserSessions(id);
      }

      await writeAudit({
        userId: auth.user.id,
        action: "USER_UPDATED",
        module: "users",
        entityType: "user",
        entityId: user.id,
        before: {
          name: current.name,
          email: current.email,
          roleKey: current.role.key,
          isActive: current.isActive,
        },
        after: {
          name: user.name,
          email: user.email,
          roleKey: user.role.key,
          isActive: user.isActive,
        },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      return ok(reply, presentUser(user));
    },
  );

  app.post(
    "/users/:id/reset-password",
    { schema: { tags: ["users"], summary: "Administrator password reset" } },
    async (request, reply) => {
      const auth = requirePermission(request, "users.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(resetPasswordSchema, request.body);

      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) throw errors.notFound("User");

      await prisma.user.update({
        where: { id },
        data: {
          passwordHash: await hashPassword(body.newPassword),
          passwordChangedAt: new Date(),
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
      await revokeUserSessions(id);

      await writeAudit({
        userId: auth.user.id,
        action: "USER_PASSWORD_RESET",
        module: "users",
        entityType: "user",
        entityId: id,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      return ok(reply, { reset: true });
    },
  );

  app.post(
    "/users/:id/unlock",
    { schema: { tags: ["users"], summary: "Clear a login lockout" } },
    async (request, reply) => {
      const auth = requirePermission(request, "users.manage");
      const { id } = parse(idParamSchema, request.params);
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) throw errors.notFound("User");

      await prisma.user.update({
        where: { id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });

      await writeAudit({
        userId: auth.user.id,
        action: "USER_UNLOCKED",
        module: "users",
        entityType: "user",
        entityId: id,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      return ok(reply, { unlocked: true });
    },
  );
}
