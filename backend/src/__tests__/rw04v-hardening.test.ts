import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { createLocalJWKSet, exportJWK, generateKeyPair, jwtVerify, SignJWT } from "jose";
import { createApp } from "../app.js";
import type { DbClient } from "../config/db.js";
import type { RbacStore, UserAccessInfo } from "../middleware/rbac.js";
import type { TokenVerifier } from "../middleware/auth.js";
import type { StorageService } from "../services/storageService.js";
import { unauthorized } from "../utils/errors.js";

const SUSPENDED_USER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TRUSTED_USER_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const MOD_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const SUPER_ADMIN_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const REPORT_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const HAZARD_ID = "ffffffff-ffff-4fff-8fff-ffffffffffff";

describe("RW-04V Hardening & Edge-Case Verification", () => {
  let publicJwks: ReturnType<typeof createLocalJWKSet>;
  let privateKey: Awaited<ReturnType<typeof generateKeyPair>>["privateKey"];
  const issuer = "https://example.supabase.co/auth/v1";

  const accessMap: Record<string, UserAccessInfo> = {
    [SUSPENDED_USER_ID]: {
      accountStatus: "suspended",
      roles: ["registered_user"],
      permissions: ["hazard:read_public"],
    },
    [TRUSTED_USER_ID]: {
      accountStatus: "active",
      roles: ["trusted_contributor"],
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
        "moderation:review_reports",
        "moderation:decide_reports",
        "moderation:verify_hazards",
      ],
    },
    [SUPER_ADMIN_ID]: {
      accountStatus: "active",
      roles: ["super_administrator"],
      permissions: ["admin:manage_users", "admin:manage_categories", "super_admin:manage_system"],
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
        storagePath: `${userId}/${reportId}/x.jpg`,
        signedUrl: "https://storage.local/up",
        token: "t",
      };
    },
    async verifyObjectExists() {
      return true;
    },
    async createSignedReadUrl(path) {
      return `https://storage.local/read/${encodeURIComponent(path)}`;
    },
  };

  let verifyToken: TokenVerifier;

  async function signJwt(sub: string) {
    return new SignJWT({ role: "authenticated" })
      .setProtectedHeader({ alg: "ES256", kid: "rw04v-key" })
      .setSubject(sub)
      .setIssuer(issuer)
      .setAudience("authenticated")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);
  }

  beforeAll(async () => {
    const pair = await generateKeyPair("ES256");
    privateKey = pair.privateKey;
    const jwk = await exportJWK(pair.publicKey);
    jwk.kid = "rw04v-key";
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
      } catch {
        throw unauthorized("Invalid token");
      }
    };
  });

  it("rejects suspended accounts with 403 ACCOUNT_INACTIVE", async () => {
    const mockDb: DbClient = {
      async query() {
        return { rows: [], rowCount: 0 } as never;
      },
    };
    const app = createApp({
      db: mockDb,
      withTransaction: async (fn) => fn(mockDb),
      verifyToken,
      rbacStore: mockRbacStore,
      storage: mockStorage,
    });

    const token = await signJwt(SUSPENDED_USER_ID);
    const res = await request(app).get("/api/v1/me").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("ACCOUNT_INACTIVE");
  });

  it("allows trusted_contributor on contributor routes but blocks moderation and admin", async () => {
    const mockDb: DbClient = {
      async query(text: string) {
        if (text.includes("FROM public.profiles WHERE id = $1")) {
          return {
            rows: [{ id: TRUSTED_USER_ID, display_name: "Trusted", account_status: "active" }],
            rowCount: 1,
          } as never;
        }
        return { rows: [{ count: "0" }], rowCount: 1 } as never;
      },
    };
    const app = createApp({
      db: mockDb,
      withTransaction: async (fn) => fn(mockDb),
      verifyToken,
      rbacStore: mockRbacStore,
      storage: mockStorage,
    });

    const token = await signJwt(TRUSTED_USER_ID);
    expect(
      (await request(app).get("/api/v1/me").set("Authorization", `Bearer ${token}`)).status
    ).toBe(200);
    expect(
      (await request(app).get("/api/v1/moderation/reports").set("Authorization", `Bearer ${token}`))
        .status
    ).toBe(403);
    expect(
      (await request(app).get("/api/v1/admin/users").set("Authorization", `Bearer ${token}`)).status
    ).toBe(403);
  });

  it("returns 409 Conflict when approving an already-approved report", async () => {
    const mockDb: DbClient = {
      async query(text: string) {
        if (text.includes("FROM public.hazard_reports WHERE id = $1 FOR UPDATE")) {
          return {
            rows: [{ id: REPORT_ID, reporter_id: TRUSTED_USER_ID, moderation_status: "approved" }],
            rowCount: 1,
          } as never;
        }
        return { rows: [], rowCount: 0 } as never;
      },
    };
    const app = createApp({
      db: mockDb,
      withTransaction: async (fn) => fn(mockDb),
      verifyToken,
      rbacStore: mockRbacStore,
      storage: mockStorage,
    });

    const modToken = await signJwt(MOD_ID);
    const res = await request(app)
      .post(`/api/v1/moderation/reports/${REPORT_ID}/approve`)
      .set("Authorization", `Bearer ${modToken}`)
      .send({ mode: "new_hazard", reason: "Duplicate approval attempt" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CONFLICT");
  });

  it("maps PostgreSQL P0001 invalid state transition errors to 400 INVALID_STATE_TRANSITION", async () => {
    const mockDb: DbClient = {
      async query(text: string) {
        if (text.includes("SELECT lifecycle_status, severity FROM public.hazards")) {
          return {
            rows: [{ lifecycle_status: "resolved", severity: "low" }],
            rowCount: 1,
          } as never;
        }
        if (text.includes("UPDATE public.hazards")) {
          const pgErr = new Error(
            "Invalid hazard lifecycle transition from resolved to verified"
          ) as Error & { code: string };
          pgErr.code = "P0001";
          throw pgErr;
        }
        return { rows: [], rowCount: 0 } as never;
      },
    };
    const app = createApp({
      db: mockDb,
      withTransaction: async (fn) => fn(mockDb),
      verifyToken,
      rbacStore: mockRbacStore,
      storage: mockStorage,
    });

    const modToken = await signJwt(MOD_ID);
    const res = await request(app)
      .patch(`/api/v1/moderation/hazards/${HAZARD_ID}/status`)
      .set("Authorization", `Bearer ${modToken}`)
      .send({ lifecycleStatus: "verified", reason: "Invalid transition test" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_STATE_TRANSITION");
  });

  it("rolls back transaction if an error occurs mid-approval", async () => {
    let rolledBack = false;
    let committed = false;
    const mockDb: DbClient = {
      async query(text: string) {
        if (text.includes("FROM public.hazard_reports WHERE id = $1 FOR UPDATE")) {
          return {
            rows: [
              {
                id: REPORT_ID,
                reporter_id: TRUSTED_USER_ID,
                category_id: "55555555-5555-4555-8555-555555555555",
                description: "Test",
                suggested_severity: "low",
                moderation_status: "pending_review",
                observed_location: "POINT(4.26 8.16)",
              },
            ],
            rowCount: 1,
          } as never;
        }
        if (text.includes("INSERT INTO public.hazards")) {
          return { rows: [{ id: HAZARD_ID }], rowCount: 1 } as never;
        }
        if (text.includes("INSERT INTO public.moderation_actions")) {
          throw new Error("Simulated audit failure");
        }
        return { rows: [], rowCount: 0 } as never;
      },
    };

    const txRunner = async <T>(fn: (c: DbClient) => Promise<T>): Promise<T> => {
      try {
        const res = await fn(mockDb);
        committed = true;
        return res;
      } catch (err) {
        rolledBack = true;
        throw err;
      }
    };

    const app = createApp({
      db: mockDb,
      withTransaction: txRunner,
      verifyToken,
      rbacStore: mockRbacStore,
      storage: mockStorage,
    });
    const modToken = await signJwt(MOD_ID);
    const res = await request(app)
      .post(`/api/v1/moderation/reports/${REPORT_ID}/approve`)
      .set("Authorization", `Bearer ${modToken}`)
      .send({ mode: "new_hazard", reason: "Trigger rollback" });

    expect(res.status).toBe(500);
    expect(rolledBack).toBe(true);
    expect(committed).toBe(false);
  });

  it("allows super_administrator to assign super_administrator role to another user", async () => {
    const mockDb: DbClient = {
      async query(text: string) {
        if (text.includes("FROM public.roles WHERE slug = $1")) {
          return { rows: [{ id: "role-uuid" }], rowCount: 1 } as never;
        }
        return { rows: [], rowCount: 1 } as never;
      },
    };
    const app = createApp({
      db: mockDb,
      withTransaction: async (fn) => fn(mockDb),
      verifyToken,
      rbacStore: mockRbacStore,
      storage: mockStorage,
    });

    const saToken = await signJwt(SUPER_ADMIN_ID);
    const res = await request(app)
      .patch(`/api/v1/admin/users/${MOD_ID}/roles`)
      .set("Authorization", `Bearer ${saToken}`)
      .send({ roleSlug: "super_administrator" });
    expect(res.status).toBe(200);
    expect(res.body.data.assignedRole).toBe("super_administrator");
  });

  it("returns 503 DATABASE_UNAVAILABLE when database hostname fails to resolve (ENOTFOUND)", async () => {
    const failingDb: DbClient = {
      async query() {
        const err = new Error("getaddrinfo ENOTFOUND db.example.supabase.co") as Error & {
          code?: string;
        };
        err.code = "ENOTFOUND";
        throw err;
      },
    };
    const app = createApp({
      db: failingDb,
      withTransaction: async (fn) => fn(failingDb),
      verifyToken,
      rbacStore: mockRbacStore,
      storage: mockStorage,
    });

    const res = await request(app).get("/api/v1/categories");
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("DATABASE_UNAVAILABLE");
  });

  it("returns 403 PROFILE_NOT_FOUND on /api/v1/me when user profile is absent", async () => {
    const mockDb: DbClient = {
      async query() {
        return { rows: [], rowCount: 0 } as never;
      },
    };
    const app = createApp({
      db: mockDb,
      withTransaction: async (fn) => fn(mockDb),
      verifyToken,
      rbacStore: {
        async getUserAccess() {
          return null;
        },
      },
      storage: mockStorage,
    });

    const missingUserToken = await signJwt("99999999-9999-4999-8999-999999999999");
    const res = await request(app)
      .get("/api/v1/me")
      .set("Authorization", `Bearer ${missingUserToken}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("PROFILE_NOT_FOUND");
  });

  it("rejects reserved usernames and maps duplicate username 23505 to 409 CONFLICT on PATCH /api/v1/me/profile", async () => {
    const mockDb: DbClient = {
      async query() {
        const err = new Error("duplicate key") as Error & { code?: string; constraint?: string };
        err.code = "23505";
        err.constraint = "profiles_username_key";
        throw err;
      },
    };
    const app = createApp({
      db: mockDb,
      withTransaction: async (fn) => fn(mockDb),
      verifyToken,
      rbacStore: mockRbacStore,
      storage: mockStorage,
    });

    const token = await signJwt(TRUSTED_USER_ID);
    const reservedRes = await request(app)
      .patch("/api/v1/me/profile")
      .set("Authorization", `Bearer ${token}`)
      .send({ username: "Admin" });
    expect(reservedRes.status).toBe(400);
    expect(reservedRes.body.error.code).toBe("VALIDATION_ERROR");

    const dupRes = await request(app)
      .patch("/api/v1/me/profile")
      .set("Authorization", `Bearer ${token}`)
      .send({ username: "Opeyemi_01" });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.message).toBe("This username is already taken.");
  });
});
