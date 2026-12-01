import { Router } from "express";
import { z } from "zod";
import {
  assignUserRoleSchema,
  createCategorySchema,
  paginationQuerySchema,
  updateCategorySchema,
  uuidSchema,
} from "@roadwatch/shared";
import type { DbClient } from "../../config/db.js";
import { requireAdminOrAbove, requirePermission } from "../../middleware/rbac.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import { badRequest, forbidden, notFound } from "../../utils/errors.js";
import { sendSuccess } from "../../utils/response.js";

const idParamSchema = z.object({ id: uuidSchema });

export function createAdminRouter(
  db: DbClient,
  withTransaction: <T>(fn: (c: DbClient) => Promise<T>) => Promise<T>
): Router {
  const router = Router();
  router.use(requireAdminOrAbove);

  router.get(
    "/users",
    requirePermission("admin:manage_users"),
    validateQuery(paginationQuerySchema),
    async (req, res, next) => {
      try {
        const page = Number(req.query.page ?? 1);
        const limit = Number(req.query.limit ?? 20);
        const offset = (page - 1) * limit;

        const countRes = await db.query<{ total: string }>(
          `SELECT COUNT(*)::text AS total FROM public.profiles`
        );
        const total = Number(countRes.rows[0]?.total ?? 0);

        const usersRes = await db.query(
          `SELECT
           p.id, p.display_name, p.username, p.account_status, p.created_at,
           COALESCE(array_agg(r.slug) FILTER (WHERE ur.revoked_at IS NULL AND r.slug IS NOT NULL), '{}') AS roles
         FROM public.profiles p
         LEFT JOIN public.user_roles ur ON ur.user_id = p.id AND ur.revoked_at IS NULL
         LEFT JOIN public.roles r ON r.id = ur.role_id
         GROUP BY p.id
         ORDER BY p.created_at DESC
         LIMIT $1 OFFSET $2`,
          [limit, offset]
        );

        sendSuccess(res, usersRes.rows, 200, {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/users/:id/roles",
    requirePermission("admin:manage_users"),
    validateParams(idParamSchema),
    validateBody(assignUserRoleSchema),
    async (req, res, next) => {
      try {
        const targetUserId = req.params.id;
        const actorId = req.auth!.userId;
        const { roleSlug } = req.body as { roleSlug: string };

        if (targetUserId === actorId) {
          throw forbidden("Users cannot modify their own roles");
        }

        if (
          roleSlug === "super_administrator" &&
          !(req.auth!.roles ?? []).includes("super_administrator")
        ) {
          throw forbidden("Only a super administrator may assign the super_administrator role");
        }

        const updated = await withTransaction(async (tx) => {
          const roleRes = await tx.query<{ id: string }>(
            `SELECT id FROM public.roles WHERE slug = $1 LIMIT 1`,
            [roleSlug]
          );
          if (roleRes.rowCount === 0) {
            throw badRequest("Unknown role slug");
          }

          await tx.query(
            `UPDATE public.user_roles
             SET revoked_at = now()
             WHERE user_id = $1 AND revoked_at IS NULL`,
            [targetUserId]
          );

          await tx.query(
            `INSERT INTO public.user_roles (user_id, role_id, assigned_by)
             VALUES ($1, $2, $3)`,
            [targetUserId, roleRes.rows[0].id, actorId]
          );

          return { userId: targetUserId, assignedRole: roleSlug };
        });

        sendSuccess(res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/categories",
    requirePermission("admin:manage_categories"),
    validateBody(createCategorySchema),
    async (req, res, next) => {
      try {
        const body = req.body as z.infer<typeof createCategorySchema>;
        const result = await db.query(
          `INSERT INTO public.hazard_categories (slug, name, description, icon_name, display_order)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, slug, name, description, icon_name, display_order, is_active`,
          [body.slug, body.name, body.description, body.iconName, body.displayOrder]
        );
        sendSuccess(res, result.rows[0], 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/categories/:id",
    requirePermission("admin:manage_categories"),
    validateParams(idParamSchema),
    validateBody(updateCategorySchema),
    async (req, res, next) => {
      try {
        const body = req.body as z.infer<typeof updateCategorySchema>;
        const updates: string[] = [];
        const values: unknown[] = [];

        if (body.name !== undefined) {
          values.push(body.name);
          updates.push(`name = $${values.length}`);
        }
        if (body.description !== undefined) {
          values.push(body.description);
          updates.push(`description = $${values.length}`);
        }
        if (body.iconName !== undefined) {
          values.push(body.iconName);
          updates.push(`icon_name = $${values.length}`);
        }
        if (body.displayOrder !== undefined) {
          values.push(body.displayOrder);
          updates.push(`display_order = $${values.length}`);
        }
        if (body.isActive !== undefined) {
          values.push(body.isActive);
          updates.push(`is_active = $${values.length}`);
        }

        if (updates.length === 0) {
          throw badRequest("At least one category field must be provided");
        }

        values.push(req.params.id);
        const result = await db.query(
          `UPDATE public.hazard_categories
           SET ${updates.join(", ")}
           WHERE id = $${values.length}
           RETURNING id, slug, name, description, icon_name, display_order, is_active`,
          values
        );

        if (result.rowCount === 0) {
          throw notFound("Category not found");
        }
        sendSuccess(res, result.rows[0]);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get("/config", async (_req, res, next) => {
    try {
      const result = await db.query(
        `SELECT key, value, description, updated_at FROM public.platform_config ORDER BY key ASC`
      );
      sendSuccess(res, result.rows);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
