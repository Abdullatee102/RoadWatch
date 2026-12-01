import { Router } from "express";
import { z } from "zod";
import {
  approveReportSchema,
  disputeReportSchema,
  paginationQuerySchema,
  rejectReportSchema,
  updateHazardStatusSchema,
  uuidSchema,
  type ApproveReportInput,
  type UpdateHazardStatusInput,
} from "@roadwatch/shared";
import type { DbClient } from "../../config/db.js";
import { requireModeratorOrAbove } from "../../middleware/rbac.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import type { StorageService } from "../../services/storageService.js";
import { badRequest, conflict, notFound } from "../../utils/errors.js";
import { sendSuccess } from "../../utils/response.js";

const queueQuerySchema = paginationQuerySchema.extend({
  status: z.enum(["pending_review", "disputed", "approved", "rejected"]).default("pending_review"),
});

const idParamSchema = z.object({ id: uuidSchema });

export interface ModerationRouterDeps {
  db: DbClient;
  withTransaction: <T>(fn: (client: DbClient) => Promise<T>) => Promise<T>;
  storage: StorageService;
}

export function createModerationRouter({
  db,
  withTransaction,
  storage,
}: ModerationRouterDeps): Router {
  const router = Router();
  router.use(requireModeratorOrAbove);

  router.get("/reports", validateQuery(queueQuerySchema), async (req, res, next) => {
    try {
      const q = queueQuerySchema.parse(req.query);
      const offset = (q.page - 1) * q.limit;

      const countRes = await db.query<{ total: string }>(
        `SELECT COUNT(*)::text AS total FROM public.hazard_reports WHERE moderation_status = $1`,
        [q.status]
      );
      const total = Number(countRes.rows[0]?.total ?? 0);

      const rowsRes = await db.query(
        `SELECT
           hr.id, hr.hazard_id, hr.reporter_id, p.display_name AS reporter_name,
           hr.category_id, hc.slug AS category_slug, hc.name AS category_name,
           hr.description, hr.suggested_severity, hr.moderation_status,
           hr.location_accuracy_meters, hr.is_manual_location, hr.submitted_at,
           extensions.ST_Y(hr.observed_location::extensions.geometry) AS exact_latitude,
           extensions.ST_X(hr.observed_location::extensions.geometry) AS exact_longitude,
           (SELECT COUNT(*)::int FROM public.hazard_evidence he WHERE he.report_id = hr.id) AS evidence_count
         FROM public.hazard_reports hr
         JOIN public.profiles p ON p.id = hr.reporter_id
         JOIN public.hazard_categories hc ON hc.id = hr.category_id
         WHERE hr.moderation_status = $1
         ORDER BY hr.submitted_at ASC
         LIMIT $2 OFFSET $3`,
        [q.status, q.limit, offset]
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

  router.get("/reports/:id", validateParams(idParamSchema), async (req, res, next) => {
    try {
      const reportId = req.params.id;
      const reportRes = await db.query(
        `SELECT
           hr.id, hr.hazard_id, hr.reporter_id, p.display_name AS reporter_name,
           hr.category_id, hc.slug AS category_slug, hc.name AS category_name,
           hr.description, hr.suggested_severity, hr.moderation_status,
           hr.rejection_reason, hr.location_accuracy_meters, hr.is_manual_location,
           hr.submitted_at, hr.reviewed_by, hr.reviewed_at,
           extensions.ST_Y(hr.observed_location::extensions.geometry) AS exact_latitude,
           extensions.ST_X(hr.observed_location::extensions.geometry) AS exact_longitude
         FROM public.hazard_reports hr
         JOIN public.profiles p ON p.id = hr.reporter_id
         JOIN public.hazard_categories hc ON hc.id = hr.category_id
         WHERE hr.id = $1 LIMIT 1`,
        [reportId]
      );

      if (reportRes.rowCount === 0) {
        throw notFound("Report not found");
      }

      const evidenceRes = await db.query<{
        id: string;
        storage_path: string;
        media_type: string;
        file_size: number;
        caption: string | null;
        created_at: string;
      }>(
        `SELECT id, storage_path, media_type, file_size, caption, created_at
         FROM public.hazard_evidence WHERE report_id = $1 ORDER BY created_at ASC`,
        [reportId]
      );

      const evidence = await Promise.all(
        evidenceRes.rows.map(async (e) => ({
          id: e.id,
          storagePath: e.storage_path,
          mediaType: e.media_type,
          fileSize: e.file_size,
          caption: e.caption,
          createdAt: e.created_at,
          signedUrl: await storage.createSignedReadUrl(e.storage_path, 300),
        }))
      );

      // PostGIS proximity check for potential duplicate canonical hazards within 150m
      const duplicatesRes = await db.query(
        `SELECT
           h.id, h.category_id, h.severity, h.lifecycle_status, h.description,
           extensions.ST_Distance(h.exact_location, hr.observed_location) AS distance_meters
         FROM public.hazards h
         JOIN public.hazard_reports hr ON hr.id = $1
         WHERE h.lifecycle_status NOT IN ('resolved', 'expired')
           AND extensions.ST_DWithin(h.exact_location, hr.observed_location, 150)
         ORDER BY distance_meters ASC
         LIMIT 10`,
        [reportId]
      );

      sendSuccess(res, {
        report: reportRes.rows[0],
        evidence,
        nearbyCandidateHazards: duplicatesRes.rows,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/reports/:id/approve",
    validateParams(idParamSchema),
    validateBody(approveReportSchema),
    async (req, res, next) => {
      try {
        const reportId = req.params.id;
        const moderatorId = req.auth!.userId;
        const body = req.body as ApproveReportInput;

        if (body.mode === "link_existing" && !body.targetHazardId) {
          throw badRequest("targetHazardId is required when mode is link_existing");
        }

        const result = await withTransaction(async (tx) => {
          const reportRes = await tx.query<{
            id: string;
            reporter_id: string;
            category_id: string;
            description: string;
            suggested_severity: string;
            moderation_status: string;
            observed_location: unknown;
          }>(
            `SELECT id, reporter_id, category_id, description, suggested_severity, moderation_status, observed_location
             FROM public.hazard_reports WHERE id = $1 FOR UPDATE`,
            [reportId]
          );

          if (reportRes.rowCount === 0) {
            throw notFound("Report not found");
          }
          const report = reportRes.rows[0];
          if (
            report.moderation_status !== "pending_review" &&
            report.moderation_status !== "disputed"
          ) {
            throw conflict(`Report cannot be approved from status '${report.moderation_status}'`);
          }

          let hazardId: string;
          const finalSeverity = body.adjustedSeverity ?? report.suggested_severity;

          if (body.mode === "new_hazard") {
            const newHazardRes = await tx.query<{ id: string }>(
              `INSERT INTO public.hazards (
                 category_id, title, description, severity, lifecycle_status, is_public, exact_location
               ) VALUES ($1, $2, $3, $4, 'unconfirmed', true, $5)
               RETURNING id`,
              [
                report.category_id,
                body.title ?? null,
                report.description,
                finalSeverity,
                report.observed_location,
              ]
            );
            hazardId = newHazardRes.rows[0].id;

            await tx.query(
              `INSERT INTO public.hazard_status_history (
                 hazard_id, previous_status, new_status, changed_by, reason
               ) VALUES ($1, NULL, 'unconfirmed', $2, $3)`,
              [hazardId, moderatorId, body.reason]
            );
          } else {
            const existingRes = await tx.query<{ id: string }>(
              `SELECT id FROM public.hazards WHERE id = $1 LIMIT 1`,
              [body.targetHazardId]
            );
            if (existingRes.rowCount === 0) {
              throw notFound("Target canonical hazard not found");
            }
            hazardId = existingRes.rows[0].id;

            if (body.adjustedSeverity) {
              await tx.query(
                `UPDATE public.hazards SET severity = $1, is_public = true WHERE id = $2`,
                [body.adjustedSeverity, hazardId]
              );
            } else {
              await tx.query(`UPDATE public.hazards SET is_public = true WHERE id = $1`, [
                hazardId,
              ]);
            }
          }

          await tx.query(
            `UPDATE public.hazard_reports
             SET moderation_status = 'approved', hazard_id = $1, reviewed_by = $2, reviewed_at = now()
             WHERE id = $3`,
            [hazardId, moderatorId, reportId]
          );

          await tx.query(
            `INSERT INTO public.moderation_actions (
               report_id, hazard_id, moderator_id, action_type, previous_value, new_value, reason
             ) VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)`,
            [
              reportId,
              hazardId,
              moderatorId,
              body.mode === "link_existing" ? "link_report_to_hazard" : "approve_report",
              JSON.stringify({ moderation_status: report.moderation_status }),
              JSON.stringify({
                moderation_status: "approved",
                hazard_id: hazardId,
                severity: finalSeverity,
              }),
              body.reason,
            ]
          );

          // Award contributor points only if configured in platform_config.reward_rules (idempotent via action_key)
          const rewardCfgRes = await tx.query<{
            value: { approved_report_points?: number | null };
          }>(`SELECT value FROM public.platform_config WHERE key = 'reward_rules' LIMIT 1`);
          const pts = rewardCfgRes.rows[0]?.value?.approved_report_points;
          if (typeof pts === "number" && Number.isInteger(pts) && pts > 0) {
            await tx.query(
              `INSERT INTO public.contributor_points (
                 user_id, points_delta, reason, action_key, related_report_id, related_hazard_id, awarded_by
               ) VALUES ($1, $2, $3, $4, $5, $6, $7)
               ON CONFLICT (user_id, action_key) DO NOTHING`,
              [
                report.reporter_id,
                pts,
                "Approved road hazard report",
                `report_approved:${reportId}`,
                reportId,
                hazardId,
                moderatorId,
              ]
            );
          }

          await tx.query(
            `INSERT INTO public.notifications (
               user_id, notification_type, title, body, related_entity_type, related_entity_id
             ) VALUES ($1, 'report_approved', 'Report approved', 'Your road hazard report has been approved by a moderator.', 'hazard', $2)`,
            [report.reporter_id, hazardId]
          );

          return { reportId, hazardId, moderationStatus: "approved" };
        });

        sendSuccess(res, result, 200);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/reports/:id/reject",
    validateParams(idParamSchema),
    validateBody(rejectReportSchema),
    async (req, res, next) => {
      try {
        const reportId = req.params.id;
        const moderatorId = req.auth!.userId;
        const { reason } = req.body as { reason: string };

        const result = await withTransaction(async (tx) => {
          const reportRes = await tx.query<{
            id: string;
            reporter_id: string;
            moderation_status: string;
          }>(
            `SELECT id, reporter_id, moderation_status FROM public.hazard_reports WHERE id = $1 FOR UPDATE`,
            [reportId]
          );
          if (reportRes.rowCount === 0) {
            throw notFound("Report not found");
          }
          const report = reportRes.rows[0];
          if (
            report.moderation_status !== "pending_review" &&
            report.moderation_status !== "disputed"
          ) {
            throw conflict(`Report cannot be rejected from status '${report.moderation_status}'`);
          }

          await tx.query(
            `UPDATE public.hazard_reports
             SET moderation_status = 'rejected', rejection_reason = $1, reviewed_by = $2, reviewed_at = now()
             WHERE id = $3`,
            [reason, moderatorId, reportId]
          );

          await tx.query(
            `INSERT INTO public.moderation_actions (
               report_id, moderator_id, action_type, previous_value, new_value, reason
             ) VALUES ($1, $2, 'reject_report', $3::jsonb, $4::jsonb, $5)`,
            [
              reportId,
              moderatorId,
              JSON.stringify({ moderation_status: report.moderation_status }),
              JSON.stringify({ moderation_status: "rejected" }),
              reason,
            ]
          );

          await tx.query(
            `INSERT INTO public.notifications (
               user_id, notification_type, title, body, related_entity_type, related_entity_id
             ) VALUES ($1, 'report_rejected', 'Report not approved', $2, 'hazard_report', $3)`,
            [report.reporter_id, `Your report was not approved: ${reason}`, reportId]
          );

          return { reportId, moderationStatus: "rejected" };
        });

        sendSuccess(res, result, 200);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/reports/:id/dispute",
    validateParams(idParamSchema),
    validateBody(disputeReportSchema),
    async (req, res, next) => {
      try {
        const reportId = req.params.id;
        const moderatorId = req.auth!.userId;
        const { reason } = req.body as { reason: string };

        const result = await withTransaction(async (tx) => {
          const reportRes = await tx.query<{ id: string; moderation_status: string }>(
            `SELECT id, moderation_status FROM public.hazard_reports WHERE id = $1 FOR UPDATE`,
            [reportId]
          );
          if (reportRes.rowCount === 0) {
            throw notFound("Report not found");
          }
          const prev = reportRes.rows[0].moderation_status;

          await tx.query(
            `UPDATE public.hazard_reports
             SET moderation_status = 'disputed', reviewed_by = $1, reviewed_at = now()
             WHERE id = $2`,
            [moderatorId, reportId]
          );

          await tx.query(
            `INSERT INTO public.moderation_actions (
               report_id, moderator_id, action_type, previous_value, new_value, reason
             ) VALUES ($1, $2, 'mark_report_disputed', $3::jsonb, $4::jsonb, $5)`,
            [
              reportId,
              moderatorId,
              JSON.stringify({ moderation_status: prev }),
              JSON.stringify({ moderation_status: "disputed" }),
              reason,
            ]
          );

          return { reportId, moderationStatus: "disputed" };
        });

        sendSuccess(res, result, 200);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/hazards/:id/status",
    validateParams(idParamSchema),
    validateBody(updateHazardStatusSchema),
    async (req, res, next) => {
      try {
        const hazardId = req.params.id;
        const moderatorId = req.auth!.userId;
        const body = req.body as UpdateHazardStatusInput;

        const updated = await withTransaction(async (tx) => {
          const currentRes = await tx.query<{ lifecycle_status: string; severity: string }>(
            `SELECT lifecycle_status, severity FROM public.hazards WHERE id = $1 FOR UPDATE`,
            [hazardId]
          );
          if (currentRes.rowCount === 0) {
            throw notFound("Hazard not found");
          }
          const current = currentRes.rows[0];

          const updateRes = await tx.query(
            `UPDATE public.hazards
             SET
               lifecycle_status = $1::public.hazard_lifecycle_status,
               severity = COALESCE($2::public.hazard_severity, severity),
               verified_at = CASE WHEN $1::public.hazard_lifecycle_status = 'verified' AND verified_at IS NULL THEN now() ELSE verified_at END,
               resolved_at = CASE WHEN $1::public.hazard_lifecycle_status = 'resolved' THEN now() ELSE resolved_at END,
               expired_at = CASE WHEN $1::public.hazard_lifecycle_status = 'expired' THEN now() ELSE expired_at END
             WHERE id = $3
             RETURNING id, lifecycle_status, severity, verified_at, resolved_at, expired_at, updated_at`,
            [body.lifecycleStatus, body.severity ?? null, hazardId]
          );

          if (current.lifecycle_status !== body.lifecycleStatus) {
            await tx.query(
              `INSERT INTO public.hazard_status_history (
                 hazard_id, previous_status, new_status, changed_by, reason
               ) VALUES ($1, $2, $3, $4, $5)`,
              [hazardId, current.lifecycle_status, body.lifecycleStatus, moderatorId, body.reason]
            );
          }

          await tx.query(
            `INSERT INTO public.moderation_actions (
               hazard_id, moderator_id, action_type, previous_value, new_value, reason
             ) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6)`,
            [
              hazardId,
              moderatorId,
              body.lifecycleStatus === "verified"
                ? "verify_hazard"
                : body.lifecycleStatus === "resolved"
                  ? "resolve_hazard"
                  : body.lifecycleStatus === "disputed"
                    ? "dispute_hazard"
                    : body.lifecycleStatus === "expired"
                      ? "expire_hazard"
                      : "reopen_hazard",
              JSON.stringify(current),
              JSON.stringify({
                lifecycle_status: body.lifecycleStatus,
                severity: body.severity ?? current.severity,
              }),
              body.reason,
            ]
          );

          return updateRes.rows[0];
        });

        sendSuccess(res, updated, 200);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
