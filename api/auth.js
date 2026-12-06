import { randomUUID } from 'node:crypto';
import { getAuthenticatedUser, getServiceClient } from '../lib/_auth-middleware.js';

const allowedPages = new Set([
  'overview', 'sessions', 'blog', 'team', 'subs', 'media', 'seo', 'logs',
  'certificates', 'content_website', 'reading-circle', 'contact', 'stats', 'system'
]);
const fields = 'id,email,name,allowed_pages,auth_user_id';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: 'Admin sign-in is required.' });
    if (req.query?.action === 'session' && req.method === 'GET') {
      return res.status(200).json({ user });
    }
    if (!user.isMaster) return res.status(403).json({ error: 'Administrator access required.' });

    const supabase = getServiceClient();
    if (req.method === 'GET') {
      const { data, error } = await supabase.from('restricted_users').select(fields).order('created_at');
      if (error) throw error;
      const users = data.map(row => ({
        id: row.id, email: row.email, name: row.name,
        allowedPages: row.allowed_pages, linked: Boolean(row.auth_user_id)
      }));
      return res.status(200).json({ users });
    }

    if (req.method === 'DELETE') {
      const id = req.body?.id;
      if (typeof id !== 'string' || !id) return res.status(400).json({ error: 'Missing user ID.' });
      const { data: removed, error } = await supabase.from('restricted_users').delete()
        .eq('id', id).select('auth_user_id').maybeSingle();
      if (error) throw error;
      if (removed?.auth_user_id) {
        const authId = removed.auth_user_id;
        const [account, admin] = await Promise.all([
          supabase.auth.admin.getUserById(authId),
          supabase.from('admin_users').select('id').eq('id', authId).maybeSingle()
        ]);
        if (!admin.error && !admin.data && account.data?.user?.app_metadata?.restricted_account === true) {
          const result = await supabase.auth.admin.deleteUser(authId);
          if (result.error) console.error('Could not clean up a revoked account:', result.error.message);
        }
      }
      return res.status(200).json({ success: true });
    }

    if (req.method === 'POST') {
      const { id, email, password, name, allowedPages: pages } = req.body?.user || {};
      const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
          !Array.isArray(pages) || !pages.every(page => allowedPages.has(page))) {
        return res.status(400).json({ error: 'Enter a valid email and choose valid sections.' });
      }

      const existingQuery = supabase.from('restricted_users').select(fields);
      const { data: existing, error: lookupError } = await (id
        ? existingQuery.eq('id', id) : existingQuery.eq('email', normalizedEmail)).maybeSingle();
      if (lookupError) throw lookupError;
      if (id && !existing) return res.status(404).json({ error: 'Restricted account not found.' });
      if (!id && existing) return res.status(409).json({ error: 'A restricted account already uses this email.' });

      let authId = existing?.auth_user_id;
      const creating = !authId;
      if ((creating || password) && (typeof password !== 'string' || password.length < 12)) {
        return res.status(400).json({ error: 'Use a password of at least 12 characters.' });
      }
      if (creating) {
        const { data, error } = await supabase.auth.admin.createUser({
          email: normalizedEmail, password, email_confirm: true, app_metadata: { restricted_account: true }
        });
        if (error) return res.status(400).json({ error: error.message });
        authId = data.user.id;
      } else if (existing.email !== normalizedEmail || password) {
        const { error } = await supabase.auth.admin.updateUserById(authId, {
          ...(existing.email !== normalizedEmail && { email: normalizedEmail, email_confirm: true }),
          ...(password && { password })
        });
        if (error) return res.status(400).json({ error: error.message });
      }

      const row = {
        id: existing?.id || randomUUID(), email: normalizedEmail, auth_user_id: authId,
        name: typeof name === 'string' ? name.trim().slice(0, 150) : '',
        allowed_pages: [...new Set(pages)]
      };
      const result = existing
        ? await supabase.from('restricted_users').update(row).eq('id', existing.id)
        : await supabase.from('restricted_users').insert(row);
      if (result.error) {
        if (creating) await supabase.auth.admin.deleteUser(authId);
        throw result.error;
      }
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (error) {
    console.error('Admin account request failed:', error.message);
    return res.status(500).json({ error: 'Unable to complete the account request.' });
  }
}
