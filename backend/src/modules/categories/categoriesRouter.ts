import { Router } from "express";
import type { DbClient } from "../../config/db.js";
import { createOptionalAuthMiddleware, type TokenVerifier } from "../../middleware/auth.js";
import { createDbRbacStore } from "../../middleware/rbac.js";
import { sendSuccess } from "../../utils/response.js";

export interface CategoryRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon_name: string;
  display_order: number;
  is_active: boolean;
}

export function createCategoriesRouter(db: DbClient, verifyToken: TokenVerifier): Router {
  const router = Router();
  const optionalAuth = createOptionalAuthMiddleware(verifyToken);
  const rbacStore = createDbRbacStore(db);

  router.get("/", optionalAuth, async (req, res, next) => {
    try {
      let includeInactive = false;
      if (req.query.includeInactive === "true" && req.auth) {
        const access = await rbacStore.getUserAccess(req.auth.userId);
        includeInactive = Boolean(
          access?.roles.some((r) => r === "administrator" || r === "super_administrator")
        );
      }

      const result = await db.query<CategoryRow>(
        `SELECT id, slug, name, description, icon_name, display_order, is_active
         FROM public.hazard_categories
         ${includeInactive ? "" : "WHERE is_active = true"}
         ORDER BY display_order ASC, name ASC`
      );

      sendSuccess(res, result.rows);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
