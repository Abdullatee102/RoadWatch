import crypto from "node:crypto";
import { EVIDENCE_ALLOWED_MIME_TYPES } from "@roadwatch/shared";
import { env } from "../config/env.js";
import { supabaseAdmin } from "../config/supabase.js";
import { badRequest, internalError } from "../utils/errors.js";

const MIME_TO_EXT: Record<(typeof EVIDENCE_ALLOWED_MIME_TYPES)[number], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export interface StorageService {
  createSignedUploadUrl(params: {
    userId: string;
    reportId: string;
    mediaType: (typeof EVIDENCE_ALLOWED_MIME_TYPES)[number];
  }): Promise<{ storagePath: string; signedUrl: string; token: string }>;
  verifyObjectExists(storagePath: string): Promise<boolean>;
  createSignedReadUrl(storagePath: string, expiresInSeconds?: number): Promise<string | null>;
}

export function createSupabaseStorageService(): StorageService {
  const bucket = env.SUPABASE_STORAGE_BUCKET;

  return {
    async createSignedUploadUrl({ userId, reportId, mediaType }) {
      const ext = MIME_TO_EXT[mediaType];
      if (!ext) {
        throw badRequest("Unsupported evidence MIME type");
      }
      const storagePath = `${userId}/${reportId}/${crypto.randomUUID()}.${ext}`;
      const { data, error } = await supabaseAdmin.storage
        .from(bucket)
        .createSignedUploadUrl(storagePath);
      if (error || !data) {
        throw internalError("Failed to generate evidence upload URL");
      }
      return {
        storagePath,
        signedUrl: data.signedUrl,
        token: data.token,
      };
    },

    async verifyObjectExists(storagePath: string): Promise<boolean> {
      const lastSlash = storagePath.lastIndexOf("/");
      if (lastSlash <= 0) return false;
      const folder = storagePath.slice(0, lastSlash);
      const fileName = storagePath.slice(lastSlash + 1);
      const { data, error } = await supabaseAdmin.storage.from(bucket).list(folder, {
        search: fileName,
        limit: 5,
      });
      if (error || !data) return false;
      return data.some((item) => item.name === fileName);
    },

    async createSignedReadUrl(storagePath: string, expiresInSeconds = 300): Promise<string | null> {
      const { data, error } = await supabaseAdmin.storage
        .from(bucket)
        .createSignedUrl(storagePath, expiresInSeconds);
      if (error || !data) return null;
      return data.signedUrl;
    },
  };
}
