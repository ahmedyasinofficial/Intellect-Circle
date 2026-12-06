ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS reading_circle_content jsonb NOT NULL DEFAULT '{}'::jsonb;

NOTIFY pgrst, 'reload schema';
