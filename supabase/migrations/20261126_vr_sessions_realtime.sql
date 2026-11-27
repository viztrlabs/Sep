-- VizTR VR Session Monitor — Realtime Table & RLS Migration
-- Tracks active VR sessions with authoritative status, timestamps, duration, and user_id.

CREATE TABLE IF NOT EXISTS public.vr_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'idle', 'disconnected', 'ended')) DEFAULT 'active',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  experience_id TEXT,
  device_label TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vr_sessions_status ON public.vr_sessions (status);
CREATE INDEX IF NOT EXISTS idx_vr_sessions_user_id ON public.vr_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_vr_sessions_started_at ON public.vr_sessions (started_at DESC);

ALTER TABLE public.vr_sessions ENABLE ROW LEVEL SECURITY;

-- Users can view and update their own VR sessions
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'vr_sessions' AND policyname = 'vr_sessions_select_own_or_admin'
  ) THEN
    CREATE POLICY vr_sessions_select_own_or_admin
      ON public.vr_sessions
      FOR SELECT
      TO authenticated
      USING (
        auth.uid()::text = user_id
        OR (auth.jwt() ->> 'role') IN ('super_admin', 'admin', 'service_role')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'vr_sessions' AND policyname = 'vr_sessions_insert_own'
  ) THEN
    CREATE POLICY vr_sessions_insert_own
      ON public.vr_sessions
      FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid()::text = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'vr_sessions' AND policyname = 'vr_sessions_update_own_or_admin'
  ) THEN
    CREATE POLICY vr_sessions_update_own_or_admin
      ON public.vr_sessions
      FOR UPDATE
      TO authenticated
      USING (
        auth.uid()::text = user_id
        OR (auth.jwt() ->> 'role') IN ('super_admin', 'admin', 'service_role')
      );
  END IF;
END $$;

-- Enable Supabase Realtime postgres_changes broadcasts for vr_sessions
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'vr_sessions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.vr_sessions;
  END IF;
END $$;
