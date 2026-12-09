-- Viewer Users parity with the creator staff process.
-- Written from the 2026-12-09 read-only snapshot of project olynenlvldvpqshbckzj.
-- Do not apply this file until the viewer user APIs read email with the service role.
-- Do not run it with supabase db push. Apply the file once, only when asked.
--
-- Does not add RSA columns, photo, bio, logo, or qr_overlay_position.
-- Does not copy creator numeric IDs. The new ids are a local sequence.
-- handle_new_user keeps its live body, including ON CONFLICT (id) DO NOTHING.

BEGIN;

-- A. Signup already runs as the owner. Pin the search path before grants change.
ALTER FUNCTION public.handle_new_user() SECURITY DEFINER;
ALTER FUNCTION public.handle_new_user() SET search_path = public;

-- B. Columns the Users edit screen saves on the creator.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url text,
  ADD COLUMN IF NOT EXISTS twitter_url text,
  ADD COLUMN IF NOT EXISTS instagram_url text,
  ADD COLUMN IF NOT EXISTS facebook_url text,
  ADD COLUMN IF NOT EXISTS youtube_url text,
  ADD COLUMN IF NOT EXISTS tiktok_url text,
  ADD COLUMN IF NOT EXISTS website_url text;

-- C. Local numeric id. Existing rows are numbered by created_at, then id.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS numeric_user_id integer;

WITH ordered AS (
  SELECT id,
         row_number() OVER (ORDER BY created_at ASC NULLS LAST, id ASC) AS n
  FROM public.profiles
  WHERE numeric_user_id IS NULL
)
UPDATE public.profiles AS p
SET numeric_user_id = ordered.n
FROM ordered
WHERE p.id = ordered.id;

CREATE SEQUENCE IF NOT EXISTS public.profiles_numeric_user_id_seq;

SELECT setval(
  'public.profiles_numeric_user_id_seq',
  GREATEST((SELECT COALESCE(MAX(numeric_user_id), 1) FROM public.profiles), 1),
  true
);

ALTER TABLE public.profiles
  ALTER COLUMN numeric_user_id SET DEFAULT nextval('public.profiles_numeric_user_id_seq');
ALTER SEQUENCE public.profiles_numeric_user_id_seq
  OWNED BY public.profiles.numeric_user_id;
ALTER TABLE public.profiles
  ALTER COLUMN numeric_user_id SET NOT NULL;
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_numeric_user_id_key;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_numeric_user_id_key UNIQUE (numeric_user_id);

GRANT USAGE, SELECT ON SEQUENCE public.profiles_numeric_user_id_seq TO service_role;

-- D. Same role set as the creator.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('user', 'admin', 'superuser', 'artist', 'artist_admin'));

COMMENT ON COLUMN public.profiles.role IS
  'Application-level role: user, admin, superuser, artist, or artist_admin';

-- E. Staff check uses the login email from the JWT, never profiles.email.
CREATE OR REPLACE FUNCTION public.is_current_user_staff()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT lower(coalesce(auth.jwt()->>'email', '')) = 'elon@saivd.io'
      OR EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid()
          AND role IN ('admin', 'superuser', 'artist_admin')
      );
$$;

REVOKE ALL ON FUNCTION public.is_current_user_staff() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_current_user_staff() TO authenticated;

-- F. Direct-database role change. The screen still updates roles with the service role.
--    guard_profile_role_change stays. This function runs as postgres, so the guard allows it.
CREATE OR REPLACE FUNCTION public.set_user_role(new_role text, target_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  caller_role text;
  caller_email text;
  current_target_role text;
  target_email text;
  admin_count int;
  is_privileged boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('saivd_admin_cap'));

  IF new_role NOT IN ('user', 'admin', 'superuser', 'artist', 'artist_admin') THEN
    RAISE EXCEPTION 'invalid role %', new_role;
  END IF;

  caller_email := lower(coalesce(auth.jwt()->>'email', ''));
  SELECT p.role INTO caller_role FROM public.profiles p WHERE p.id = auth.uid();
  is_privileged :=
    caller_role IS NOT DISTINCT FROM 'superuser'
    OR (caller_email IS NOT NULL AND lower(trim(caller_email)) = lower(trim('elon@saivd.io')));

  SELECT role, email INTO current_target_role, target_email FROM public.profiles WHERE id = target_id;
  IF current_target_role IS NULL THEN
    RAISE EXCEPTION 'target user not found';
  END IF;

  IF target_email IS NOT NULL AND lower(trim(target_email)) = lower(trim('elon@saivd.io')) THEN
    RAISE EXCEPTION 'cannot change this account';
  END IF;

  IF NOT is_privileged THEN
    IF caller_role IS DISTINCT FROM 'admin' AND caller_role IS DISTINCT FROM 'artist_admin' THEN
      RAISE EXCEPTION 'only superuser can change roles';
    END IF;
    IF target_id = auth.uid() THEN
      RAISE EXCEPTION 'cannot change own role';
    END IF;
    IF current_target_role = 'superuser' THEN
      RAISE EXCEPTION 'cannot change a superuser';
    END IF;
    IF new_role NOT IN ('user', 'artist', 'artist_admin', 'admin') THEN
      RAISE EXCEPTION 'cannot assign superuser';
    END IF;
    IF new_role = 'admin' AND current_target_role IS DISTINCT FROM 'admin' THEN
      SELECT COUNT(*) INTO admin_count FROM public.profiles WHERE role = 'admin';
      IF admin_count >= 3 THEN
        RAISE EXCEPTION 'admin cap reached (3)';
      END IF;
    END IF;
  ELSE
    IF target_id = auth.uid() AND new_role <> 'superuser' THEN
      RAISE EXCEPTION 'superuser cannot demote themselves';
    END IF;

    IF new_role = 'superuser' AND target_id <> auth.uid() THEN
      RAISE EXCEPTION 'cannot create a second superuser';
    END IF;

    IF new_role = 'admin' AND current_target_role IS DISTINCT FROM 'admin' THEN
      SELECT COUNT(*) INTO admin_count FROM public.profiles WHERE role = 'admin';
      IF admin_count >= 3 THEN
        RAISE EXCEPTION 'admin cap reached (3)';
      END IF;
    END IF;
  END IF;

  UPDATE public.profiles
     SET role = new_role, updated_at = NOW()
   WHERE id = target_id;

  INSERT INTO public.admin_audit_log (actor_id, action, target_id, "before", "after")
  VALUES (
    auth.uid(),
    'set_user_role',
    target_id,
    jsonb_build_object('role', current_target_role),
    jsonb_build_object('role', new_role)
  );
END $function$;

REVOKE ALL ON FUNCTION public.set_user_role(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_user_role(text, uuid) TO authenticated;

-- G. Browser roles lose table-wide access. service_role and postgres keep theirs.
REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated;

GRANT SELECT (
  id, numeric_user_id, display_name, avatar_url,
  twitter_url, instagram_url, facebook_url, youtube_url, tiktok_url, website_url,
  created_at, updated_at
) ON TABLE public.profiles TO anon, authenticated;

GRANT SELECT (role) ON TABLE public.profiles TO authenticated;

GRANT UPDATE (
  display_name, avatar_url,
  twitter_url, instagram_url, facebook_url, youtube_url, tiktok_url, website_url,
  updated_at
) ON TABLE public.profiles TO authenticated;

-- H. Two policy edits so the grant change does not break staff access.
--    The live audit policy reads profiles.email as the signed-in user.
--    artist_admin is staff on the creator, so the existing staff policies must name it.
DROP POLICY IF EXISTS "Users can view profiles (self or staff)" ON public.profiles;
CREATE POLICY "Users can view profiles (self or staff)"
  ON public.profiles
  FOR SELECT
  USING (
    auth.uid() = id
    OR public.get_my_profile_role() IN ('admin', 'superuser', 'artist_admin')
  );

DROP POLICY IF EXISTS "Users can update profiles (self or staff)" ON public.profiles;
CREATE POLICY "Users can update profiles (self or staff)"
  ON public.profiles
  FOR UPDATE
  USING (
    auth.uid() = id
    OR public.get_my_profile_role() IN ('admin', 'superuser', 'artist_admin')
  );

DROP POLICY IF EXISTS "Staff can read audit log" ON public.admin_audit_log;
CREATE POLICY "Staff can read audit log"
  ON public.admin_audit_log
  FOR SELECT
  USING (public.is_current_user_staff());

COMMIT;
