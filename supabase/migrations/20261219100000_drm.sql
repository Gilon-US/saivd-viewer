-- Viewer: premium plan, media description, licenses, creator link, public library. Additive only.
-- Every new table is closed to browsers: only the server (service_role) reads or writes it.
-- Do not apply to a hosted database until Elon asks.
BEGIN;

-- 1. Premium plan ------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS plan_ends_at timestamptz;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_plan_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_plan_check
  CHECK (plan = 'standard' OR (plan = 'premium' AND plan_ends_at IS NOT NULL));
GRANT SELECT (plan, plan_ends_at) ON public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.drm_is_premium(p_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user AND plan = 'premium' AND plan_ends_at > now());
$$;

-- 2. Media description -------------------------------------------------------
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS title text;
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS duration integer;
ALTER TABLE public.images ADD COLUMN IF NOT EXISTS title text;
ALTER TABLE public.images ADD COLUMN IF NOT EXISTS description text;

-- 3. Licenses ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.drm_licenses (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  video_id     uuid REFERENCES public.videos(id) ON DELETE CASCADE,
  image_id     uuid REFERENCES public.images(id) ON DELETE CASCADE,
  token_hash   text NOT NULL UNIQUE,
  label        text CHECK (char_length(label) <= 120),
  starts_at    timestamptz,
  ends_at      timestamptz,
  max_views    integer CHECK (max_views BETWEEN 1 AND 1000000),
  views_used   integer NOT NULL DEFAULT 0 CHECK (views_used >= 0),
  country_mode text CHECK (country_mode IN ('allow', 'block')),
  countries    text[] NOT NULL DEFAULT '{}',
  revoked_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT drm_licenses_one_work CHECK (num_nonnulls(video_id, image_id) = 1),
  CONSTRAINT drm_licenses_dates CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at),
  CONSTRAINT drm_licenses_views CHECK (max_views IS NULL OR views_used <= max_views),
  CONSTRAINT drm_licenses_countries CHECK (
    (country_mode IS NULL AND cardinality(countries) = 0)
    OR (country_mode IS NOT NULL AND cardinality(countries) BETWEEN 1 AND 249
        AND array_to_string(countries, ',') ~ '^[A-Z]{2}(,[A-Z]{2})*$'))
);
CREATE INDEX IF NOT EXISTS drm_licenses_owner_idx ON public.drm_licenses (owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS drm_licenses_video_idx ON public.drm_licenses (video_id) WHERE video_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS drm_licenses_image_idx ON public.drm_licenses (image_id) WHERE image_id IS NOT NULL;

-- Counts by day and country only. Nothing that identifies a visitor.
CREATE TABLE IF NOT EXISTS public.drm_view_counts (
  license_id uuid NOT NULL REFERENCES public.drm_licenses(id) ON DELETE CASCADE,
  day        date NOT NULL,
  country    text NOT NULL DEFAULT '--',
  opens      integer NOT NULL DEFAULT 0,
  PRIMARY KEY (license_id, day, country)
);

-- The work must belong to the license owner. Creating a license or changing its rules needs an
-- active premium plan; revoking and counting do not, so existing links outlive the plan.
CREATE OR REPLACE FUNCTION public.drm_license_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  work_owner uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (NEW.owner_id, NEW.video_id, NEW.image_id, NEW.token_hash)
       IS DISTINCT FROM (OLD.owner_id, OLD.video_id, OLD.image_id, OLD.token_hash) THEN
      RAISE EXCEPTION 'license_identity_is_fixed';
    END IF;
    IF OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS DISTINCT FROM OLD.revoked_at THEN
      RAISE EXCEPTION 'license_is_revoked';
    END IF;
    IF (NEW.label, NEW.starts_at, NEW.ends_at, NEW.max_views, NEW.country_mode, NEW.countries)
       IS NOT DISTINCT FROM
       (OLD.label, OLD.starts_at, OLD.ends_at, OLD.max_views, OLD.country_mode, OLD.countries) THEN
      RETURN NEW;
    END IF;
    IF OLD.revoked_at IS NOT NULL THEN RAISE EXCEPTION 'license_is_revoked'; END IF;
    NEW.updated_at := now();
  ELSE
    SELECT user_id INTO work_owner FROM public.videos WHERE id = NEW.video_id;
    IF NEW.image_id IS NOT NULL THEN
      SELECT user_id INTO work_owner FROM public.images WHERE id = NEW.image_id;
    END IF;
    IF work_owner IS DISTINCT FROM NEW.owner_id THEN RAISE EXCEPTION 'work_not_owned'; END IF;
  END IF;
  IF NOT public.drm_is_premium(NEW.owner_id) THEN RAISE EXCEPTION 'premium_required'; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS drm_license_guard ON public.drm_licenses;
CREATE TRIGGER drm_license_guard BEFORE INSERT OR UPDATE ON public.drm_licenses
  FOR EACH ROW EXECUTE FUNCTION public.drm_license_guard();

-- The only way a license is opened. Checks and counts in one step under a row lock.
-- p_same_view is true when the server has verified a still-valid view ticket for this license.
CREATE OR REPLACE FUNCTION public.drm_open_license(p_token_hash text, p_country text, p_same_view boolean)
RETURNS TABLE (status text, license_id uuid, kind text, work_id uuid, storage_ref text, duration integer, counted boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE
  l public.drm_licenses%ROWTYPE;
  c text := CASE WHEN upper(coalesce(p_country, '')) ~ '^[A-Z]{2}$' THEN upper(p_country) END;
  refusal text;
  k text;
  w uuid;
  ref text;
  dur integer;
BEGIN
  SELECT * INTO l FROM public.drm_licenses WHERE token_hash = p_token_hash FOR UPDATE;
  IF NOT FOUND THEN
    refusal := 'not_found';
  ELSIF l.revoked_at IS NOT NULL THEN
    refusal := 'revoked';
  ELSIF l.starts_at > now() THEN
    refusal := 'not_started';
  ELSIF l.ends_at <= now() THEN
    refusal := 'expired';
  ELSIF l.country_mode IS NOT NULL AND c IS NULL THEN
    refusal := 'country_unknown';
  ELSIF (l.country_mode = 'allow' AND NOT c = ANY (l.countries))
     OR (l.country_mode = 'block' AND c = ANY (l.countries)) THEN
    refusal := 'country_not_allowed';
  ELSIF NOT coalesce(p_same_view, false) AND l.views_used >= l.max_views THEN
    refusal := 'no_views_left';
  END IF;
  IF refusal IS NOT NULL THEN
    RETURN QUERY SELECT refusal, l.id, NULL::text, NULL::uuid, NULL::text, NULL::integer, false;
    RETURN;
  END IF;

  IF l.video_id IS NOT NULL THEN
    SELECT 'video', v.id, coalesce(v.processed_url, v.original_url), v.duration INTO k, w, ref, dur
      FROM public.videos v WHERE v.id = l.video_id;
  ELSE
    SELECT 'image', i.id, coalesce(i.processed_url, i.original_url), NULL::integer INTO k, w, ref, dur
      FROM public.images i WHERE i.id = l.image_id;
  END IF;

  IF NOT coalesce(p_same_view, false) THEN
    UPDATE public.drm_licenses SET views_used = views_used + 1 WHERE id = l.id;
    INSERT INTO public.drm_view_counts AS t (license_id, day, country, opens)
      VALUES (l.id, (now() AT TIME ZONE 'utc')::date, coalesce(c, '--'), 1)
      ON CONFLICT ON CONSTRAINT drm_view_counts_pkey DO UPDATE SET opens = t.opens + 1;
  END IF;
  RETURN QUERY SELECT 'ok'::text, l.id, k, w, ref, dur, NOT coalesce(p_same_view, false);
END $$;

-- 4. Creator link (Open my gallery) ------------------------------------------
CREATE TABLE IF NOT EXISTS public.creator_links (
  creator_id uuid PRIMARY KEY,              -- account id in the creator app
  user_id    uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.used_passes (
  jti        text PRIMARY KEY,              -- primary key: a second use of the same pass fails
  expires_at timestamptz NOT NULL
);

-- 5. Public library ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.drm_libraries (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id     uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  title        text CHECK (char_length(title) <= 120),
  is_public    boolean NOT NULL DEFAULT false,
  link_version integer NOT NULL DEFAULT 1,
  token_hash   text NOT NULL UNIQUE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.drm_library_items (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  library_id uuid NOT NULL REFERENCES public.drm_libraries(id) ON DELETE CASCADE,
  video_id   uuid REFERENCES public.videos(id) ON DELETE CASCADE,
  image_id   uuid REFERENCES public.images(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT drm_library_items_one_work CHECK (num_nonnulls(video_id, image_id) = 1),
  UNIQUE (library_id, video_id),
  UNIQUE (library_id, image_id)
);
CREATE OR REPLACE FUNCTION public.drm_library_item_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  lib_owner uuid;
  work_owner uuid;
BEGIN
  SELECT owner_id INTO lib_owner FROM public.drm_libraries WHERE id = NEW.library_id;
  IF NEW.video_id IS NOT NULL THEN SELECT user_id INTO work_owner FROM public.videos WHERE id = NEW.video_id;
  ELSE SELECT user_id INTO work_owner FROM public.images WHERE id = NEW.image_id; END IF;
  IF work_owner IS DISTINCT FROM lib_owner THEN RAISE EXCEPTION 'work_not_owned'; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS drm_library_item_guard ON public.drm_library_items;
CREATE TRIGGER drm_library_item_guard BEFORE INSERT OR UPDATE ON public.drm_library_items
  FOR EACH ROW EXECUTE FUNCTION public.drm_library_item_guard();

-- 6. Access: server only -----------------------------------------------------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['drm_licenses','drm_view_counts','creator_links','used_passes','drm_libraries','drm_library_items'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO service_role', t);
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.drm_is_premium(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.drm_open_license(text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.drm_is_premium(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.drm_open_license(text, text, boolean) TO service_role;

COMMIT;
