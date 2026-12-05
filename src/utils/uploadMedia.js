import { Upload } from 'tus-js-client';
import { supabase } from '../supabase';

async function mediaRequest(action, token, body) {
  const response = await fetch(`/api/media?action=${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Upload could not be completed.');
  return result;
}

export async function uploadMedia(file, token) {
  const details = { name: file.name, size: file.size, type: file.type };
  const upload = await mediaRequest('create-upload', token, details);
  const { bucket, contentType, endpoint, path } = upload;

  if (file.size <= 6 * 1024 * 1024) {
    const { error } = await supabase.storage.from(bucket).uploadToSignedUrl(path, upload.token, file.slice(0, file.size, contentType), { contentType });
    if (error) throw error;
  } else {
    await new Promise((resolve, reject) => {
      const transfer = new Upload(file, {
        endpoint,
        headers: { 'x-signature': upload.token },
        chunkSize: 6 * 1024 * 1024,
        retryDelays: [0, 1000, 3000, 5000],
        uploadDataDuringCreation: true,
        storeFingerprintForResuming: false,
        metadata: { bucketName: bucket, objectName: path, contentType, cacheControl: '3600' },
        onError: reject,
        onSuccess: resolve
      });
      transfer.start();
    });
  }
  return mediaRequest('finish-upload', token, { ...details, path });
}
