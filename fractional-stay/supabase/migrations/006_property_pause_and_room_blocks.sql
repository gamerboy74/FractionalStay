-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- FractionalStay – Property Pause & Room Block Migration (006)
-- Adds Airbnb-style snooze/pause capabilities to public.hotels
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

ALTER TABLE public.hotels
  ADD COLUMN IF NOT EXISTS is_paused_today BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS pause_reason TEXT,
  ADD COLUMN IF NOT EXISTS paused_until TIMESTAMPTZ;

-- Add check constraint for pause reasons
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_hotels_pause_reason'
  ) THEN
    ALTER TABLE public.hotels
      ADD CONSTRAINT chk_hotels_pause_reason
      CHECK (pause_reason IS NULL OR pause_reason IN (
        'PERSONAL_USE',
        'MAINTENANCE',
        'WALKIN_CASH_GUEST',
        'STAFF_SHORTAGE',
        'OTHER'
      ));
  END IF;
END $$;
