# License commerce rollback

Paid licensing is additive. Existing unpaid DRM links do not depend on the commerce tables.

## Fast rollback (no schema change)

1. Unset `LICENSE_COMMERCE_ENABLED` or set it to any value other than `1`.
2. Restart the viewer app.
3. New offers, checkout, and settlement stop. Existing unpaid `/l/{token}` licenses keep working.
4. Already paid licenses keep working. Webhooks for in-flight license payments still activate those licenses so buyers are not stranded.

## Full rollback (schema)

Only after the flag is off and no in-flight license Checkout sessions remain:

1. Confirm `LICENSE_COMMERCE_ENABLED` is off.
2. Apply `saivd-viewer/supabase/migrations/20261228160000_license_commerce_rollback.sql`.
3. Redeploy the previous viewer build if the commerce UI must disappear from the running app.

Do not drop `drm_licenses`. The rollback only removes the nullable `sale_id` column and the commerce tables.

## What stays

- Unpaid license create, edit, revoke, open, and view counting
- Storage billing Checkout and webhooks
- Watermarked playback
