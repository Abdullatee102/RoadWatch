# RoadWatch — Row Level Security (RLS) Policies

RLS is enabled on all 16 application tables in `0005_public_views_and_rls_policies.sql`.

## Non-Recursive RBAC Helpers

To avoid infinite recursion on `user_roles`, policies call `SECURITY DEFINER` helpers (`SET search_path = public`):

- `public.has_role(target_user_id, role_slug)`
- `public.has_any_role(target_user_id, role_slugs)`
- `public.is_moderator_or_above(target_user_id)`
- `public.is_admin_or_above(target_user_id)`

## Access Matrix

| Table                                        | Guest (`anon`)                                         | Registered User (`authenticated`)                       | Moderator                                          | Admin / Super Admin                   |
| :------------------------------------------- | :----------------------------------------------------- | :------------------------------------------------------ | :------------------------------------------------- | :------------------------------------ |
| `hazard_categories`                          | Read active                                            | Read active                                             | Read active                                        | Full CRUD                             |
| `platform_config`                            | Denied                                                 | Read                                                    | Read                                               | Full CRUD                             |
| `profiles`                                   | Denied                                                 | Read/update own (`account_status` guarded)              | Read all                                           | Read/update all                       |
| `roles` / `permissions` / `role_permissions` | Denied                                                 | Read                                                    | Read                                               | Read (write via `service_role`)       |
| `user_roles`                                 | Denied                                                 | Read own                                                | Read own                                           | Read all; insert/update others        |
| `hazards`                                    | Read public non-resolved/expired (no `exact_location`) | Read public non-resolved/expired (no `exact_location`)  | Read/update all (via API/RPC for `exact_location`) | Read/update all                       |
| `hazard_reports`                             | Denied                                                 | Insert own (`pending_review` only); read own            | Read all; update moderation                        | Read all; update moderation           |
| `hazard_evidence`                            | Denied                                                 | Insert own; read own or public approved                 | Read all                                           | Read all                              |
| `hazard_confirmations`                       | Denied                                                 | Insert/update own on public active hazards; read public | Read all                                           | Read all                              |
| `hazard_status_history`                      | Denied                                                 | Read for public hazards                                 | Read all                                           | Read all                              |
| `moderation_actions`                         | Denied                                                 | Denied                                                  | Read all; insert own                               | Read all; insert own                  |
| `contributor_points`                         | Denied                                                 | Read own (writes `service_role` only)                   | Read own                                           | Read all (writes `service_role` only) |
| `notifications`                              | Denied                                                 | Read/update own                                         | Read/update own                                    | Read/update own                       |
| `device_tokens`                              | Denied                                                 | CRUD own                                                | CRUD own                                           | CRUD own                              |
