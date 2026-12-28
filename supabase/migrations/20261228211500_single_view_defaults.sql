-- Lower Single View defaults and the paid floor so $0.99 image and $1.99 short-video offers can be sold.
BEGIN;

UPDATE public.license_commerce_settings
SET paid_floor_cents = 99, updated_at = now()
WHERE id = 'default';

UPDATE public.license_rate_defaults
SET price_cents = 99
WHERE tier = 'single_view' AND media_category = 'image';

UPDATE public.license_rate_defaults
SET price_cents = 199
WHERE tier = 'single_view' AND media_category = 'short_video';

UPDATE public.seller_rate_card_items
SET price_cents = 99, updated_at = now()
WHERE tier = 'single_view' AND media_category = 'image' AND price_cents = 299;

UPDATE public.seller_rate_card_items
SET price_cents = 199, updated_at = now()
WHERE tier = 'single_view' AND media_category = 'short_video' AND price_cents = 299;

COMMIT;
