# RoadWatch — API Authorization (RBAC)

Implemented in `services/api/src/middleware/rbac.ts`.

## Database-Backed Role & Permission Loading

- On every authenticated request, `createLoadRbacMiddleware` queries `public.profiles`, `public.user_roles`, `public.roles`, `public.role_permissions`, and `public.permissions`.
- Inactive accounts (`suspended`, `deactivated`) are rejected with `403 ACCOUNT_INACTIVE`.
- Client-supplied role claims are never trusted.

## Middleware Guards

- `requireRoles(...roles)`
- `requirePermission(permissionSlug)`
- `requireModeratorOrAbove` (`moderator`, `administrator`, `super_administrator`)
- `requireAdminOrAbove` (`administrator`, `super_administrator`)
- `requireSuperAdmin` (`super_administrator`)

## Self-Promotion Protections

- `PATCH /api/v1/me/profile` uses `updateProfileSchema.strict()`, rejecting `account_status`, `roles`, or `points`.
- `PATCH /api/v1/admin/users/:id/roles` explicitly blocks `targetUserId === actorId` (`403`) and restricts assigning `super_administrator` to `super_administrator` actors.
