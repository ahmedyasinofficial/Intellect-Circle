alter table public.sessions
  add column if not exists reminder_10m_enabled boolean default true,
  add column if not exists reminder_10m_minutes integer default 10,
  add column if not exists reminder_10m_status text default 'pending',
  add column if not exists reminder_10m_sent_at timestamptz,
  add column if not exists reminder_10m_audience text default 'all';

notify pgrst, 'reload schema';
