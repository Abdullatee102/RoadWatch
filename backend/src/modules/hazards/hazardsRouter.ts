import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import {
  HAZARD_SEVERITIES,
  createConfirmationSchema,
  uuidSchema,
  type CreateConfirmationInput,
} from "@roadwatch/shared";
import type { DbClient } from "../../config/db.js";
import { createOptionalAuthMiddleware, type TokenVerifier } from "../../middleware/auth.js";
import { confirmationLimiter } from "../../middleware/rateLimit.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import type { StorageService } from "../../services/storageService.js";
import { badRequest, notFound } from "../../utils/errors.js";
import { sendSuccess } from "../../utils/response.js";

const listHazardsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  category: z.string().trim().optional(),
  severity: z.enum(HAZARD_SEVERITIES).optional(),
  status: z.enum(["unconfirmed", "corroborated", "verified", "disputed"]).optional(),
  since: z.string().datetime().optional(),
  q: z.string().trim().max(100).optional(),
  bbox: z.string().trim().optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusMeters: z.coerce.number().positive().max(50000).default(5000),
  sort: z.enum(["recent", "oldest", "severity"]).default("recent"),
});

const idParamSchema = z.object({ id: uuidSchema });

export interface HazardsRouterDeps {
  db: DbClient;
  withTransaction: <T>(fn: (client: DbClient) => Promise<T>) => Promise<T>;
  storage: StorageService;
  verifyToken: TokenVerifier;
  requireAuth: (req: Request, res: Response, next: NextFunction) => void;
  loadRbac: (req: Request, res: Response, next: NextFunction) => void;
}

export function createHazardsRouter({
  db,
  withTransaction,
  storage,
  verifyToken,
  requireAuth,
  loadRbac,
}: HazardsRouterDeps): Router {
  const router = Router();
  const optionalAuth = createOptionalAuthMiddleware(verifyToken);

  router.get("/", validateQuery(listHazardsQuerySchema), async (req, res, next) => {
    try {
      const q = listHazardsQuerySchema.parse(req.query);
      const conditions: string[] = [];
      const params: unknown[] = [];

      if (q.category) {
        params.push(q.category);
        conditions.push(`category_slug = $${params.length}`);
      }
      if (q.severity) {
        params.push(q.severity);
        conditions.push(`severity = $${params.length}`);
      }
      if (q.status) {
        params.push(q.status);
        conditions.push(`lifecycle_status = $${params.length}`);
      }
      if (q.since) {
        params.push(q.since);
        conditions.push(`updated_at >= $${params.length}::timestamptz`);
      }
      if (q.q) {
        params.push(`%${q.q}%`);
        conditions.push(
          `(description ILIKE $${params.length} OR COALESCE(title, '') ILIKE $${params.length})`
        );
      }

      if (q.bbox) {
        const parts = q.bbox.split(",").map(Number);
        if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) {
          throw badRequest("bbox must be 4 comma-separated numbers: minLng,minLat,maxLng,maxLat");
        }
        const [minLng, minLat, maxLng, maxLat] = parts;
        params.push(minLng, minLat, maxLng, maxLat);
        const idx = params.length;
        conditions.push(
          `extensions.ST_Intersects(public_location::extensions.geometry, extensions.ST_MakeEnvelope($${idx - 3}, $${idx - 2}, $${idx - 1}, $${idx}, 4326))`
        );
      } else if (q.lat !== undefined && q.lng !== undefined) {
        params.push(q.lng, q.lat, q.radiusMeters);
        const idx = params.length;
        conditions.push(
          `extensions.ST_DWithin(public_location, extensions.ST_SetSRID(extensions.ST_MakePoint($${idx - 2}, $${idx - 1}), 4326)::extensions.geography, $${idx})`
        );
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      const orderBy =
        q.sort === "oldest"
          ? "first_reported_at ASC"
          : q.sort === "severity"
            ? "severity DESC, updated_at DESC"
            : "updated_at DESC";

      const countRes = await db.query<{ total: string }>(
        `SELECT COUNT(*)::text AS total FROM public.public_hazards_view ${whereClause}`,
        params
      );
      const total = Number(countRes.rows[0]?.total ?? 0);

      const offset = (q.page - 1) * q.limit;
      const listParams = [...params, q.limit, offset];
      const rowsRes = await db.query(
        `SELECT
           id, category_id, category_slug, category_name, title, description,
           severity, lifecycle_status, confirmation_count, dispute_count,
           first_reported_at, last_confirmed_at, verified_at, updated_at,
           extensions.ST_Y(public_location::extensions.geometry) AS latitude,
           extensions.ST_X(public_location::extensions.geometry) AS longitude
         FROM public.public_hazards_view
         ${whereClause}
         ORDER BY ${orderBy}
         LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
        listParams
      );

      sendSuccess(res, rowsRes.rows, 200, {
        page: q.page,
        limit: q.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / q.limit)),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id", validateParams(idParamSchema), async (req, res, next) => {
    try {
      const hazardId = req.params.id;
      const hazardRes = await db.query(
        `SELECT
           id, category_id, category_slug, category_name, title, description,
           severity, lifecycle_status, confirmation_count, dispute_count,
           first_reported_at, last_confirmed_at, verified_at, updated_at,
           extensions.ST_Y(public_location::extensions.geometry) AS latitude,
           extensions.ST_X(public_location::extensions.geometry) AS longitude
         FROM public.public_hazards_view
         WHERE id = $1 LIMIT 1`,
        [hazardId]
      );

      if (hazardRes.rowCount === 0) {
        throw notFound("Hazard not found or not publicly visible");
      }

      const evidenceRes = await db.query<{
        id: string;
        storage_path: string;
        media_type: string;
        caption: string | null;
        created_at: string;
      }>(
        `SELECT he.id, he.storage_path, he.media_type, he.caption, he.created_at
         FROM public.hazard_evidence he
         JOIN public.hazard_reports hr ON hr.id = he.report_id
         WHERE hr.hazard_id = $1 AND hr.moderation_status = 'approved'
         ORDER BY he.created_at DESC
         LIMIT 20`,
        [hazardId]
      );

      const evidence = await Promise.all(
        evidenceRes.rows.map(async (item) => ({
          id: item.id,
          mediaType: item.media_type,
          caption: item.caption,
          createdAt: item.created_at,
          signedUrl: await storage.createSignedReadUrl(item.storage_path, 300),
        }))
      );

      const historyRes = await db.query(
        `SELECT id, previous_status, new_status, reason, created_at
         FROM public.hazard_status_history
         WHERE hazard_id = $1
         ORDER BY created_at DESC
         LIMIT 25`,
        [hazardId]
      );

      sendSuccess(res, {
        hazard: hazardRes.rows[0],
        evidence,
        statusHistory: historyRes.rows,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get(
    "/:id/confirmations",
    optionalAuth,
    validateParams(idParamSchema),
    async (req, res, next) => {
      try {
        const hazardId = req.params.id;
        const hazardCheck = await db.query(
          `SELECT id FROM public.public_hazards_view WHERE id = $1 LIMIT 1`,
          [hazardId]
        );
        if (hazardCheck.rowCount === 0) {
          throw notFound("Hazard not found or not publicly visible");
        }

        const countsRes = await db.query<{ confirmation_type: string; count: string }>(
          `SELECT confirmation_type, COUNT(*)::text AS count
         FROM public.hazard_confirmations
         WHERE hazard_id = $1 AND is_active = true
         GROUP BY confirmation_type`,
          [hazardId]
        );

        let myConfirmation: unknown = null;
        if (req.auth) {
          const ownRes = await db.query(
            `SELECT id, confirmation_type, comment, updated_at
           FROM public.hazard_confirmations
           WHERE hazard_id = $1 AND user_id = $2 AND is_active = true
           LIMIT 1`,
            [hazardId, req.auth.userId]
          );
          myConfirmation = ownRes.rows[0] ?? null;
        }

        sendSuccess(res, {
          summary: countsRes.rows,
          myConfirmation,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/:id/confirmations",
    requireAuth,
    loadRbac,
    confirmationLimiter,
    validateParams(idParamSchema),
    validateBody(createConfirmationSchema),
    async (req, res, next) => {
      try {
        const hazardId = req.params.id;
        const userId = req.auth!.userId;
        const body = req.body as CreateConfirmationInput;

        const hazardCheck = await db.query(
          `SELECT id FROM public.public_hazards_view WHERE id = $1 LIMIT 1`,
          [hazardId]
        );
        if (hazardCheck.rowCount === 0) {
          throw notFound("Hazard not found or no longer active");
        }

        const confirmation = await withTransaction(async (tx) => {
          await tx.query(
            `UPDATE public.hazard_confirmations
             SET is_active = false
             WHERE hazard_id = $1 AND user_id = $2 AND is_active = true`,
            [hazardId, userId]
          );

          const inserted = await tx.query(
            `INSERT INTO public.hazard_confirmations (
               hazard_id, user_id, confirmation_type, comment, is_active
             ) VALUES ($1, $2, $3, $4, true)
             RETURNING id, hazard_id, confirmation_type, comment, is_active, created_at`,
            [hazardId, userId, body.confirmationType, body.comment ?? null]
          );

          // Update aggregate counts only; never auto-verify or auto-resolve lifecycle_status
          await tx.query(
            `UPDATE public.hazards
             SET
               confirmation_count = (
                 SELECT COUNT(*)::int FROM public.hazard_confirmations
                 WHERE hazard_id = $1 AND is_active = true AND confirmation_type = 'confirm_exists'
               ),
               dispute_count = (
                 SELECT COUNT(*)::int FROM public.hazard_confirmations
                 WHERE hazard_id = $1 AND is_active = true AND confirmation_type = 'dispute_inaccurate'
               ),
               last_confirmed_at = CASE
                 WHEN $2 = 'confirm_exists' THEN now()
                 ELSE last_confirmed_at
               END
             WHERE id = $1`,
            [hazardId, body.confirmationType]
          );

          return inserted.rows[0];
        });

        sendSuccess(res, confirmation, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
