BEGIN;

-- The API resolves Supabase Auth user IDs and serves protected data.
ALTER TABLE public.restricted_users ADD COLUMN IF NOT EXISTS auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.restricted_users DROP COLUMN IF EXISTS password;
ALTER TABLE public.restricted_users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.restricted_users FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.restricted_users TO service_role;

DROP POLICY IF EXISTS "Allow public select on admin_users" ON public.admin_users;
REVOKE ALL ON public.admin_users FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_users TO service_role;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
  );
$$;

DROP POLICY IF EXISTS "Allow public insert on submissions" ON public.submissions;
REVOKE ALL ON public.submissions FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.submissions TO service_role;

CREATE TABLE IF NOT EXISTS public.certificates (
  id text PRIMARY KEY,
  recipient_name text,
  recipient_email text,
  program_name text NOT NULL,
  completion_date date NOT NULL,
  certificate_type text,
  status text NOT NULL DEFAULT 'valid' CHECK (status IN ('valid', 'revoked')),
  is_paid boolean DEFAULT false,
  price numeric(10,2) DEFAULT 0,
  payment_status text DEFAULT 'free',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS certificate_type text;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow anonymous read access to certificates" ON public.certificates;
DROP POLICY IF EXISTS "Allow authenticated admins full access to certificates" ON public.certificates;
REVOKE ALL ON public.certificates FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.certificates TO service_role;

-- Public CMS reads go through the API, which omits private links and configuration.
DROP POLICY IF EXISTS "Allow public select on team_members" ON public.team_members;
DROP POLICY IF EXISTS "Allow public select on visible team_members" ON public.team_members;
CREATE POLICY "Allow public select on visible team_members" ON public.team_members FOR SELECT
  USING (is_visible IS DISTINCT FROM false);
DROP POLICY IF EXISTS "Allow public select on sessions" ON public.sessions;
DROP POLICY IF EXISTS "Allow public select on site_settings" ON public.site_settings;
DROP POLICY IF EXISTS "Allow public select on media_library" ON public.media_library;
REVOKE ALL ON public.sessions, public.site_settings, public.media_library FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sessions, public.site_settings, public.media_library TO service_role;

CREATE TABLE IF NOT EXISTS public.analytics_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id text NOT NULL,
  page_path text NOT NULL,
  referrer text,
  user_agent text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow anonymous insert access to analytics_events" ON public.analytics_events;
DROP POLICY IF EXISTS "Allow authenticated admins select access to analytics_events" ON public.analytics_events;
REVOKE ALL ON public.analytics_events FROM anon, authenticated;
GRANT SELECT, INSERT ON public.analytics_events TO service_role;
CREATE INDEX IF NOT EXISTS analytics_events_created_at_idx ON public.analytics_events (created_at);

CREATE OR REPLACE FUNCTION public.get_website_analytics()
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  WITH days AS (
    SELECT ((now() AT TIME ZONE 'Asia/Karachi')::date - offset_days) AS day
    FROM generate_series(0, 6) AS days_back(offset_days)
  ),
  daily AS (
    SELECT days.day, count(events.id) AS views
    FROM days
    LEFT JOIN public.analytics_events AS events
      ON events.created_at >= days.day::timestamp AT TIME ZONE 'Asia/Karachi'
      AND events.created_at < (days.day + 1)::timestamp AT TIME ZONE 'Asia/Karachi'
      AND events.page_path !~ '^/admin(/|$)'
    GROUP BY days.day
  )
  SELECT jsonb_build_object(
    'pageViews', count(*),
    'uniqueVisitors', count(DISTINCT visitor_id),
    'chartData', (SELECT jsonb_agg(jsonb_build_object('date', to_char(day, 'Dy'), 'views', views) ORDER BY day) FROM daily)
  )
  FROM public.analytics_events WHERE page_path !~ '^/admin(/|$)';
$$;

REVOKE ALL ON FUNCTION public.get_website_analytics() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_website_analytics() TO service_role;

ALTER TABLE public.media_library ALTER COLUMN size TYPE bigint;
ALTER TABLE public.media_library DROP CONSTRAINT IF EXISTS media_library_url_key;
ALTER TABLE public.media_library ADD COLUMN IF NOT EXISTS storage_bucket text;
ALTER TABLE public.media_library ADD COLUMN IF NOT EXISTS storage_path text UNIQUE;

INSERT INTO storage.buckets (id, name, public, allowed_mime_types)
VALUES ('media-files', 'media-files', false, NULL)
ON CONFLICT (id) DO UPDATE SET public = false, allowed_mime_types = NULL;
UPDATE storage.buckets
SET allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif', 'image/bmp', 'image/x-icon']
WHERE id = 'media';

NOTIFY pgrst, 'reload schema';
COMMIT;
