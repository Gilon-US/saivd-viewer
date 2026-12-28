-- Viewer license commerce. Additive only.
-- Existing unpaid DRM licenses keep working. sale_id stays null on those rows.
-- Do not apply to a hosted database until Elon asks.
-- Rollback: run 20261228160000_license_commerce_rollback.sql, then unset LICENSE_COMMERCE_ENABLED.
BEGIN;

ALTER TABLE public.drm_licenses
  ADD COLUMN IF NOT EXISTS sale_id uuid;

CREATE TABLE IF NOT EXISTS public.license_commerce_settings (
  id text PRIMARY KEY DEFAULT 'default',
  paid_floor_cents integer NOT NULL DEFAULT 299 CHECK (paid_floor_cents >= 0),
  delivery_allowance_cents integer NOT NULL DEFAULT 10 CHECK (delivery_allowance_cents >= 0),
  free_video_max_views integer NOT NULL DEFAULT 10 CHECK (free_video_max_views >= 1),
  free_video_max_days integer NOT NULL DEFAULT 7 CHECK (free_video_max_days >= 1),
  dispute_reserve_bps integer NOT NULL DEFAULT 1000 CHECK (dispute_reserve_bps BETWEEN 0 AND 5000),
  default_saivd_fee_bps integer NOT NULL DEFAULT 2000 CHECK (default_saivd_fee_bps BETWEEN 0 AND 10000),
  buyer_country text NOT NULL DEFAULT 'US',
  payout_floor_cents integer NOT NULL DEFAULT 2500 CHECK (payout_floor_cents >= 0),
  hold_days integer NOT NULL DEFAULT 14 CHECK (hold_days >= 0),
  bank_change_cooloff_hours integer NOT NULL DEFAULT 48 CHECK (bank_change_cooloff_hours >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.license_commerce_settings (id) VALUES ('default')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.license_rate_defaults (
  tier text NOT NULL,
  media_category text NOT NULL,
  label text NOT NULL,
  max_views integer,
  validity_hours integer,
  price_cents integer NOT NULL CHECK (price_cents >= 0),
  billing_interval text NOT NULL DEFAULT 'one_time' CHECK (billing_interval IN ('one_time', 'year')),
  sort_order integer NOT NULL DEFAULT 0,
  PRIMARY KEY (tier, media_category),
  CONSTRAINT license_rate_defaults_category CHECK (media_category IN ('image', 'short_video', 'film'))
);

INSERT INTO public.license_rate_defaults (tier, media_category, label, max_views, validity_hours, price_cents, billing_interval, sort_order) VALUES
  ('single_view', 'image', 'Single View', 1, 48, 299, 'one_time', 1),
  ('single_view', 'short_video', 'Single View', 1, 48, 299, 'one_time', 1),
  ('single_view', 'film', 'Single View', 1, 48, 399, 'one_time', 1),
  ('personal', 'image', 'Personal', 10, 168, 299, 'one_time', 2),
  ('personal', 'short_video', 'Personal', 10, 168, 499, 'one_time', 2),
  ('personal', 'film', 'Personal', 10, 168, 1499, 'one_time', 2),
  ('group', 'image', 'Group', 100, 720, 700, 'one_time', 3),
  ('group', 'short_video', 'Group', 100, 720, 2900, 'one_time', 3),
  ('group', 'film', 'Group', 100, 720, 9900, 'one_time', 3),
  ('basic_distribution', 'image', 'Basic Distribution', 1000, 720, 1500, 'one_time', 4),
  ('basic_distribution', 'short_video', 'Basic Distribution', 1000, 720, 7900, 'one_time', 4),
  ('basic_distribution', 'film', 'Basic Distribution', 1000, 720, 39900, 'one_time', 4),
  ('extended_distribution', 'image', 'Extended Distribution', 10000, 2160, 2900, 'one_time', 5),
  ('extended_distribution', 'short_video', 'Extended Distribution', 10000, 2160, 19900, 'one_time', 5),
  ('extended_distribution', 'film', 'Extended Distribution', 10000, 2160, 149900, 'one_time', 5),
  ('professional_distribution', 'image', 'Professional Distribution', 100000, 8760, 7900, 'one_time', 6),
  ('professional_distribution', 'short_video', 'Professional Distribution', 100000, 8760, 49900, 'one_time', 6),
  ('professional_distribution', 'film', 'Professional Distribution', 100000, 8760, 499900, 'one_time', 6),
  ('unlimited', 'image', 'Unlimited', NULL, NULL, 5900, 'year', 7),
  ('unlimited', 'short_video', 'Unlimited', NULL, NULL, 39900, 'year', 7),
  ('unlimited', 'film', 'Unlimited', NULL, NULL, 399900, 'year', 7)
ON CONFLICT (tier, media_category) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.seller_rate_cards (
  owner_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  saivd_fee_bps integer CHECK (saivd_fee_bps IS NULL OR saivd_fee_bps BETWEEN 0 AND 10000),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.seller_rate_card_items (
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  video_id uuid REFERENCES public.videos(id) ON DELETE CASCADE,
  image_id uuid REFERENCES public.images(id) ON DELETE CASCADE,
  tier text NOT NULL,
  media_category text NOT NULL,
  price_cents integer NOT NULL CHECK (price_cents >= 0),
  max_views integer,
  validity_hours integer,
  country_mode text CHECK (country_mode IN ('allow', 'block')),
  countries text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT seller_rate_card_items_scope CHECK (
    (video_id IS NULL AND image_id IS NULL)
    OR (video_id IS NOT NULL AND image_id IS NULL)
    OR (video_id IS NULL AND image_id IS NOT NULL)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS seller_rate_card_items_account_uidx
  ON public.seller_rate_card_items (owner_id, tier, media_category)
  WHERE video_id IS NULL AND image_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS seller_rate_card_items_video_uidx
  ON public.seller_rate_card_items (owner_id, video_id, tier)
  WHERE video_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS seller_rate_card_items_image_uidx
  ON public.seller_rate_card_items (owner_id, image_id, tier)
  WHERE image_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.license_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  video_id uuid REFERENCES public.videos(id) ON DELETE CASCADE,
  image_id uuid REFERENCES public.images(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  tier text NOT NULL,
  media_category text NOT NULL,
  snapshot jsonb NOT NULL,
  price_cents integer NOT NULL CHECK (price_cents >= 0),
  currency text NOT NULL DEFAULT 'usd',
  status text NOT NULL DEFAULT 'live' CHECK (status IN ('live', 'expired', 'replaced')),
  inversion_confirmed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  expired_at timestamptz,
  CONSTRAINT license_offers_one_work CHECK (num_nonnulls(video_id, image_id) = 1)
);
CREATE INDEX IF NOT EXISTS license_offers_owner_idx ON public.license_offers (owner_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.license_sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid NOT NULL REFERENCES public.license_offers(id),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  buyer_email text NOT NULL,
  buyer_country text,
  snapshot jsonb NOT NULL,
  price_cents integer NOT NULL,
  tax_cents integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'usd',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'free', 'failed', 'refunded', 'disputed', 'mismatch')),
  stripe_checkout_session_id text,
  stripe_payment_intent_id text,
  stripe_subscription_id text,
  stripe_fee_cents integer,
  drm_license_id uuid REFERENCES public.drm_licenses(id),
  license_token text,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
CREATE INDEX IF NOT EXISTS license_sales_owner_idx ON public.license_sales (owner_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS license_sales_checkout_uidx
  ON public.license_sales (stripe_checkout_session_id)
  WHERE stripe_checkout_session_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.license_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL REFERENCES public.license_sales(id),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_type text NOT NULL CHECK (entry_type IN ('sale', 'renewal', 'refund', 'dispute', 'adjustment')),
  license_cents integer NOT NULL,
  tax_cents integer NOT NULL DEFAULT 0,
  stripe_fee_cents integer NOT NULL DEFAULT 0,
  net_cents integer NOT NULL,
  saivd_fee_bps integer NOT NULL,
  saivd_cents integer NOT NULL,
  seller_cents integer NOT NULL,
  reserve_cents integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS license_ledger_owner_idx ON public.license_ledger (owner_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.seller_payout_profiles (
  owner_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  account_name_enc text,
  routing_last4 text,
  account_last4 text,
  details_enc text,
  pending_details_enc text,
  pending_effective_at timestamptz,
  screening_status text NOT NULL DEFAULT 'pending' CHECK (screening_status IN ('pending', 'clear', 'hold')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.settlement_periods (
  id text PRIMARY KEY,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'approved', 'closed')),
  hold_until timestamptz,
  approved_by uuid REFERENCES auth.users(id),
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.settlement_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id text NOT NULL REFERENCES public.settlement_periods(id),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  seller_cents integer NOT NULL,
  reserve_cents integer NOT NULL DEFAULT 0,
  payable_cents integer NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'held', 'approved', 'paid', 'rolled')),
  bank_reference text,
  paid_by uuid REFERENCES auth.users(id),
  paid_at timestamptz,
  UNIQUE (period_id, owner_id)
);

CREATE TABLE IF NOT EXISTS public.license_billing_events (
  stripe_event_id text PRIMARY KEY,
  event_type text,
  payload_json jsonb,
  outcome text,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'license_commerce_settings','license_rate_defaults','seller_rate_cards','seller_rate_card_items',
    'license_offers','license_sales','license_ledger','seller_payout_profiles',
    'settlement_periods','settlement_lines','license_billing_events'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO service_role', t);
  END LOOP;
END $$;

COMMIT;
