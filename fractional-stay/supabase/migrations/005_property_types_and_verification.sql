-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- FractionalStay – Property Verification & Multi-Unit Inventory (005)
-- Run in: Supabase Dashboard → SQL Editor → New Query
--
-- What this file does:
--   1. Adds 'apartment' to hotel_category enum if not present
--   2. Adds verification_status, admin_notes, verification_documents,
--      and rules_and_restrictions to public.hotels
--   3. Adds unit_type ('ROOM' | 'BED' | 'ENTIRE_FLAT'), gender_policy,
--      and bathrooms_count to public.room_types
--   4. Backfills existing hotels to 'APPROVED' if approved_at is set
--   5. Updates RLS policies to safeguard listings until Super Admin approves
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

-- 1. Extend hotel_category enum if 'apartment' is missing
DO $$
BEGIN
  ALTER TYPE hotel_category ADD VALUE IF NOT EXISTS 'apartment';
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 2. Hotels verification and policy fields
ALTER TABLE public.hotels
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'PENDING_VERIFICATION',
  ADD COLUMN IF NOT EXISTS admin_notes TEXT,
  ADD COLUMN IF NOT EXISTS verification_documents TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS rules_and_restrictions TEXT,
  ADD COLUMN IF NOT EXISTS gender_policy TEXT DEFAULT 'MIXED';

-- Add check constraint safely
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_hotels_verification_status'
  ) THEN
    ALTER TABLE public.hotels
      ADD CONSTRAINT chk_hotels_verification_status
      CHECK (verification_status IN ('DRAFT', 'PENDING_VERIFICATION', 'APPROVED', 'CHANGES_REQUESTED', 'REJECTED', 'SUSPENDED'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_hotels_gender_policy'
  ) THEN
    ALTER TABLE public.hotels
      ADD CONSTRAINT chk_hotels_gender_policy
      CHECK (gender_policy IN ('MIXED', 'MALE_ONLY', 'FEMALE_ONLY'));
  END IF;
END $$;

-- 3. Room Types inventory unit enhancement (Rooms, Dorm Beds, Entire Flats)
ALTER TABLE public.room_types
  ADD COLUMN IF NOT EXISTS unit_type TEXT NOT NULL DEFAULT 'ROOM',
  ADD COLUMN IF NOT EXISTS gender_policy TEXT DEFAULT 'MIXED',
  ADD COLUMN IF NOT EXISTS bathrooms_count SMALLINT DEFAULT 1,
  ADD COLUMN IF NOT EXISTS total_units SMALLINT DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_room_types_unit_type'
  ) THEN
    ALTER TABLE public.room_types
      ADD CONSTRAINT chk_room_types_unit_type
      CHECK (unit_type IN ('ROOM', 'BED', 'ENTIRE_FLAT'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_room_types_gender_policy'
  ) THEN
    ALTER TABLE public.room_types
      ADD CONSTRAINT chk_room_types_gender_policy
      CHECK (gender_policy IN ('MIXED', 'MALE_ONLY', 'FEMALE_ONLY'));
  END IF;
END $$;

-- 4. Backfill existing active hotels
UPDATE public.hotels
SET verification_status = CASE
  WHEN approved_at IS NOT NULL AND is_active = TRUE THEN 'APPROVED'
  ELSE 'PENDING_VERIFICATION'
END
WHERE verification_status IS NULL OR verification_status = 'PENDING_VERIFICATION';

-- 5. Super Admin and Hotel Owner RLS Policies
-- Allow Super Admin full read/write on hotels
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'hotels' AND policyname = 'super_admin_manage_hotels'
  ) THEN
    CREATE POLICY "super_admin_manage_hotels" ON public.hotels
      FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM public.profiles
          WHERE profiles.id = auth.uid() AND profiles.role = 'SUPER_ADMIN'
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.profiles
          WHERE profiles.id = auth.uid() AND profiles.role = 'SUPER_ADMIN'
        )
      );
  END IF;
END $$;
