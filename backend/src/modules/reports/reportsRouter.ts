import crypto from "node:crypto";
import { Router } from "express";
import {
  createEvidenceUploadUrlSchema,
  createHazardReportSchema,
  type CreateEvidenceUploadUrlInput,
  type CreateHazardReportInput,
} from "@roadwatch/shared";
import type { DbClient } from "../../config/db.js";
import { env } from "../../config/env.js";
import { reportingLimiter, uploadUrlLimiter } from "../../middleware/rateLimit.js";
import { validateBody } from "../../middleware/validate.js";
import { assertWithinPilotBoundaryIfEnforced } from "../../services/pilotBoundaryService.js";
import type { StorageService } from "../../services/storageService.js";
import { badRequest, forbidden } from "../../utils/errors.js";
import { sendSuccess } from "../../utils/response.js";

export interface ReportsRouterDeps {
  db: DbClient;
  withTransaction: <T>(fn: (client: DbClient) => Promise<T>) => Promise<T>;
  storage: StorageService;
}

export function createReportsRouter({ db, withTransaction, storage }: ReportsRouterDeps): Router {
  const router = Router();

  router.post(
    "/evidence/upload-url",
    uploadUrlLimiter,
    validateBody(createEvidenceUploadUrlSchema),
    async (req, res, next) => {
      try {
        const userId = req.auth!.userId;
        const body = req.body as CreateEvidenceUploadUrlInput;
        const signed = await storage.createSignedUploadUrl({
          userId,
          reportId: body.reportId,
          mediaType: body.mediaType,
        });

        sendSuccess(res, signed, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/",
    reportingLimiter,
    validateBody(createHazardReportSchema),
    async (req, res, next) => {
      try {
        const userId = req.auth!.userId;
        const body = req.body as CreateHazardReportInput;

        // 1. Validate category is active
        const catRes = await db.query<{ id: string }>(
          `SELECT id FROM public.hazard_categories WHERE id = $1 AND is_active = true LIMIT 1`,
          [body.categoryId]
        );
        if (catRes.rowCount === 0) {
          throw badRequest(
            "Selected hazard category is invalid or inactive",
            undefined,
            "INVALID_CATEGORY"
          );
        }

        // 2. Check Ogbomoso pilot boundary (if enforced)
        await assertWithinPilotBoundaryIfEnforced(db, body.observedLocation);

        // 3. Validate evidence ownership and verify objects exist in private storage
        for (const item of body.evidence) {
          if (!item.storagePath.startsWith(`${userId}/`)) {
            throw forbidden(
              "Evidence path does not belong to the authenticated user",
              "INVALID_EVIDENCE_OWNER"
            );
          }
          const exists = await storage.verifyObjectExists(item.storagePath);
          if (!exists) {
            throw badRequest(
              "Evidence file has not been uploaded to storage",
              { storagePath: item.storagePath },
              "EVIDENCE_NOT_FOUND"
            );
          }
        }

        // 4. Insert pending_review report & evidence in a transaction (never auto-creates a public hazard)
        const reportId = body.reportId ?? crypto.randomUUID();
        const created = await withTransaction(async (tx) => {
          const reportRes = await tx.query<{
            id: string;
            category_id: string;
            description: string;
            suggested_severity: string;
            moderation_status: string;
            submitted_at: string;
          }>(
            `INSERT INTO public.hazard_reports (
               id, reporter_id, category_id, description, suggested_severity,
               observed_location, location_accuracy_meters, is_manual_location, moderation_status
             ) VALUES (
               $1, $2, $3, $4, $5,
               extensions.ST_SetSRID(extensions.ST_MakePoint($6, $7), 4326)::extensions.geography,
               $8, $9, 'pending_review'
             )
             RETURNING id, category_id, description, suggested_severity, moderation_status, submitted_at`,
            [
              reportId,
              userId,
              body.categoryId,
              body.description,
              body.suggestedSeverity,
              body.observedLocation.longitude,
              body.observedLocation.latitude,
              body.locationAccuracyMeters ?? null,
              body.isManualLocation,
            ]
          );

          for (const item of body.evidence) {
            await tx.query(
              `INSERT INTO public.hazard_evidence (
                 report_id, uploaded_by, storage_bucket, storage_path, media_type, file_size, caption
               ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
              [
                reportId,
                userId,
                env.SUPABASE_STORAGE_BUCKET,
                item.storagePath,
                item.mediaType,
                item.fileSize,
                item.caption ?? null,
              ]
            );
          }

          return reportRes.rows[0];
        });

        sendSuccess(res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
