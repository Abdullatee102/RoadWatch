import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  jwtVerify,
  SignJWT,
  errors as joseErrors,
} from "jose";
import { createApp } from "../app.js";
import type { DbClient } from "../config/db.js";
import type { RbacStore, UserAccessInfo } from "../middleware/rbac.js";
import type { TokenVerifier } from "../middleware/auth.js";
import type { StorageService } from "../services/storageService.js";
import { unauthorized } from "../utils/errors.js";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_USER_ID = "22222222-2222-4222-8222-222222222222";
const MOD_ID = "33333333-3333-4333-8333-333333333333";
const ADMIN_ID = "44444444-4444-4444-8444-444444444444";
const CAT_ID = "55555555-5555-4555-8555-555555555555";
const HAZARD_ID = "66666666-6666-4666-8666-666666666666";
const REPORT_ID = "77777777-7777-4777-8777-777777777777";
const NOTIF_ID = "88888888-8888-4888-8888-888888888888";

describe("RoadWatch API — RW-04 Security & Core Endpoints", () => {
  let publicJwks: ReturnType<typeof createLocalJWKSet>;
  let privateKey: Awaited<ReturnType<typeof generateKeyPair>>["privateKey"];
  const issuer = "https://example.supabase.co/auth/v1";

  const accessMap: Record<string, UserAccessInfo> = {
    [USER_ID]: {
      accountStatus: "active",
      roles: ["registered_user"],
      permissions: [
        "hazard:read_public",
        "report:create",
        "report:read_own",
        "confirmation:manage_own",
      ],
    },
    [MOD_ID]: {
      accountStatus: "active",
      roles: ["moderator"],
      permissions: [
        "hazard:read_public",
        "moderation:review_reports",
        "moderation:decide_reports",
        "moderation:verify_hazards",
      ],
    },
    [ADMIN_ID]: {
      accountStatus: "active",
      roles: ["administrator"],
      permissions: ["admin:manage_users", "admin:manage_categories", "moderation:review_reports"],
    },
  };

  const mockRbacStore: RbacStore = {
    async getUserAccess(userId: string) {
      return accessMap[userId] ?? null;
    },
  };

  const mockStorage: StorageService = {
    async createSignedUploadUrl({ userId, reportId }) {
      return {
        storagePath: `${userId}/${reportId}/test-photo.jpg`,
        signedUrl: "https://storage.example.local/signed-upload",
        token: "upload-token",
      };
    },
    async verifyObjectExists(storagePath: string) {
      return !storagePath.includes("missing");
    },
    async createSignedReadUrl(storagePath: string) {
      return `https://storage.example.local/signed-read/${encodeURIComponent(storagePath)}`;
    },
  };

  function createMockDb(): DbClient {
    return {
      async query(text: string, params: unknown[] = []) {
        if (text.includes("FROM public.hazard_categories")) {
          if (text.includes("WHERE id = $1") && params[0] !== CAT_ID) {
            return { rows: [], rowCount: 0 } as never;
          }
          return {
            rows: [
              {
                id: CAT_ID,
                slug: "potholes",
                name: "Potholes",
                description: "Surface cavities",
                icon_name: "circle-dot",
                display_order: 1,
                is_active: true,
              },
            ],
            rowCount: 1,
          } as never;
        }

        if (text.includes("FROM public.platform_config WHERE key = 'pilot_boundary'")) {
          return {
            rows: [{ value: { enforced: false, boundary_geojson: null } }],
            rowCount: 1,
          } as never;
        }

        if (text.includes("FROM public.platform_config WHERE key = 'reward_rules'")) {
          return { rows: [], rowCount: 0 } as never;
        }

        if (text.includes("FROM public.profiles WHERE id = $1")) {
          return {
            rows: [
              {
                id: params[0],
                display_name: "Test User",
                username: "testuser",
                avatar_path: null,
                bio: null,
                account_status: "active",
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              },
            ],
            rowCount: 1,
          } as never;
        }

        if (text.includes("FROM public.profiles p")) {
          return {
            rows: [{ id: USER_ID, display_name: "Test User", roles: ["registered_user"] }],
            rowCount: 1,
          } as never;
        }

        if (text.includes("SELECT COUNT(*)::text AS total FROM public.profiles")) {
          return { rows: [{ total: "1" }], rowCount: 1 } as never;
        }

        if (text.includes("FROM public.notifications") && text.includes("COUNT(*)")) {
          return { rows: [{ total: "1", unread_count: "1", count: "1" }], rowCount: 1 } as never;
        }

        if (
          text.includes("FROM public.notifications") &&
          text.includes("ORDER BY created_at DESC")
        ) {
          return {
            rows: [
              {
                id: NOTIF_ID,
                notification_type: "report_approved",
                title: "Approved",
                body: "Approved",
                read_at: null,
                created_at: new Date().toISOString(),
              },
            ],
            rowCount: 1,
          } as never;
        }

        if (
          text.includes("UPDATE public.notifications") &&
          text.includes("WHERE id = $1 AND user_id = $2")
        ) {
          if (params[0] === NOTIF_ID && params[1] === USER_ID) {
            return {
              rows: [{ id: NOTIF_ID, read_at: new Date().toISOString() }],
              rowCount: 1,
            } as never;
          }
          return { rows: [], rowCount: 0 } as never;
        }

        if (text.includes("INSERT INTO public.hazard_reports")) {
          return {
            rows: [
              {
                id: params[0],
                category_id: params[2],
                description: params[3],
                suggested_severity: params[4],
                moderation_status: "pending_review",
                submitted_at: new Date().toISOString(),
              },
            ],
            rowCount: 1,
          } as never;
        }

        if (text.includes("FROM public.public_hazards_view")) {
          if (text.includes("WHERE id = $1") && params[0] !== HAZARD_ID) {
            return { rows: [], rowCount: 0 } as never;
          }
          if (text.includes("COUNT(*)::text AS total")) {
            return { rows: [{ total: "1" }], rowCount: 1 } as never;
          }
          return {
            rows: [
              {
                id: HAZARD_ID,
                category_id: CAT_ID,
                category_slug: "potholes",
                category_name: "Potholes",
                title: "Under-G Pothole",
                description: "Large pothole near junction",
                severity: "high",
                lifecycle_status: "verified",
                confirmation_count: 3,
                dispute_count: 0,
                latitude: 8.169,
                longitude: 4.267,
              },
            ],
            rowCount: 1,
          } as never;
        }

        if (text.includes("INSERT INTO public.hazard_confirmations")) {
          return {
            rows: [
              {
                id: "99999999-9999-4999-8999-999999999999",
                hazard_id: params[0],
                confirmation_type: params[2],
                is_active: true,
              },
            ],
            rowCount: 1,
          } as never;
        }

        if (
          text.includes("FROM public.hazard_reports hr") &&
          text.includes("WHERE hr.moderation_status = $1")
        ) {
          return {
            rows: [{ id: REPORT_ID, moderation_status: "pending_review" }],
            rowCount: 1,
          } as never;
        }

        if (text.includes("SELECT COUNT(*)::text AS total FROM public.hazard_reports")) {
          return { rows: [{ total: "1" }], rowCount: 1 } as never;
        }

        if (text.includes("FROM public.hazard_reports WHERE id = $1 FOR UPDATE")) {
          return {
            rows: [
              {
                id: REPORT_ID,
                reporter_id: USER_ID,
                category_id: CAT_ID,
                description: "Deep pothole",
                suggested_severity: "moderate",
                moderation_status: "pending_review",
                observed_location: "POINT(4.267 8.169)",
              },
            ],
            rowCount: 1,
          } as never;
        }

        if (text.includes("INSERT INTO public.hazards")) {
          return { rows: [{ id: HAZARD_ID }], rowCount: 1 } as never;
        }

        return { rows: [], rowCount: 0 } as never;
      },
    };
  }

  let verifyToken: TokenVerifier;
  let app: ReturnType<typeof createApp>;

  async function signTestJwt(
    sub: string,
    opts: { exp?: string | number; iss?: string; aud?: string } = {}
  ) {
    return new SignJWT({ email: "user@example.com", role: "authenticated" })
      .setProtectedHeader({ alg: "ES256", kid: "test-key-1" })
      .setSubject(sub)
      .setIssuer(opts.iss ?? issuer)
      .setAudience(opts.aud ?? "authenticated")
      .setIssuedAt()
      .setExpirationTime(opts.exp ?? "10m")
      .sign(privateKey);
  }

  beforeAll(async () => {
    const pair = await generateKeyPair("ES256");
    privateKey = pair.privateKey;
    const jwk = await exportJWK(pair.publicKey);
    jwk.kid = "test-key-1";
    jwk.alg = "ES256";
    publicJwks = createLocalJWKSet({ keys: [jwk] });

    verifyToken = async (token: string) => {
      try {
        const { payload } = await jwtVerify(token, publicJwks, {
          issuer,
          audience: "authenticated",
          algorithms: ["ES256"],
        });
        if (!payload.sub) throw unauthorized("Missing sub");
        return { userId: payload.sub };
      } catch (err) {
        if (err instanceof joseErrors.JWTExpired) throw unauthorized("Expired", "TOKEN_EXPIRED");
        throw unauthorized("Invalid", "INVALID_TOKEN");
      }
    };

    const mockDb = createMockDb();
    app = createApp({
      db: mockDb,
      withTransaction: async (fn) => fn(mockDb),
      verifyToken,
      rbacStore: mockRbacStore,
      storage: mockStorage,
    });
  });

  it("returns health status", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  describe("Authentication", () => {
    it("rejects missing token with 401", async () => {
      const res = await request(app).get("/api/v1/me");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("rejects malformed token with 401", async () => {
      const res = await request(app).get("/api/v1/me").set("Authorization", "Bearer not-a-jwt");
      expect(res.status).toBe(401);
    });

    it("rejects expired token with 401", async () => {
      const token = await signTestJwt(USER_ID, { exp: Math.floor(Date.now() / 1000) - 60 });
      const res = await request(app).get("/api/v1/me").set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(401);
    });

    it("rejects invalid issuer or audience with 401", async () => {
      const badIss = await signTestJwt(USER_ID, { iss: "https://evil.example.com" });
      const res1 = await request(app).get("/api/v1/me").set("Authorization", `Bearer ${badIss}`);
      expect(res1.status).toBe(401);

      const badAud = await signTestJwt(USER_ID, { aud: "wrong-aud" });
      const res2 = await request(app).get("/api/v1/me").set("Authorization", `Bearer ${badAud}`);
      expect(res2.status).toBe(401);
    });

    it("accepts valid token and returns authenticated identity", async () => {
      const token = await signTestJwt(USER_ID);
      const res = await request(app).get("/api/v1/me").set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.profile.id).toBe(USER_ID);
      expect(res.body.data.roles).toEqual(["registered_user"]);
    });
  });

  describe("Authorization & RBAC", () => {
    it("allows guest access to public categories and hazards", async () => {
      const cats = await request(app).get("/api/v1/categories");
      expect(cats.status).toBe(200);

      const hazards = await request(app).get("/api/v1/hazards");
      expect(hazards.status).toBe(200);
      expect(hazards.body.data[0].exact_location).toBeUndefined();
      expect(hazards.body.data[0].reporter_id).toBeUndefined();
    });

    it("blocks registered_user from moderation and admin routes", async () => {
      const token = await signTestJwt(USER_ID);
      const modRes = await request(app)
        .get("/api/v1/moderation/reports")
        .set("Authorization", `Bearer ${token}`);
      expect(modRes.status).toBe(403);

      const adminRes = await request(app)
        .get("/api/v1/admin/users")
        .set("Authorization", `Bearer ${token}`);
      expect(adminRes.status).toBe(403);
    });

    it("blocks self-promotion on profile update and admin role endpoint", async () => {
      const userToken = await signTestJwt(USER_ID);
      const profileRes = await request(app)
        .patch("/api/v1/me/profile")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ displayName: "Updated", account_status: "suspended" });
      expect(profileRes.status).toBe(400);

      const adminToken = await signTestJwt(ADMIN_ID);
      const selfRoleRes = await request(app)
        .patch(`/api/v1/admin/users/${ADMIN_ID}/roles`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ roleSlug: "super_administrator" });
      expect(selfRoleRes.status).toBe(403);

      const elevateOtherRes = await request(app)
        .patch(`/api/v1/admin/users/${USER_ID}/roles`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ roleSlug: "super_administrator" });
      expect(elevateOtherRes.status).toBe(403);
    });

    it("allows moderator on moderation queue but blocks from admin users", async () => {
      const modToken = await signTestJwt(MOD_ID);
      const modRes = await request(app)
        .get("/api/v1/moderation/reports")
        .set("Authorization", `Bearer ${modToken}`);
      expect(modRes.status).toBe(200);

      const adminRes = await request(app)
        .get("/api/v1/admin/users")
        .set("Authorization", `Bearer ${modToken}`);
      expect(adminRes.status).toBe(403);
    });
  });

  describe("Reporting & Evidence", () => {
    it("generates signed upload URL and submits valid pending_review report", async () => {
      const token = await signTestJwt(USER_ID);

      const uploadRes = await request(app)
        .post("/api/v1/reports/evidence/upload-url")
        .set("Authorization", `Bearer ${token}`)
        .send({
          reportId: REPORT_ID,
          mediaType: "image/jpeg",
          fileSize: 102400,
          fileName: "pothole.jpg",
        });
      expect(uploadRes.status).toBe(201);
      expect(uploadRes.body.data.storagePath).toContain(`${USER_ID}/${REPORT_ID}/`);

      const reportRes = await request(app)
        .post("/api/v1/reports")
        .set("Authorization", `Bearer ${token}`)
        .send({
          reportId: REPORT_ID,
          categoryId: CAT_ID,
          description: "Large pothole blocking one lane near Under-G junction.",
          suggestedSeverity: "high",
          observedLocation: { latitude: 8.1692, longitude: 4.2671 },
          evidence: [
            {
              storagePath: uploadRes.body.data.storagePath,
              mediaType: "image/jpeg",
              fileSize: 102400,
            },
          ],
        });
      expect(reportRes.status).toBe(201);
      expect(reportRes.body.data.moderation_status).toBe("pending_review");
    });

    it("rejects unauthorized evidence path, missing object, invalid MIME, and invalid coordinates", async () => {
      const token = await signTestJwt(USER_ID);

      const otherPath = await request(app)
        .post("/api/v1/reports")
        .set("Authorization", `Bearer ${token}`)
        .send({
          categoryId: CAT_ID,
          description: "Valid description with sufficient length.",
          suggestedSeverity: "low",
          observedLocation: { latitude: 8.16, longitude: 4.26 },
          evidence: [
            {
              storagePath: `${OTHER_USER_ID}/${REPORT_ID}/x.jpg`,
              mediaType: "image/jpeg",
              fileSize: 1000,
            },
          ],
        });
      expect(otherPath.status).toBe(403);

      const missingObj = await request(app)
        .post("/api/v1/reports")
        .set("Authorization", `Bearer ${token}`)
        .send({
          categoryId: CAT_ID,
          description: "Valid description with sufficient length.",
          suggestedSeverity: "low",
          observedLocation: { latitude: 8.16, longitude: 4.26 },
          evidence: [
            {
              storagePath: `${USER_ID}/${REPORT_ID}/missing.jpg`,
              mediaType: "image/jpeg",
              fileSize: 1000,
            },
          ],
        });
      expect(missingObj.status).toBe(400);

      const badMime = await request(app)
        .post("/api/v1/reports/evidence/upload-url")
        .set("Authorization", `Bearer ${token}`)
        .send({
          reportId: REPORT_ID,
          mediaType: "application/pdf",
          fileSize: 1000,
          fileName: "doc.pdf",
        });
      expect(badMime.status).toBe(400);

      const badCoords = await request(app)
        .post("/api/v1/reports")
        .set("Authorization", `Bearer ${token}`)
        .send({
          categoryId: CAT_ID,
          description: "Valid description with sufficient length.",
          suggestedSeverity: "low",
          observedLocation: { latitude: 120, longitude: 4.26 },
          evidence: [
            {
              storagePath: `${USER_ID}/${REPORT_ID}/a.jpg`,
              mediaType: "image/jpeg",
              fileSize: 1000,
            },
          ],
        });
      expect(badCoords.status).toBe(400);
    });
  });

  describe("Discovery, Confirmations, Moderation & Notifications", () => {
    it("returns 404 for non-public/resolved hazard detail and validates bbox", async () => {
      const notFoundRes = await request(app).get(`/api/v1/hazards/${OTHER_USER_ID}`);
      expect(notFoundRes.status).toBe(404);

      const badBbox = await request(app).get("/api/v1/hazards?bbox=invalid");
      expect(badBbox.status).toBe(400);
    });

    it("records community confirmation and allows moderator approval", async () => {
      const userToken = await signTestJwt(USER_ID);
      const confirmRes = await request(app)
        .post(`/api/v1/hazards/${HAZARD_ID}/confirmations`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ confirmationType: "confirm_exists", comment: "Still there today" });
      expect(confirmRes.status).toBe(201);

      const modToken = await signTestJwt(MOD_ID);
      const approveRes = await request(app)
        .post(`/api/v1/moderation/reports/${REPORT_ID}/approve`)
        .set("Authorization", `Bearer ${modToken}`)
        .send({ mode: "new_hazard", adjustedSeverity: "high", reason: "Verified photo evidence" });
      expect(approveRes.status).toBe(200);
      expect(approveRes.body.data.moderationStatus).toBe("approved");
    });

    it("allows user to read and mark own notifications read, and blocks unowned notification", async () => {
      const userToken = await signTestJwt(USER_ID);
      const listRes = await request(app)
        .get("/api/v1/notifications")
        .set("Authorization", `Bearer ${userToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.unreadCount).toBe(1);

      const readRes = await request(app)
        .patch(`/api/v1/notifications/${NOTIF_ID}/read`)
        .set("Authorization", `Bearer ${userToken}`);
      expect(readRes.status).toBe(200);

      const otherToken = await signTestJwt(MOD_ID);
      const otherRead = await request(app)
        .patch(`/api/v1/notifications/${NOTIF_ID}/read`)
        .set("Authorization", `Bearer ${otherToken}`);
      expect(otherRead.status).toBe(404);
    });
  });
});
