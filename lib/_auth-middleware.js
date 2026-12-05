import { createClient } from '@supabase/supabase-js';

export function getServiceClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  }) : null;
}

export async function getAuthenticatedUser(req) {
  const token = /^Bearer (\S+)$/i.exec(req.headers.authorization || '')?.[1];
  const supabase = token && getServiceClient();
  if (!supabase) return null;

  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return null;

  const { data: admin, error: adminError } = await supabase
    .from('admin_users').select('role').eq('id', user.id).maybeSingle();
  if (adminError) throw adminError;
  if (['admin', 'super_admin'].includes(admin?.role)) {
    return { id: user.id, email: user.email, isMaster: true, allowedPages: ['*'] };
  }

  const { data: restricted, error: restrictedError } = await supabase
    .from('restricted_users').select('name, allowed_pages').eq('auth_user_id', user.id).maybeSingle();
  if (restrictedError) throw restrictedError;
  if (!restricted?.allowed_pages?.length) return null;

  return {
    id: user.id, email: user.email, name: restricted.name,
    isMaster: false, allowedPages: restricted.allowed_pages || []
  };
}

export function canAccess(user, page) {
  return Boolean(user && (user.isMaster || user.allowedPages.includes(page)));
}

export async function logActivity(userEmail, action, details) {
  const supabase = getServiceClient();
  if (!supabase) return;
  try {
    const { error } = await supabase.from('activity_logs').insert({
      user_email: userEmail || 'system',
      action,
      details
    });
    if (error) console.warn('Activity logging failed:', error.message);
  } catch (err) {
    console.warn('Activity logging failed:', err.message);
  }
}
