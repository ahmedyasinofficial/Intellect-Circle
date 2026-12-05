ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS featured_poster_url text;

NOTIFY pgrst, 'reload schema';
