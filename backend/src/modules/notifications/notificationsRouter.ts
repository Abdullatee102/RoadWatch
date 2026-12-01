import { Router } from "express";
import { z } from "zod";
import { paginationQuerySchema, uuidSchema } from "@roadwatch/shared";
import type { DbClient } from "../../config/db.js";
import { validateParams, validateQuery } from "../../middleware/validate.js";
import { notFound } from "../../utils/errors.js";
import { sendSuccess } from "../../utils/response.js";

const listNotificationsSchema = paginationQuerySchema.extend({
  unreadOnly: z.enum(["true", "false"]).optional(),
});

const idParamSchema = z.object({ id: uuidSchema });

export function createNotificationsRouter(db: DbClient): Router {
  const router = Router();

  router.get("/", validateQuery(listNotificationsSchema), async (req, res, next) => {
    try {
      const q = listNotificationsSchema.parse(req.query);
      const userId = req.auth!.userId;
      const offset = (q.page - 1) * q.limit;
      const unreadFilter = q.unreadOnly === "true" ? "AND read_at IS NULL" : "";

      const summaryRes = await db.query<{ total: string; unread_count: string }>(
        `SELECT
           COUNT(*)::text AS total,
           COUNT(*) FILTER (WHERE read_at IS NULL)::text AS unread_count
         FROM public.notifications
         WHERE user_id = $1 ${unreadFilter}`,
        [userId]
      );

      const rowsRes = await db.query(
        `SELECT id, notification_type, title, body, related_entity_type, related_entity_id, read_at, created_at
         FROM public.notifications
         WHERE user_id = $1 ${unreadFilter}
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [userId, q.limit, offset]
      );

      const total = Number(summaryRes.rows[0]?.total ?? 0);
      sendSuccess(
        res,
        {
          unreadCount: Number(summaryRes.rows[0]?.unread_count ?? 0),
          items: rowsRes.rows,
        },
        200,
        {
          page: q.page,
          limit: q.limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / q.limit)),
        }
      );
    } catch (err) {
      next(err);
    }
  });

  router.patch("/:id/read", validateParams(idParamSchema), async (req, res, next) => {
    try {
      const result = await db.query(
        `UPDATE public.notifications
         SET read_at = COALESCE(read_at, now())
         WHERE id = $1 AND user_id = $2
         RETURNING id, read_at`,
        [req.params.id, req.auth!.userId]
      );
      if (result.rowCount === 0) {
        throw notFound("Notification not found");
      }
      sendSuccess(res, result.rows[0]);
    } catch (err) {
      next(err);
    }
  });

  router.post("/read-all", async (req, res, next) => {
    try {
      const result = await db.query(
        `UPDATE public.notifications
         SET read_at = now()
         WHERE user_id = $1 AND read_at IS NULL`,
        [req.auth!.userId]
      );
      sendSuccess(res, { updatedCount: result.rowCount ?? 0 });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
