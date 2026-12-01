-- ============================================================================
-- RoadWatch Seed Data (Reference & Configuration Only)
-- Note: Contains no sample incidents, no user credentials, and no secrets.
-- ============================================================================

-- 1. Initial Hazard Categories (5 approved MVP categories)
INSERT INTO public.hazard_categories (slug, name, description, icon_name, display_order, is_active)
VALUES
  ('potholes', 'Potholes', 'Surface cavities, broken asphalt, or deep road depressions.', 'circle-dot', 1, true),
  ('flooding-waterlogging', 'Flooding and waterlogging', 'Standing water, blocked drainage overflow, or submerged road sections.', 'waves', 2, true),
  ('road-erosion-surface-damage', 'Road erosion and surface damage', 'Washed-out shoulders, gullies, crumbling edges, or severe surface wear.', 'triangle-alert', 3, true),
  ('bridge-structural-damage', 'Bridge and structural damage', 'Damaged culverts, bridge decking, guardrails, or structural collapse.', 'construction', 4, true),
  ('road-obstructions', 'Road obstructions', 'Fallen trees, abandoned vehicles, debris, or unannounced blockages.', 'octagon-alert', 5, true)
ON CONFLICT (slug) DO UPDATE
SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  icon_name = EXCLUDED.icon_name,
  display_order = EXCLUDED.display_order,
  is_active = EXCLUDED.is_active;

-- 2. Application Roles
INSERT INTO public.roles (slug, name, description, hierarchy_level)
VALUES
  ('registered_user', 'Registered User', 'Authenticated user able to submit reports and confirm hazards.', 10),
  ('trusted_contributor', 'Trusted Contributor', 'Recognized contributor with reputation-based privileges.', 20),
  ('moderator', 'Moderator', 'Authorized reviewer able to moderate reports and verify hazards.', 30),
  ('administrator', 'Administrator', 'Platform administrator able to manage users, moderators, and categories.', 40),
  ('super_administrator', 'Super Administrator', 'Full system-level administrative control.', 50)
ON CONFLICT (slug) DO UPDATE
SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  hierarchy_level = EXCLUDED.hierarchy_level;

-- 3. Core Permissions
INSERT INTO public.permissions (slug, description)
VALUES
  ('hazard:read_public', 'View publicly approved hazards'),
  ('report:create', 'Submit new hazard reports and evidence'),
  ('report:read_own', 'View own submitted reports'),
  ('confirmation:manage_own', 'Submit and update own hazard confirmations'),
  ('moderation:review_reports', 'Inspect pending reports, exact coordinates, and evidence'),
  ('moderation:decide_reports', 'Approve, reject, or dispute submitted reports'),
  ('moderation:verify_hazards', 'Verify, dispute, resolve, or adjust canonical hazards'),
  ('admin:manage_categories', 'Create and update hazard categories'),
  ('admin:manage_users', 'Manage user statuses and moderator assignments'),
  ('super_admin:manage_system', 'Manage privileged roles and platform configuration')
ON CONFLICT (slug) DO NOTHING;

-- 4. Role-Permission Assignments
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON (
  (r.slug = 'registered_user' AND p.slug IN ('hazard:read_public', 'report:create', 'report:read_own', 'confirmation:manage_own'))
  OR (r.slug = 'trusted_contributor' AND p.slug IN ('hazard:read_public', 'report:create', 'report:read_own', 'confirmation:manage_own'))
  OR (r.slug = 'moderator' AND p.slug IN ('hazard:read_public', 'report:create', 'report:read_own', 'confirmation:manage_own', 'moderation:review_reports', 'moderation:decide_reports', 'moderation:verify_hazards'))
  OR (r.slug = 'administrator' AND p.slug IN ('hazard:read_public', 'report:create', 'report:read_own', 'confirmation:manage_own', 'moderation:review_reports', 'moderation:decide_reports', 'moderation:verify_hazards', 'admin:manage_categories', 'admin:manage_users'))
  OR (r.slug = 'super_administrator')
)
ON CONFLICT DO NOTHING;

-- 5. Default Configurable Platform Settings
INSERT INTO public.platform_config (key, value, description)
VALUES
  (
    'evidence_upload_policy',
    '{"max_files_per_report": 5, "max_file_size_bytes": 10485760, "allowed_mime_types": ["image/jpeg", "image/png", "image/webp"]}'::jsonb,
    'Configurable limits for photographic evidence uploads.'
  ),
  (
    'verification_thresholds',
    '{"corroboration_confirmations_required": null, "auto_expiry_days": null, "note": "Configurable thresholds to be finalized before RW-06"}'::jsonb,
    'Placeholder configuration for community corroboration and expiry thresholds.'
  ),
  (
    'pilot_boundary',
    '{"pilot_name": "Ogbomoso, Oyo State, Nigeria", "boundary_geojson": null, "enforced": false}'::jsonb,
    'Approved pilot geographical boundary configuration (populated once boundary polygon is approved).'
  )
ON CONFLICT (key) DO NOTHING;
