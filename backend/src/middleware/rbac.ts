import type { NextFunction, Request, Response } from "express";
import type { UserRole } from "@roadwatch/shared";
import type { DbClient } from "../config/db.js";
import { forbidden, unauthorized } from "../utils/errors.js";

export interface UserAccessInfo {
  accountStatus: "active" | "suspended" | "deactivated";
  roles: UserRole[];
  permissions: string[];
}

export interface RbacStore {
  getUserAccess(userId: string): Promise<UserAccessInfo | null>;
}

export function createDbRbacStore(db: DbClient): RbacStore {
  return {
    async getUserAccess(userId: string): Promise<UserAccessInfo | null> {
      const profileRes = await db.query<{ account_status: UserAccessInfo["accountStatus"] }>(
        `SELECT account_status FROM public.profiles WHERE id = $1 LIMIT 1`,
        [userId]
      );

      if (profileRes.rowCount === 0) {
        return null;
      }

      const rolesRes = await db.query<{ slug: UserRole }>(
        `SELECT r.slug
         FROM public.user_roles ur
         JOIN public.roles r ON r.id = ur.role_id
         WHERE ur.user_id = $1 AND ur.revoked_at IS NULL`,
        [userId]
      );

      const permsRes = await db.query<{ slug: string }>(
        `SELECT DISTINCT p.slug
         FROM public.user_roles ur
         JOIN public.role_permissions rp ON rp.role_id = ur.role_id
         JOIN public.permissions p ON p.id = rp.permission_id
         WHERE ur.user_id = $1 AND ur.revoked_at IS NULL`,
        [userId]
      );

      return {
        accountStatus: profileRes.rows[0].account_status,
        roles: rolesRes.rows.map((r) => r.slug),
        permissions: permsRes.rows.map((p) => p.slug),
      };
    },
  };
}

export function createLoadRbacMiddleware(rbacStore: RbacStore) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.auth) {
        throw unauthorized();
      }
      const access = await rbacStore.getUserAccess(req.auth.userId);
      if (!access) {
        throw forbidden("User profile is not provisioned", "PROFILE_NOT_FOUND");
      }
      if (access.accountStatus !== "active") {
        throw forbidden(`Account is ${access.accountStatus}`, "ACCOUNT_INACTIVE");
      }

      req.auth.roles = access.roles;
      req.auth.permissions = access.permissions;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireRoles(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(unauthorized());
      return;
    }
    const userRoles = req.auth.roles ?? [];
    if (!allowedRoles.some((role) => userRoles.includes(role))) {
      next(forbidden("You do not have the required role for this operation"));
      return;
    }
    next();
  };
}

export function requirePermission(permissionSlug: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(unauthorized());
      return;
    }
    const permissions = req.auth.permissions ?? [];
    if (!permissions.includes(permissionSlug)) {
      next(forbidden(`Missing required permission: ${permissionSlug}`));
      return;
    }
    next();
  };
}

export const requireModeratorOrAbove = requireRoles(
  "moderator",
  "administrator",
  "super_administrator"
);

export const requireAdminOrAbove = requireRoles("administrator", "super_administrator");

export const requireSuperAdmin = requireRoles("super_administrator");
