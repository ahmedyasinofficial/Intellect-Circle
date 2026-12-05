import { createHash } from 'node:crypto';
import { canAccess, getAuthenticatedUser, getServiceClient } from '../lib/_auth-middleware.js';

export default async function handler(req, res) {
  const { action } = req.query || {};
  const activityLog = action === 'activity-log';
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).end();

  let user;
  if (activityLog || req.method === 'GET') {
    user = await getAuthenticatedUser(req).catch(() => null);
    const allowed = activityLog
      ? (req.method === 'GET' ? canAccess(user, 'logs') : Boolean(user))
      : canAccess(user, 'overview') || canAccess(user, 'stats');
    if (!allowed) return res.status(user ? 403 : 401).json({ error: 'Permission required.' });
  }

  const supabase = getServiceClient();
  if (!supabase) return res.status(503).json({ error: 'Analytics storage is unavailable.' });

  try {
    if (activityLog) {
      if (req.method === 'GET') {
        const { data, error } = await supabase.from('activity_logs')
          .select('*').order('created_at', { ascending: false }).limit(50);
        if (error) throw error;
        return res.status(200).json(data);
      }
      const { action: label, details = '' } = req.body || {};
      if (typeof label !== 'string' || !label.trim() || typeof details !== 'string') {
        return res.status(400).json({ error: 'An activity label is required.' });
      }
      const { error } = await supabase.from('activity_logs').insert({
        user_email: user.email, action: label.slice(0, 150), details: details.slice(0, 1000)
      });
      if (error) throw error;
      return res.status(200).json({ success: true });
    }

    if (req.method === 'POST') {
      const { path, visitorId } = req.body || {};
      if (typeof path !== 'string' || path.length > 400 ||
          !/^\/(?:$|(?:about|sessions|reading-circle|hierarchy|apply|contact|assistant|verify|blog)(?:\/[\w%.-]+)?$)/.test(path)) {
        return res.status(400).json({ error: 'Invalid public page path.' });
      }

      const agent = req.headers['user-agent'] || '';
      if (/bot\b|crawler|spider|preview/i.test(agent)) return res.status(204).end();
      const ip = req.headers['x-forwarded-for']?.split(',')[0] || req.socket?.remoteAddress || '';
      const browserId = typeof visitorId === 'string' && /^[a-f0-9-]{36}$/i.test(visitorId)
        ? `browser:${visitorId}` : `${ip}-${agent}`;
      const visitor = createHash('sha256').update(browserId).digest('hex');
      const { error } = await supabase.from('analytics_events').insert({ visitor_id: visitor, page_path: path });
      if (error) throw error;
      return res.status(204).end();
    }

    const { data, error } = await supabase.rpc('get_website_analytics');
    if (error) throw error;
    return res.status(200).json(data);
  } catch (error) {
    console.error('Analytics request failed:', error.message);
    return res.status(503).json({ error: 'Analytics is temporarily unavailable.' });
  }
}
