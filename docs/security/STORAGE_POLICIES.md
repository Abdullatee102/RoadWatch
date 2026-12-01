# RoadWatch — Supabase Storage Policies

Implemented in `supabase/migrations/0006_storage_bucket_and_policies.sql`.

## Bucket Configuration

- **Bucket ID:** `hazard-evidence`
- **Public:** `false` (private by default)
- **Max File Size:** `10485760` bytes (10 MiB)
- **Allowed MIME Types:** `image/jpeg`, `image/png`, `image/webp`

## Object Path Convention

All uploaded files must follow:

```text
{user_id}/{report_id}/{filename}
```

## Storage RLS Policies (`storage.objects`)

1. **Upload (`INSERT`):** Authenticated users may upload only into their own top-level folder (`(storage.foldername(name))[1] = auth.uid()::text`).
2. **Overwrite (`UPDATE`):** No `UPDATE` policy is granted to users, preventing overwrites of existing evidence.
3. **Read (`SELECT`):** Restricted to:
   - The uploader (`(storage.foldername(name))[1] = auth.uid()::text`),
   - Authorized moderators/administrators (`public.is_moderator_or_above(auth.uid())`), or
   - Authenticated viewers when the object is linked to an `approved` report on an active `is_public = true` hazard (public guest rendering will use backend-issued signed URLs).
4. **Delete (`DELETE`):** Uploaders may delete only while the parent report is still `pending_review`; administrators may delete any object.
