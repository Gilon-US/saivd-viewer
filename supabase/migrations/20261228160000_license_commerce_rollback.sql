-- Rollback for 20261228160000_license_commerce.sql
-- Safe for existing unpaid DRM: drm_licenses rows stay; only the nullable sale_id column is removed.
-- Do not apply to a hosted database until Elon asks.
BEGIN;

DROP TABLE IF EXISTS public.license_billing_events;
DROP TABLE IF EXISTS public.settlement_lines;
DROP TABLE IF EXISTS public.settlement_periods;
DROP TABLE IF EXISTS public.seller_payout_profiles;
DROP TABLE IF EXISTS public.license_ledger;
DROP TABLE IF EXISTS public.license_sales;
DROP TABLE IF EXISTS public.license_offers;
DROP TABLE IF EXISTS public.seller_rate_card_items;
DROP TABLE IF EXISTS public.seller_rate_cards;
DROP TABLE IF EXISTS public.license_rate_defaults;
DROP TABLE IF EXISTS public.license_commerce_settings;

ALTER TABLE public.drm_licenses DROP COLUMN IF EXISTS sale_id;

COMMIT;
