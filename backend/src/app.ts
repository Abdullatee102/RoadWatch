import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pool, withTransaction, type DbClient } from "./config/db.js";
import { env } from "./config/env.js";
import {
  createAuthMiddleware,
  createSupabaseJwksVerifier,
  type TokenVerifier,
} from "./middleware/auth.js";
import { errorHandlerMiddleware } from "./middleware/errorHandler.js";
import { globalLimiter } from "./middleware/rateLimit.js";
import { createDbRbacStore, createLoadRbacMiddleware, type RbacStore } from "./middleware/rbac.js";
import { requestContextMiddleware } from "./middleware/requestContext.js";
import { createAdminRouter } from "./modules/admin/adminRouter.js";
import { createCategoriesRouter } from "./modules/categories/categoriesRouter.js";
import { createHazardsRouter } from "./modules/hazards/hazardsRouter.js";
import { createMeRouter } from "./modules/me/meRouter.js";
import { createModerationRouter } from "./modules/moderation/moderationRouter.js";
import { createNotificationsRouter } from "./modules/notifications/notificationsRouter.js";
import { createReportsRouter } from "./modules/reports/reportsRouter.js";
import { healthRouter } from "./routes/health.js";
import { createSupabaseStorageService, type StorageService } from "./services/storageService.js";
import { notFound } from "./utils/errors.js";

export interface AppDependencies {
  db?: DbClient;
  withTransaction?: <T>(fn: (client: DbClient) => Promise<T>) => Promise<T>;
  verifyToken?: TokenVerifier;
  rbacStore?: RbacStore;
  storage?: StorageService;
}

export function createApp(deps: AppDependencies = {}) {
  const db = deps.db ?? pool;
  const txRunner = deps.withTransaction ?? withTransaction;
  const verifyToken = deps.verifyToken ?? createSupabaseJwksVerifier();
  const rbacStore = deps.rbacStore ?? createDbRbacStore(db);
  const storage = deps.storage ?? createSupabaseStorageService();

  const requireAuth = createAuthMiddleware(verifyToken);
  const loadRbac = createLoadRbacMiddleware(rbacStore);

  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(requestContextMiddleware);
  app.use(globalLimiter);

  // Health endpoints
  app.use(healthRouter);
  app.use(env.API_PREFIX, healthRouter);

  // Public & mixed routes
  app.use(`${env.API_PREFIX}/categories`, createCategoriesRouter(db, verifyToken));
  app.use(
    `${env.API_PREFIX}/hazards`,
    createHazardsRouter({
      db,
      withTransaction: txRunner,
      storage,
      verifyToken,
      requireAuth,
      loadRbac,
    })
  );

  // Authenticated routes
  app.use(`${env.API_PREFIX}/me`, requireAuth, loadRbac, createMeRouter(db));
  app.use(
    `${env.API_PREFIX}/reports`,
    requireAuth,
    loadRbac,
    createReportsRouter({ db, withTransaction: txRunner, storage })
  );
  app.use(`${env.API_PREFIX}/notifications`, requireAuth, loadRbac, createNotificationsRouter(db));

  // Moderator & Admin routes
  app.use(
    `${env.API_PREFIX}/moderation`,
    requireAuth,
    loadRbac,
    createModerationRouter({ db, withTransaction: txRunner, storage })
  );
  app.use(`${env.API_PREFIX}/admin`, requireAuth, loadRbac, createAdminRouter(db, txRunner));

  // 404 & centralized error handler
  app.use((_req, _res, next) => {
    next(notFound("Endpoint not found", "ROUTE_NOT_FOUND"));
  });
  app.use(errorHandlerMiddleware);

  return app;
}
