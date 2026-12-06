import { randomUUID } from 'node:crypto';
import { canAccess, getAuthenticatedUser, getServiceClient, logActivity } from '../lib/_auth-middleware.js';

const publicBucket = 'media';
const privateBucket = 'media-files';
const transferLimit = 50_000_000_000;
const rasterTypes = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
  gif: 'image/gif', webp: 'image/webp', avif: 'image/avif',
  bmp: 'image/bmp', ico: 'image/x-icon'
};

function assetType(name, type) {
  const extension = name.split('.').pop().toLowerCase();
  const rasterType = rasterTypes[extension];
  return rasterType && (!type || type === rasterType || type === 'application/octet-stream')
    ? { bucket: publicBucket, contentType: rasterType, extension }
    : { bucket: privateBucket, contentType: 'application/octet-stream' };
}

function assetLocation(asset) {
  if (asset.storage_path) return { bucket: asset.storage_bucket, path: asset.storage_path };
  const marker = '/storage/v1/object/public/media/';
  const path = asset.url?.split(marker)[1];
  return path ? { bucket: publicBucket, path: decodeURIComponent(path) } : {};
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const user = await getAuthenticatedUser(req).catch(() => null);
  const allowed = ['media', 'sessions', 'blog', 'team', 'certificates', 'content_website', 'reading-circle', 'system']
    .some(page => canAccess(user, page));
  if (!allowed) return res.status(user ? 403 : 401).json({ error: 'Media permission required.' });

  const supabase = getServiceClient();
  const { action, search, id: queryId } = req.query || {};
  const body = req.body || {};

  let operation = 'manage the media library';
  try {
    if (req.method === 'GET' && action === 'download') {
      const { data: asset, error } = await supabase.from('media_library').select('*').eq('id', queryId).maybeSingle();
      if (error) throw error;
      if (!asset) return res.status(404).json({ error: 'Asset not found.' });
      const { bucket, path } = assetLocation(asset);
      if (!path) return res.status(200).json({ url: asset.url });
      const result = await supabase.storage.from(bucket).createSignedUrl(path, 60, { download: asset.name });
      if (result.error) throw result.error;
      return res.status(200).json({ url: result.data.signedUrl });
    }

    if (req.method === 'GET') {
      let query = supabase.from('media_library').select('*').order('created_at', { ascending: false });
      if (typeof search === 'string' && search.trim()) query = query.ilike('name', `%${search.slice(0, 150)}%`);
      const { data, error } = await query;
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'POST' && ['create-upload', 'finish-upload'].includes(action)) {
      const { name, size, type, path } = body;
      if (typeof name !== 'string' || !name.trim() || name.length > 255 ||
          !Number.isSafeInteger(size) || size < 0 || size > transferLimit) {
        return res.status(400).json({ error: 'Enter a valid file name and size. Resumable transfers support up to 50 GB.' });
      }

      const { bucket, contentType, extension } = assetType(name, type);
      const storage = supabase.storage.from(bucket);
      if (action === 'create-upload') {
        operation = 'open the storage bucket';
        const { data: bucketInfo, error: bucketError } = await supabase.storage.getBucket(bucket);
        if (bucketError) throw bucketError;
        if (bucketInfo.file_size_limit && size > bucketInfo.file_size_limit) {
          return res.status(413).json({ error: 'This file exceeds the configured storage bucket limit.' });
        }
        const key = `${user.id}/${randomUUID()}${extension ? '.' + extension : ''}`;
        operation = 'authorize the upload';
        const { data, error } = await storage.createSignedUploadUrl(key);
        if (error) throw error;
        const signedUrl = new URL(data.signedUrl);
        const start = signedUrl.pathname.indexOf('/storage/v1/');
        if (start < 0) throw new Error('Unexpected storage URL');
        const endpoint = new URL(signedUrl.pathname.slice(0, start) + '/storage/v1/upload/resumable', signedUrl.origin);
        if (/^[^.]+\.supabase\.co$/.test(endpoint.hostname)) {
          endpoint.hostname = endpoint.hostname.replace('.supabase.co', '.storage.supabase.co');
        }
        return res.status(200).json({ bucket, path: key, token: data.token, contentType, endpoint: endpoint.href });
      }

      const filePattern = /^[a-f0-9-]{36}\/[a-f0-9-]{36}(?:\.[a-z0-9]+)?$/i;
      if (typeof path !== 'string' || !filePattern.test(path) || !path.startsWith(`${user.id}/`)) {
        return res.status(400).json({ error: 'Invalid upload path.' });
      }

      operation = 'verify the uploaded file';
      const { data: object, error: objectError } = await storage.info(path);
      if (objectError) throw objectError;
      if (Number(object.size) !== size || object.contentType !== contentType) {
        return res.status(400).json({ error: 'The uploaded file does not match the expected size or type.' });
      }
      const url = bucket === publicBucket ? storage.getPublicUrl(path).data.publicUrl : '';
      operation = 'save the file to the Media Library';
      const { data: asset, error } = await supabase.from('media_library').upsert({
        name, url, size, mime_type: bucket === publicBucket ? contentType : (typeof type === 'string' ? type.slice(0, 150) : '') || 'application/octet-stream',
        storage_bucket: bucket, storage_path: path
      }, { onConflict: 'storage_path', ignoreDuplicates: true }).select().maybeSingle();
      if (error) throw error;
      if (asset) {
        await logActivity(user.email, 'Add Media Asset', `Uploaded ${name}`);
        return res.status(200).json(asset);
      }
      const existing = await supabase.from('media_library').select('*').eq('storage_path', path).single();
      if (existing.error) throw existing.error;
      return res.status(200).json(existing.data);
    }

    if (req.method === 'DELETE') {
      if (!canAccess(user, 'media')) return res.status(403).json({ error: 'Media library permission required to delete assets.' });
      const { data: asset, error } = await supabase.from('media_library').select('*').eq('id', body.id).maybeSingle();
      if (error) throw error;
      if (!asset) return res.status(200).json({ success: true });
      const { bucket, path } = assetLocation(asset);
      if (path) {
        const result = await supabase.storage.from(bucket).remove([path]);
        if (result.error) throw result.error;
      }
      const remove = await supabase.from('media_library').delete().eq('id', asset.id);
      if (remove.error) throw remove.error;
      await logActivity(user.email, 'Delete Media Asset', `Removed ${asset.name}`);
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (error) {
    console.error(`Media request could not ${operation}:`, error.message);
    if (operation === 'open the storage bucket') {
      return res.status(503).json({ error: 'The upload storage bucket is unavailable. Check the project’s media buckets.' });
    }
    if (operation === 'save the file to the Media Library' && ['42703', 'PGRST204', '42P10'].includes(error.code)) {
      return res.status(503).json({ error: 'The file reached storage, but the Media Library database needs its upload migration.' });
    }
    return res.status(500).json({ error: `Could not ${operation}. Try again or check the storage configuration.` });
  }
}
