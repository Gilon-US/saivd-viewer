-- Emergency rollback for 20261209180000_users_profile_parity.sql.
-- Do not run this unless explicitly asked.
-- Restores the 2026-12-09 live grants, role check, policies, and function bodies.
-- Stops if any profile already uses artist or artist_admin.

BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.profiles WHERE role IN ('artist', 'artist_admin')
  ) THEN
    RAISE EXCEPTION 'rollback stopped: artist roles are in use';
  END IF;
END $$;

DROP POLICY IF EXISTS "Users can view profiles (self or staff)" ON public.profiles;
CREATE POLICY "Users can view profiles (self or staff)"
  ON public.profiles
  FOR SELECT
  USING (
    (auth.uid() = id)
    OR (get_my_profile_role() = ANY (ARRAY['admin'::text, 'superuser'::text]))
  );

DROP POLICY IF EXISTS "Users can update profiles (self or staff)" ON public.profiles;
CREATE POLICY "Users can update profiles (self or staff)"
  ON public.profiles
  FOR UPDATE
  USING (
    (auth.uid() = id)
    OR (get_my_profile_role() = ANY (ARRAY['admin'::text, 'superuser'::text]))
  );

DROP POLICY IF EXISTS "Staff can read audit log" ON public.admin_audit_log;
CREATE POLICY "Staff can read audit log"
  ON public.admin_audit_log
  FOR SELECT
  USING (
    (EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
        AND p.role = ANY (ARRAY['admin'::text, 'superuser'::text])
    ))
    OR (
      (SELECT lower(trim(profiles.email)) FROM profiles WHERE profiles.id = auth.uid())
      = lower(trim('elon@saivd.io'::text))
    )
  );

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role = ANY (ARRAY['user'::text, 'admin'::text, 'superuser'::text]));

COMMENT ON COLUMN public.profiles.role IS
  'Application-level role: user, admin, or superuser';

DROP FUNCTION IF EXISTS public.set_user_role(text, uuid);
DROP FUNCTION IF EXISTS public.is_current_user_staff();

REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL PRIVILEGES (
  id, email, display_name, created_at, updated_at, role,
  avatar_url, twitter_url, instagram_url, facebook_url, youtube_url, tiktok_url, website_url,
  numeric_user_id
) ON TABLE public.profiles FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN
  ON TABLE public.profiles TO anon, authenticated;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_numeric_user_id_key;
ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS numeric_user_id,
  DROP COLUMN IF EXISTS avatar_url,
  DROP COLUMN IF EXISTS twitter_url,
  DROP COLUMN IF EXISTS instagram_url,
  DROP COLUMN IF EXISTS facebook_url,
  DROP COLUMN IF EXISTS youtube_url,
  DROP COLUMN IF EXISTS tiktok_url,
  DROP COLUMN IF EXISTS website_url;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (NEW.id, NEW.email, split_part(NEW.email, '@', 1))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_profile_role()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$function$;

CREATE OR REPLACE FUNCTION public.guard_profile_role_change()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  jwt_role text;
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    jwt_role := coalesce(nullif(trim(current_setting('request.jwt.claim.role', true)), ''), '');
    IF current_user IN ('postgres', 'supabase_admin', 'service_role')
       OR jwt_role = 'service_role' THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'role changes must go through the admin API';
  END IF;
  RETURN NEW;
END;
$function$;

COMMIT;
