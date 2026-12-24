-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- FractionalStay – Partner Portal & Schema Hardening Migration (004)
-- Run in: Supabase Dashboard → SQL Editor → New Query
--
-- What this file does:
--   1. Adds dedicated banking columns to public.organizations
--   2. Prevents duplicate empty organizations per owner (UNIQUE constraint)
--   3. Adds missing public SELECT policies for profiles & organizations
--      (allows public listings to show host identity & guest review names)
--   4. Adds missing UPDATE policy for hotel owners on public.reviews
--      (allows hotel owners to reply to reviews)
--   5. Fixes user metadata and roles for hotel owners
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

-- ─────────────────────────────────────────────────────────────────────
-- 1. Organizations Schema Improvements: Dedicated Bank & Payout Fields
-- ─────────────────────────────────────────────────────────────────────

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS bank_account_number TEXT,
  ADD COLUMN IF NOT EXISTS ifsc_code          TEXT,
  ADD COLUMN IF NOT EXISTS bank_name          TEXT;

-- ─────────────────────────────────────────────────────────────────────
-- 2. Prevent Multiple Duplicate Organizations Per Owner
--    (Eliminates PGRST116 multiple rows error on login)
-- ─────────────────────────────────────────────────────────────────────

-- Delete duplicate empty organizations keeping the most complete or latest one
DELETE FROM public.organizations o1
WHERE EXISTS (
  SELECT 1 FROM public.organizations o2
  WHERE o2.owner_id = o1.owner_id
    AND o2.id <> o1.id
    AND (
      (o2.gstin IS NOT NULL AND o1.gstin IS NULL) OR
      (o2.created_at > o1.created_at AND o1.gstin IS NULL)
    )
);

-- Enforce at most 1 active organization per owner
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_organizations_owner'
  ) THEN
    ALTER TABLE public.organizations
      ADD CONSTRAINT uq_organizations_owner UNIQUE (owner_id);
  END IF;
END $$;

-- ─────────────────────────────────────────────────────────────────────
-- 3. Public Read RLS Policy on Profiles
--    (Needed so public hotel & host listing pages can show host name/avatar
--     and reviews can display verified guest names)
-- ─────────────────────────────────────────────────────────────────────

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'profiles' AND policyname = 'profiles_public_read'
  ) THEN
    CREATE POLICY "profiles_public_read" ON public.profiles
      FOR SELECT USING (true);
  END IF;
END $$;

-- ─────────────────────────────────────────────────────────────────────
-- 4. Public Read RLS Policy on Organizations
--    (Needed so public hotel listings can display hospitality group name)
-- ─────────────────────────────────────────────────────────────────────

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'organizations' AND policyname = 'orgs_public_read'
  ) THEN
    CREATE POLICY "orgs_public_read" ON public.organizations
      FOR SELECT USING (true);
  END IF;
END $$;

-- ─────────────────────────────────────────────────────────────────────
-- 5. Hotel Owner Review Reply Policy (UPDATE on reviews)
--    (Enables hotel partners to post official host replies to guest reviews)
-- ─────────────────────────────────────────────────────────────────────

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'reviews' AND policyname = 'reviews_hotel_owner_reply'
  ) THEN
    CREATE POLICY "reviews_hotel_owner_reply" ON public.reviews
      FOR UPDATE USING (
        hotel_id IN (
          SELECT h.id FROM public.hotels h
          JOIN public.organizations o ON h.org_id = o.id
          WHERE o.owner_id = auth.uid()
        )
      )
      WITH CHECK (
        hotel_id IN (
          SELECT h.id FROM public.hotels h
          JOIN public.organizations o ON h.org_id = o.id
          WHERE o.owner_id = auth.uid()
        )
      );
  END IF;
END $$;

-- ─────────────────────────────────────────────────────────────────────
-- 6. Hotel Owner Room Management Policy (UPDATE on rooms)
--    (Enables hotel partners to toggle room status: cleaning / available / blocked)
-- ─────────────────────────────────────────────────────────────────────

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'rooms' AND policyname = 'rooms_owner_update'
  ) THEN
    CREATE POLICY "rooms_owner_update" ON public.rooms
      FOR UPDATE USING (
        hotel_id IN (
          SELECT h.id FROM public.hotels h
          JOIN public.organizations o ON h.org_id = o.id
          WHERE o.owner_id = auth.uid()
        )
      );
  END IF;
END $$;

-- ─────────────────────────────────────────────────────────────────────
-- 7. Sync Hotel Owner User Claims & Verification
-- ─────────────────────────────────────────────────────────────────────

-- Ensure dexstorm1 profile is verified with correct role
UPDATE public.profiles
SET
  role = 'HOTEL_OWNER',
  full_name = 'Dexter Storm',
  phone = COALESCE(phone, '+91 98765 43210'),
  id_verified = TRUE,
  updated_at = NOW()
WHERE id IN (
  SELECT id FROM auth.users WHERE email = 'dexstorm1@gmail.com'
);

-- Ensure JWT app_metadata has fs_role = 'HOTEL_OWNER'
UPDATE auth.users
SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"fs_role": "HOTEL_OWNER"}'::jsonb
WHERE email = 'dexstorm1@gmail.com';
