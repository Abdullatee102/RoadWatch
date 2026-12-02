import { Router } from "express";
import {
  paginationQuerySchema,
  updateProfileSchema,
  type UpdateProfileInput,
} from "@roadwatch/shared";
import type { DbClient } from "../../config/db.js";
import { validateBody, validateQuery } from "../../middleware/validate.js";
import { badRequest, conflict, notFound } from "../../utils/errors.js";
import { sendSuccess } from "../../utils/response.js";

export function createMeRouter(db: DbClient): Router {
  const router = Router();

  router.get("/", async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const profileRes = await db.query<{
        id: string;
        display_name: string;
        username: string | null;
        avatar_path: string | null;
        bio: string | null;
        account_status: string;
        created_at: string;
        updated_at: string;
      }>(
        `SELECT id, display_name, username, avatar_path, bio, account_status, created_at, updated_at
         FROM public.profiles WHERE id = $1 LIMIT 1`,
        [userId]
      );

      if (profileRes.rowCount === 0) {
        throw notFound("Profile not found");
      }

      const unreadRes = await db.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM public.notifications
         WHERE user_id = $1 AND read_at IS NULL`,
        [userId]
      );

      sendSuccess(res, {
        profile: profileRes.rows[0],
        roles: req.auth!.roles ?? [],
        permissions: req.auth!.permissions ?? [],
        unreadNotifications: Number(unreadRes.rows[0]?.count ?? 0),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/profile", async (req, res, next) => {
    try {
      const result = await db.query(
        `SELECT id, display_name, username, avatar_path, bio, account_status, created_at, updated_at
         FROM public.profiles WHERE id = $1 LIMIT 1`,
        [req.auth!.userId]
      );
      if (result.rowCount === 0) {
        throw notFound("Profile not found");
      }
      sendSuccess(res, result.rows[0]);
    } catch (err) {
      const pgErr = err as { code?: string; constraint?: string };
      if (pgErr?.code === "23505" && pgErr.constraint === "profiles_username_key") {
        next(conflict("This username is already taken."));
        return;
      }
      next(err);
    }
  });

  router.patch("/profile", validateBody(updateProfileSchema), async (req, res, next) => {
    try {
      const body = req.body as UpdateProfileInput;
      const updates: string[] = [];
      const values: unknown[] = [];

      if (body.displayName !== undefined) {
        values.push(body.displayName);
        updates.push(`display_name = $${values.length}`);
      }
      if (body.username !== undefined) {
        values.push(body.username);
        updates.push(`username = $${values.length}`);
      }
      if (body.bio !== undefined) {
        values.push(body.bio);
        updates.push(`bio = $${values.length}`);
      }
      if (body.avatarPath !== undefined) {
        values.push(body.avatarPath);
        updates.push(`avatar_path = $${values.length}`);
      }

      if (updates.length === 0) {
        throw badRequest("At least one editable profile field must be provided");
      }

      values.push(req.auth!.userId);
      const result = await db.query(
        `UPDATE public.profiles
         SET ${updates.join(", ")}
         WHERE id = $${values.length}
         RETURNING id, display_name, username, avatar_path, bio, account_status, created_at, updated_at`,
        values
      );

      if (result.rowCount === 0) {
        throw notFound("Profile not found");
      }

      sendSuccess(res, result.rows[0]);
    } catch (err) {
      const pgErr = err as { code?: string; constraint?: string };
      if (pgErr?.code === "23505" && pgErr.constraint === "profiles_username_key") {
        next(conflict("This username is already taken."));
        return;
      }
      next(err);
    }
  });

  router.get("/reports", validateQuery(paginationQuerySchema), async (req, res, next) => {
    try {
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 20);
      const offset = (page - 1) * limit;
      const userId = req.auth!.userId;

      const countRes = await db.query<{ total: string }>(
        `SELECT COUNT(*)::text AS total FROM public.hazard_reports WHERE reporter_id = $1`,
        [userId]
      );
      const total = Number(countRes.rows[0]?.total ?? 0);

      const rowsRes = await db.query(
        `SELECT
           hr.id, hr.hazard_id, hr.category_id, hc.slug AS category_slug, hc.name AS category_name,
           hr.description, hr.suggested_severity, hr.moderation_status, hr.rejection_reason,
           hr.is_manual_location, hr.submitted_at, hr.reviewed_at,
           extensions.ST_Y(hr.observed_location::extensions.geometry) AS latitude,
           extensions.ST_X(hr.observed_location::extensions.geometry) AS longitude,
           (SELECT COUNT(*)::int FROM public.hazard_evidence he WHERE he.report_id = hr.id) AS evidence_count
         FROM public.hazard_reports hr
         JOIN public.hazard_categories hc ON hc.id = hr.category_id
         WHERE hr.reporter_id = $1
         ORDER BY hr.submitted_at DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
      );

      sendSuccess(res, rowsRes.rows, 200, {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/points", validateQuery(paginationQuerySchema), async (req, res, next) => {
    try {
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 20);
      const offset = (page - 1) * limit;
      const userId = req.auth!.userId;

      const summaryRes = await db.query<{ balance: string; total: string }>(
        `SELECT COALESCE(SUM(points_delta), 0)::text AS balance, COUNT(*)::text AS total
         FROM public.contributor_points
         WHERE user_id = $1`,
        [userId]
      );
      const total = Number(summaryRes.rows[0]?.total ?? 0);
      const balance = Number(summaryRes.rows[0]?.balance ?? 0);

      const ledgerRes = await db.query(
        `SELECT id, points_delta, reason, action_key, related_report_id, related_hazard_id, created_at
         FROM public.contributor_points
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
      );

      sendSuccess(
        res,
        {
          balance,
          entries: ledgerRes.rows,
        },
        200,
        {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        }
      );
    } catch (err) {
      next(err);
    }
  });

  return router;
}
