-- Sync public.profiles schema with backend auth/workspace requirements,
-- add safe handle_new_user() trigger, backfill auth users, and harden RLS policies.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS company TEXT,
  ADD COLUMN IF NOT EXISTS job_title TEXT,
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'UTC',
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS notification_prefs JSONB NOT NULL DEFAULT '{"approvals":true,"deliverables":true,"meetings":true,"weeklyDigest":false}'::jsonb,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass AND conname = 'profiles_status_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_status_check
      CHECK (status IN ('active', 'invited', 'suspended', 'archived'));
  END IF;
END $$;

ALTER TABLE public.profiles
  ALTER COLUMN role SET DEFAULT 'client';

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  app_role TEXT;
  resolved_role TEXT;
BEGIN
  app_role := lower(COALESCE(NEW.raw_app_meta_data ->> 'role', ''));
  resolved_role := CASE
    WHEN app_role IN ('super_admin', 'admin', 'user', 'client') THEN app_role
    ELSE 'client'
  END;

  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    avatar_url,
    company,
    role,
    status
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(
      NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(btrim(NEW.raw_user_meta_data ->> 'name'), ''),
      split_part(COALESCE(NEW.email, ''), '@', 1)
    ),
    NULLIF(btrim(NEW.raw_user_meta_data ->> 'avatar_url'), ''),
    NULLIF(btrim(NEW.raw_user_meta_data ->> 'company'), ''),
    resolved_role,
    'active'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM anon;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'auth' AND c.relname = 'users' AND t.tgname = 'on_auth_user_created'
  ) THEN
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW
      EXECUTE FUNCTION public.handle_new_user();
  END IF;
END $$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.profiles FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;

ALTER POLICY "profiles read own"
  ON public.profiles
  TO authenticated
  USING ((SELECT auth.uid()) = id);

ALTER POLICY "profiles read all authenticated"
  ON public.profiles
  TO authenticated
  USING (
    (SELECT auth.uid()) = id
    OR lower(COALESCE(((SELECT auth.jwt()) -> 'app_metadata' ->> 'role'), '')) IN ('super_admin', 'admin')
  );

ALTER POLICY "profiles insert own"
  ON public.profiles
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND role IN ('client', 'user')
    AND status = 'active'
  );

ALTER POLICY "profiles update own"
  ON public.profiles
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

CREATE OR REPLACE FUNCTION public.guard_profile_privilege_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.status IS DISTINCT FROM OLD.status)
     AND current_user IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Forbidden: role and status cannot be modified by non-admin users'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'profiles' AND t.tgname = 'trg_profiles_prevent_role_escalation'
  ) THEN
    CREATE TRIGGER trg_profiles_prevent_role_escalation
      BEFORE UPDATE ON public.profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_profile_privilege_columns();
  END IF;
END $$;
