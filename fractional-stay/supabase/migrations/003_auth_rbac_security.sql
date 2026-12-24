-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- FractionalStay – Auth RBAC & Security Hardening Migration
-- Run in: Supabase Dashboard → SQL Editor → New Query
--
-- What this file does:
--   1. Creates staff_invitations table (invite-only staff provisioning)
--   2. Replaces handle_new_user() to sanitize roles at registration time
--      and stamp fs_role into raw_app_meta_data (JWT claim)
--   3. Creates public.fs_* helper functions for use in RLS policies
--
-- What this file intentionally DOES NOT do:
--   • DROP / CREATE TRIGGER ON auth.users   ← permission denied (42501)
--     The trigger was already created in 001_full_schema.sql.
--     CREATE OR REPLACE FUNCTION updates the body the trigger calls.
--   • CREATE FUNCTION inside the auth schema ← permission denied (42501)
--     All helpers live in public.* and call auth.jwt() internally.
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━


-- ─────────────────────────────────────────────────────────────────────
-- 1. Staff Invitations  (private, cryptographic, 48 h TTL)
-- ─────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.staff_invitations (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id    UUID        NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  email       TEXT        NOT NULL,
  role        public.user_role NOT NULL DEFAULT 'HOTEL_STAFF',
  token       TEXT        NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '48 hours'),
  accepted_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.staff_invitations ENABLE ROW LEVEL SECURITY;

-- Hotel owner may manage invitations for their own properties
CREATE POLICY "staff_invitations_owner_all" ON public.staff_invitations
  FOR ALL USING (
    hotel_id IN (
      SELECT h.id FROM public.hotels h
      JOIN  public.organizations o ON h.org_id = o.id
      WHERE o.owner_id = auth.uid()
    )
  );

-- Super Admin may see all invitations
CREATE POLICY "staff_invitations_admin_all" ON public.staff_invitations
  FOR ALL USING (
    (auth.jwt()->'app_metadata'->>'fs_role') = 'SUPER_ADMIN'
  );


-- ─────────────────────────────────────────────────────────────────────
-- 2. handle_new_user() — hardened role assignment on every signup
--
-- SECURITY NOTES:
--   • SECURITY DEFINER runs with the function-owner's privileges so it
--     can legally UPDATE auth.users.raw_app_meta_data.
--   • The UPDATE is NOT recursive: it is an UPDATE, not an INSERT, so
--     the AFTER INSERT trigger does not fire again.
--   • Only 'hotel_owner' intent is honoured from public forms.
--     'SUPER_ADMIN' and 'HOTEL_STAFF' can NEVER be self-assigned.
-- ─────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role   public.user_role := 'CUSTOMER';
  v_intent TEXT := NEW.raw_user_meta_data->>'intent';
BEGIN
  -- ── Role sanitisation gate ──────────────────────────────────────
  -- Only 'hotel_owner' is accepted from public signup forms.
  -- Any attempt to pass 'SUPER_ADMIN' or 'HOTEL_STAFF' is silently
  -- ignored and downgraded to 'CUSTOMER'.
  IF v_intent = 'hotel_owner' THEN
    v_role := 'HOTEL_OWNER';
  END IF;
  -- All other values → default 'CUSTOMER' (already set above)

  -- ── 1. Write public profile (same schema – always allowed) ───────
  INSERT INTO public.profiles (id, role, full_name, phone)
  VALUES (
    NEW.id,
    v_role,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Guest'),
    NEW.raw_user_meta_data->>'phone'
  )
  ON CONFLICT (id) DO UPDATE
    SET role       = EXCLUDED.role,
        full_name  = COALESCE(EXCLUDED.full_name,  public.profiles.full_name),
        phone      = COALESCE(EXCLUDED.phone,      public.profiles.phone),
        updated_at = NOW();

  -- ── 2. Stamp fs_role into raw_app_meta_data → JWT claim ─────────
  -- SECURITY DEFINER gives us the privilege to write to auth.users.
  -- This is the critical step: without it middleware reads an empty
  -- fs_role and every route guard fails.
  UPDATE auth.users
  SET    raw_app_meta_data =
           COALESCE(raw_app_meta_data, '{}'::jsonb)
           || jsonb_build_object('fs_role', v_role::text)
  WHERE  id = NEW.id;

  RETURN NEW;
END;
$$;

-- NOTE: The trigger on_auth_user_created (AFTER INSERT ON auth.users)
--       was registered in 001_full_schema.sql.
--       Supabase blocks DROP/CREATE TRIGGER on auth.* — not needed here.
--       CREATE OR REPLACE FUNCTION above automatically updates the
--       function body the existing trigger calls.


-- ─────────────────────────────────────────────────────────────────────
-- 3. RLS helper functions  (public schema — auth schema is off-limits)
--    Callable inside RLS policies as: public.fs_is_admin() etc.
-- ─────────────────────────────────────────────────────────────────────

-- Returns the caller's fs_role JWT claim (defaults to 'CUSTOMER')
CREATE OR REPLACE FUNCTION public.fs_current_role()
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(auth.jwt()->'app_metadata'->>'fs_role', 'CUSTOMER');
$$;

-- TRUE when caller is Super Admin
CREATE OR REPLACE FUNCTION public.fs_is_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT (auth.jwt()->'app_metadata'->>'fs_role') = 'SUPER_ADMIN';
$$;

-- TRUE when caller is Hotel Owner, Staff, or Super Admin
CREATE OR REPLACE FUNCTION public.fs_is_hotel_partner()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT (auth.jwt()->'app_metadata'->>'fs_role')
         IN ('HOTEL_OWNER', 'HOTEL_STAFF', 'SUPER_ADMIN');
$$;
