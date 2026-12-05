import { createClient } from '@supabase/supabase-js';
import { canAccess, getAuthenticatedUser, logActivity } from '../lib/_auth-middleware.js';
import PDFDocument from 'pdfkit';
import nodemailer from 'nodemailer';

import { randomBytes } from 'node:crypto';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve } from 'node:path';
import QRCode from 'qrcode';
import { siteOrigin } from '../lib/site-seo.js';

const maxCertificateImageBytes = 12 * 1024 * 1024;
const certificateIdPattern = /^[a-z0-9_-]{1,80}$/i;
const certificateImagePattern = /\.(?:png|jpe?g)$/i;

function verificationUrl(id) {
  return `${siteOrigin}/verify/${encodeURIComponent(id)}`;
}

async function fetchImageBuffer(url) {
  try {
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(5000) });
    if (!response.ok || !/^image\/(jpeg|png)(?:;|$)/i.test(response.headers.get('content-type') || '') ||
        Number(response.headers.get('content-length')) > maxCertificateImageBytes || !response.body) return null;
    const chunks = [];
    let length = 0;
    const reader = response.body.getReader();
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > maxCertificateImageBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks, length);
  } catch (error) {
    console.warn('Could not load a certificate image:', error.message);
    return null;
  }
}

async function publicImage(pathname) {
  try {
    const root = await realpath(resolve('public'));
    const file = await realpath(resolve(root, `.${decodeURIComponent(pathname)}`));
    const localPath = relative(root, file);
    if (!localPath || localPath.startsWith('..') || isAbsolute(localPath) ||
        !certificateImagePattern.test(extname(file))) return null;
    const info = await stat(file);
    return info.isFile() && info.size <= maxCertificateImageBytes ? readFile(file) : null;
  } catch {
    return null;
  }
}

async function resolveSignature(value) {
  if (typeof value !== 'string' || !value) return null;
  try {
    const asset = new URL(value, siteOrigin);
    if (asset.protocol !== 'https:' || asset.username || asset.password || !certificateImagePattern.test(asset.pathname)) return null;
    if (asset.origin === siteOrigin && asset.pathname.startsWith('/uploads/')) {
      return await publicImage(asset.pathname) || fetchImageBuffer(asset);
    }
    const storageUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    if (storageUrl && asset.origin === new URL(storageUrl).origin &&
        asset.pathname.startsWith('/storage/v1/object/public/media/')) {
      return fetchImageBuffer(asset);
    }
    const trustedOrigins = (process.env.CERTIFICATE_ASSET_ORIGINS || '').split(',').map(origin => origin.trim());
    return trustedOrigins.includes(asset.origin) ? fetchImageBuffer(asset) : null;
  } catch {
    return null;
  }
}

// Merge site_settings / local admin data into a single settings object for PDF generation
// Safely coerce a value to a number; returns undefined when the value is absent
function toNum(v) {
  if (v === null || v === undefined || v === '') return undefined;
  const n = Number(v);
  return Number.isNaN(n) ? undefined : n;
}

function normalizeCertificateSettings(raw = {}) {
  const admin = raw.admin || {};
  return {
    ...raw,
    president_signature_url:
      raw.president_signature_url ||
      admin.presidentSignatureUrl ||
      admin.president_signature_url ||
      '',
    vice_president_signature_url:
      raw.vice_president_signature_url ||
      admin.vicePresidentSignatureUrl ||
      admin.vice_president_signature_url ||
      '',
    cert_name_x: toNum(raw.cert_name_x) ?? toNum(admin.cert_name_x),
    cert_name_y: toNum(raw.cert_name_y) ?? toNum(admin.cert_name_y),
    cert_name_size: toNum(raw.cert_name_size) ?? toNum(admin.cert_name_size),
    cert_program_x: toNum(raw.cert_program_x) ?? toNum(admin.cert_program_x),
    cert_program_y: toNum(raw.cert_program_y) ?? toNum(admin.cert_program_y),
    cert_program_size: toNum(raw.cert_program_size) ?? toNum(admin.cert_program_size),
    cert_date_x: toNum(raw.cert_date_x) ?? toNum(admin.cert_date_x),
    cert_date_y: toNum(raw.cert_date_y) ?? toNum(admin.cert_date_y),
    cert_date_size: toNum(raw.cert_date_size) ?? toNum(admin.cert_date_size),
    cert_pres_x: toNum(raw.cert_pres_x) ?? toNum(admin.cert_pres_x),
    cert_pres_y: toNum(raw.cert_pres_y) ?? toNum(admin.cert_pres_y),
    cert_pres_w: toNum(raw.cert_pres_w) ?? toNum(admin.cert_pres_w),
    cert_pres_h: toNum(raw.cert_pres_h) ?? toNum(admin.cert_pres_h),
    cert_vp_x: toNum(raw.cert_vp_x) ?? toNum(admin.cert_vp_x),
    cert_vp_y: toNum(raw.cert_vp_y) ?? toNum(admin.cert_vp_y),
    cert_vp_w: toNum(raw.cert_vp_w) ?? toNum(admin.cert_vp_w),
    cert_vp_h: toNum(raw.cert_vp_h) ?? toNum(admin.cert_vp_h),
    cert_qr_x: toNum(raw.cert_qr_x) ?? toNum(admin.cert_qr_x),
    cert_qr_y: toNum(raw.cert_qr_y) ?? toNum(admin.cert_qr_y),
    cert_qr_size: toNum(raw.cert_qr_size) ?? toNum(admin.cert_qr_size),
    cert_id_x: toNum(raw.cert_id_x) ?? toNum(admin.cert_id_x),
    cert_id_y: toNum(raw.cert_id_y) ?? toNum(admin.cert_id_y),
    cert_id_size: toNum(raw.cert_id_size) ?? toNum(admin.cert_id_size),
  };
}

async function loadCertificateSettings(isSupabaseActive, supabaseUrl, supabaseKey) {
  if (isSupabaseActive) {
    try {
      const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
      const { data } = await supabase.from('site_settings').select('*').eq('id', 1).single();
      if (data) return normalizeCertificateSettings(data);
    } catch (err) {
      console.warn('[Certificates] Failed to load site_settings from Supabase:', err.message);
    }
    return {};
  }

  try {
    const { readFileSync } = await import('fs');
    const { join, dirname } = await import('path');
    const { fileURLToPath } = await import('url');
    const defaultData = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data.json'), 'utf-8'));
    return normalizeCertificateSettings({
      ...(defaultData.siteSettings || {}),
      admin: defaultData.admin || {},
    });
  } catch (e) {
    return {};
  }
}

// Helper to send the certificate email
async function sendCertificateEmail({ recipient_name, recipient_email, program_name, verifyUrl, pdfBuffer, certificateId }) {
  if (!recipient_email || !recipient_email.trim()) {
    console.log(`[Email Service] No recipient email provided for certificate ${certificateId}. Skipping email delivery.`);
    return { success: true, method: 'skipped', message: 'No recipient email provided. Email delivery skipped.' };
  }

  const displayName = (recipient_name && recipient_name.trim()) ? recipient_name : 'Valued Member';
  const mailSubject = `Intellect Circle Completion Certificate: ${program_name}`;
  const mailText = `Dear ${displayName},

Congratulations on completing the program "${program_name}" conducted by Intellect Circle.

Please find your official Digital Certificate attached to this email.

You can verify the authenticity of this certificate at any time using the following link:
${verifyUrl}

Certificate ID: ${certificateId}

Best regards,
Intellect Circle Team
https://intellectcircle.dpdns.org`;

  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = parseInt(process.env.SMTP_PORT || '587');
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const smtpFrom = process.env.SMTP_FROM || 'noreply@intellectcircle.dpdns.org';

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass
        }
      });

      await transporter.sendMail({
        from: `"Intellect Circle" <${smtpFrom}>`,
        to: recipient_email,
        subject: mailSubject,
        text: mailText,
        attachments: [
          {
            filename: `Intellect_Circle_Certificate_${certificateId}.pdf`,
            content: pdfBuffer
          }
        ]
      });

      console.log(`[Email Service] Successfully sent email to ${recipient_email} for certificate ${certificateId}`);
      return { success: true, method: 'smtp' };
    } catch (error) {
      console.error('[Email Service] SMTP error sending certificate:', error.message);
      return { success: false, error: error.message };
    }
  } else {
    // Return mock log response
    const msg = `[Email Simulation] SMTP not configured. Logged email for ${recipient_email}. ID: ${certificateId}. Link: ${verifyUrl}`;
    console.log(msg);
    return { success: true, method: 'simulation', message: msg };
  }
}

// Generate the landscape PDF certificate using the official template image
// All coordinates are read from settings (pixel space 3509x2480) and scaled to A4 landscape (842x595 pt)
async function generateCertificatePdf(certificate, settings, verifyUrl) {

  // Template dimensions (pixel space)
  const TPL_W = 3509;
  const TPL_H = 2480;

  // A4 Landscape (point space)
  const pageW = 842;
  const pageH = 595;

  // Scale factors
  const sx = pageW / TPL_W;
  const sy = pageH / TPL_H;

  // Layout coordinates from settings (with defaults tuned to CERTIFICATE OF COMPLETION.jpg)
  // Uses ?? so that a saved value of 0 is honoured rather than replaced by the default
  const d = (val, fallback) => val ?? fallback;
  const L = {
    nameX:    d(settings.cert_name_x,    1755),
    nameY:    d(settings.cert_name_y,    900),
    nameSize: d(settings.cert_name_size, 38),
    progX:    d(settings.cert_program_x,    1755),
    progY:    d(settings.cert_program_y,    1250),
    progSize: d(settings.cert_program_size, 22),
    dateX:    d(settings.cert_date_x,    1755),
    dateY:    d(settings.cert_date_y,    1580),
    dateSize: d(settings.cert_date_size, 14),
    presX:   d(settings.cert_pres_x,  640),
    presY:   d(settings.cert_pres_y,  1980),
    presW:   d(settings.cert_pres_w,  280),
    presH:   d(settings.cert_pres_h,  80),
    vpX:     d(settings.cert_vp_x,    2870),
    vpY:     d(settings.cert_vp_y,    1980),
    vpW:     d(settings.cert_vp_w,    280),
    vpH:     d(settings.cert_vp_h,    80),
    qrX:     d(settings.cert_qr_x,    3120),
    qrY:     d(settings.cert_qr_y,    2150),
    qrSize:  d(settings.cert_qr_size, 180),
    idX:     d(settings.cert_id_x,    3120),
    idY:     d(settings.cert_id_y,    2280),
    idSize:  d(settings.cert_id_size, 10),
  };

  const isCollaboration = certificate.certificate_type?.toLowerCase().includes('collaboration');
  const templatePath = isCollaboration ? '/collaboration-certificate.jpg' : '/CERTIFICATE OF COMPLETION.jpg';
  const [finalTemplateBuffer, qrBuffer, presSigBuffer, vpSigBuffer] = await Promise.all([
    publicImage(templatePath),
    QRCode.toBuffer(verifyUrl, { width: 240, margin: 2 }),
    resolveSignature(settings.president_signature_url),
    resolveSignature(settings.vice_president_signature_url)
  ]);
  if (!finalTemplateBuffer) throw new Error('The official certificate template is unavailable.');

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        layout: 'landscape',
        margins: { top: 0, bottom: 0, left: 0, right: 0 }
      });

      const chunks = [];
      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', err => reject(err));

      // STEP 1: Full-page background
      if (finalTemplateBuffer) {
        doc.image(finalTemplateBuffer, 0, 0, { width: pageW, height: pageH });
      } else {
        doc.rect(0, 0, pageW, pageH).fill('#FFFFFF');
      }

      const goldColor = '#B8972F';
      const darkColor = '#2D3748';
      const grayColor = '#4A5568';

      // STEP 2: Recipient Name (centered on template if provided)
      if (certificate.recipient_name && certificate.recipient_name.trim()) {
        doc.fillColor(goldColor)
           .fontSize(L.nameSize)
           .font('Helvetica-Bold')
           .text(certificate.recipient_name, 0, L.nameY * sy, {
             width: pageW,
             align: 'center'
           });
      }

      // STEP 3: Program Name (centered on template)
      doc.fillColor(darkColor)
         .fontSize(L.progSize)
         .font('Helvetica-Bold')
         .text(certificate.program_name, 0, L.progY * sy, {
           width: pageW,
           align: 'center'
         });

      // STEP 4: Completion Date (centered at date position)
      const completionDateFormatted = new Date(certificate.completion_date).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      });
      doc.fillColor(grayColor)
         .fontSize(L.dateSize)
         .font('Helvetica')
         .text(completionDateFormatted, L.dateX * sx, L.dateY * sy);

      // STEP 5: Signature image overlays (no text — template has names/titles)
      const presPtX = L.presX * sx;
      const presPtY = L.presY * sy;
      const presPtW = L.presW * sx;
      const presPtH = L.presH * sy;
      if (presSigBuffer) {
        doc.image(presSigBuffer, presPtX - presPtW / 2, presPtY - presPtH / 2, {
          width: presPtW, height: presPtH, fit: [presPtW, presPtH]
        });
      }

      const vpPtX = L.vpX * sx;
      const vpPtY = L.vpY * sy;
      const vpPtW = L.vpW * sx;
      const vpPtH = L.vpH * sy;
      if (vpSigBuffer) {
        doc.image(vpSigBuffer, vpPtX - vpPtW / 2, vpPtY - vpPtH / 2, {
          width: vpPtW, height: vpPtH, fit: [vpPtW, vpPtH]
        });
      }

      // STEP 6: QR Code
      const qrPtX = L.qrX * sx;
      const qrPtY = L.qrY * sy;
      const qrPtSize = L.qrSize * sx;
      if (qrBuffer) {
        doc.image(qrBuffer, qrPtX - qrPtSize / 2, qrPtY - qrPtSize / 2, {
          width: qrPtSize, height: qrPtSize
        });
      } else {
        // Draw simulated QR code vector fallback for offline/development environments
        const qx = qrPtX - qrPtSize / 2;
        const qy = qrPtY - qrPtSize / 2;
        
        doc.save();
        
        // Background and border
        doc.rect(qx, qy, qrPtSize, qrPtSize)
           .fillAndStroke('#FFFFFF', '#000000');
           
        // Finder patterns in 3 corners
        const fsz = qrPtSize * 0.25;
        const patterns = [
          { x: qx + 2, y: qy + 2 }, // Top-Left
          { x: qx + qrPtSize - fsz - 2, y: qy + 2 }, // Top-Right
          { x: qx + 2, y: qy + qrPtSize - fsz - 2 } // Bottom-Left
        ];
        
        doc.fill('#000000');
        for (const p of patterns) {
          doc.rect(p.x, p.y, fsz, fsz).fill();
          doc.rect(p.x + fsz * 0.2, p.y + fsz * 0.2, fsz * 0.6, fsz * 0.6).fillColor('#FFFFFF').fill();
          doc.rect(p.x + fsz * 0.35, p.y + fsz * 0.35, fsz * 0.3, fsz * 0.3).fillColor('#000000').fill();
        }
        
        // Draw simulated QR bit matrix
        doc.fillColor('#000000');
        const cellSize = qrPtSize / 10;
        for (let row = 0; row < 10; row++) {
          for (let col = 0; col < 10; col++) {
            // Skip finder patterns
            if ((row < 3 && col < 3) || (row < 3 && col > 6) || (row > 6 && col < 3)) continue;
            // Pseudo-random bit distribution
            if ((row + col) % 3 === 0 || (row * col) % 4 === 1) {
              doc.rect(qx + col * cellSize, qy + row * cellSize, cellSize, cellSize).fill();
            }
          }
        }
        
        doc.restore();
      }

      // STEP 7: Certificate ID (below QR code)
      const idPtX = L.idX * sx;
      const idPtY = L.idY * sy;
      doc.fillColor(grayColor)
         .fontSize(L.idSize)
         .font('Helvetica')
         .text(`ID: ${certificate.id}`, idPtX - 80 * sx, idPtY, { width: 160 * sx, align: 'center' });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

// ============================================================
// API Handler
// ============================================================
function publicCertificate({ id, recipient_name, program_name, completion_date, status, certificate_type }) {
  return { id, recipient_name, program_name, completion_date, status, certificate_type };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const isSupabaseActive = !!(supabaseUrl && supabaseKey);

  res.setHeader('Cache-Control', 'no-store');

  // ================================================================
  // 1. PUBLIC ENDPOINTS (No Authentication Required)
  // ================================================================

  // Verification lookup: GET /api/certificates?id=CERTIFICATE_ID (not download-pdf)
  if (req.method === 'GET' && req.query.id && req.query.action !== 'download-pdf') {
    const { id } = req.query;
    if (typeof id !== 'string' || !certificateIdPattern.test(id)) return res.status(400).json({ error: 'Invalid certificate ID.' });

    if (!isSupabaseActive) {
      const { readFileSync } = await import('fs');
      const { join, dirname } = await import('path');
      const { fileURLToPath } = await import('url');
      try {
        const defaultData = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data.json'), 'utf-8'));
        const mockCert = (defaultData.certificates || []).find(c => c.id === id);
        if (mockCert) return res.status(200).json(publicCertificate(mockCert));
        return res.status(404).json({ error: 'Certificate not found' });
      } catch (e) {
        return res.status(404).json({ error: 'Certificate not found' });
      }
    }

    try {
      const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
      const { data, error } = await supabase.from('certificates').select('id,recipient_name,program_name,completion_date,status,certificate_type').eq('id', id).single();
      if (error || !data) {
        return res.status(404).json({ error: 'Certificate not found' });
      }
      return res.status(200).json(publicCertificate(data));
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  // Server-side PDF generation & download/preview:
  // GET /api/certificates?action=download-pdf&id=CERTIFICATE_ID
  // GET /api/certificates?action=download-pdf&id=CERTIFICATE_ID&inline=true  (for iframe preview)
  // GET /api/certificates?action=download-pdf&temp=true&recipient_name=...&program_name=...&completion_date=...
  if (req.method === 'GET' && req.query.action === 'download-pdf') {
    const { id, inline, temp, recipient_name, program_name, completion_date, certificate_type } = req.query;

    let certificate;
    if (temp === 'true') {
      const user = await getAuthenticatedUser(req).catch(() => null);
      if (!canAccess(user, 'certificates')) return res.status(403).json({ error: 'Certificate permission required.' });
      // Temporary preview certificate (not saved in DB)
      certificate = {
        id: typeof id === 'string' && certificateIdPattern.test(id) ? id : 'IC-PREVIEW',
        recipient_name: typeof recipient_name === 'string' ? recipient_name.slice(0, 150) : 'Sample Recipient',
        recipient_email: 'preview@example.com',
        program_name: typeof program_name === 'string' ? program_name.slice(0, 250) : 'Sample Program',
        completion_date: typeof completion_date === 'string' ? completion_date.slice(0, 10) : new Date().toISOString().split('T')[0],
        certificate_type: typeof certificate_type === 'string' ? certificate_type.slice(0, 120) : 'Intellect Circle Certificate',
        status: 'valid'
      };
    } else if (typeof id !== 'string' || !certificateIdPattern.test(id)) {
      return res.status(400).json({ error: 'Invalid certificate ID.' });
    } else if (!isSupabaseActive) {
      try {
        const { readFileSync } = await import('fs');
        const { join, dirname } = await import('path');
        const { fileURLToPath } = await import('url');
        const dataPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data.json');
        const defaultData = JSON.parse(readFileSync(dataPath, 'utf-8'));
        const found = (defaultData.certificates || []).find(c => c.id === id);
        if (!found) {
          return res.status(404).json({ error: 'Certificate not found in mock database.' });
        }
        certificate = found;
      } catch (err) {
        console.error('Failed to read local mock DB for certificate download:', err.message);
        return res.status(500).json({ error: 'Local mock DB read error.' });
      }
    } else {
      try {
        const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
        const { data, error } = await supabase.from('certificates').select('*').eq('id', id).single();
        if (error || !data) {
          return res.status(404).json({ error: 'Certificate not found' });
        }
        certificate = data;
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    }

    if (certificate.status !== 'valid') {
      const user = await getAuthenticatedUser(req).catch(() => null);
      if (!canAccess(user, 'certificates')) return res.status(410).json({ error: 'This certificate has been revoked.' });
    }
    try {
      const verifyUrl = verificationUrl(certificate.id);
      const settings = await loadCertificateSettings(isSupabaseActive, supabaseUrl, supabaseKey);
      const pdfBuffer = await generateCertificatePdf(certificate, settings, verifyUrl);

      res.setHeader('Content-Type', 'application/pdf');
      if (inline === 'true') {
        res.setHeader('Content-Disposition', `inline; filename="certificate_${certificate.id}_preview.pdf"`);
      } else {
        res.setHeader('Content-Disposition', `attachment; filename="certificate_${certificate.id}.pdf"`);
      }
      return res.status(200).send(pdfBuffer);
    } catch (err) {
      console.error('[PDF Generator] Error:', err.message);
      if (!res.headersSent) {
        return res.status(500).json({ error: 'Failed to generate PDF' });
      }
    }
  }

  // 2. PROTECTED ADMIN ENDPOINTS (Require Authentication)
  let adminUser;
  try {
    adminUser = await getAuthenticatedUser(req);
    if (!canAccess(adminUser, 'certificates')) {
      return res.status(401).json({ error: 'Unauthorized admin user session required.' });
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }

  const settings = await loadCertificateSettings(isSupabaseActive, supabaseUrl, supabaseKey);

  // GET /api/certificates (List all for admin panel)
  if (req.method === 'GET') {
    if (!isSupabaseActive) {
      const { readFileSync } = await import('fs');
      const { join, dirname } = await import('path');
      const { fileURLToPath } = await import('url');
      try {
        const defaultData = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data.json'), 'utf-8'));
        return res.status(200).json(defaultData.certificates || []);
      } catch (e) {
        return res.status(200).json([]);
      }
    }

    try {
      const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
      const { data, error } = await supabase
        .from('certificates')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return res.status(200).json(data);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  // POST /api/certificates (Generate new certificate & email it)
  if (req.method === 'POST') {
    const { recipient_name, recipient_email, program_name, completion_date, certificate_type, is_paid, price, payment_status, action } = req.body || {};

    // Check if the action is to resend an email for an existing certificate
    if (action === 'resend-email') {
      const { id } = req.body;
      if (!id) {
        return res.status(400).json({ error: 'Missing certificate ID for email resend.' });
      }

      let certRecord;
      if (!isSupabaseActive) {
        certRecord = {
          id,
          recipient_name: recipient_name || 'Attendee',
          recipient_email: recipient_email || 'recipient@example.com',
          program_name: program_name || 'Session Title',
          completion_date: completion_date || '2026-07-08',
          status: 'valid',
          payment_status: 'free'
        };
      } else {
        const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
        const { data, error } = await supabase.from('certificates').select('*').eq('id', id).single();
        if (error || !data) {
          return res.status(404).json({ error: 'Certificate not found for email resend.' });
        }
        certRecord = data;
      }

      if (certRecord.status !== 'valid') return res.status(409).json({ error: 'Reinstate this certificate before resending it.' });

      try {
        const verifyUrl = verificationUrl(certRecord.id);
        const pdfBuffer = await generateCertificatePdf(certRecord, settings, verifyUrl);
        const emailRes = await sendCertificateEmail({
          recipient_name: certRecord.recipient_name,
          recipient_email: certRecord.recipient_email,
          program_name: certRecord.program_name,
          verifyUrl,
          pdfBuffer,
          certificateId: certRecord.id
        });

        if (emailRes.success && emailRes.method === 'smtp') {
          await logActivity(adminUser.email, 'Resend Certificate Email', `Resent certificate ${certRecord.id} email to ${certRecord.recipient_email}`);
          return res.status(200).json({ success: true, message: `Email successfully resent. (${emailRes.method})` });
        } else {
          return res.status(500).json({ error: emailRes.error || 'Email delivery is unavailable for this certificate.' });
        }
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    }

    // Standard certificate generation
    if (!program_name || !completion_date || !certificate_type) {
      return res.status(400).json({ error: 'Missing required certificate fields (program_name, completion_date, certificate_type).' });
    }

    const cleanName = (typeof recipient_name === 'string' && recipient_name.trim()) ? recipient_name.trim() : null;
    const cleanEmail = (typeof recipient_email === 'string' && recipient_email.trim()) ? recipient_email.trim() : null;

    const year = new Date(completion_date).getFullYear() || new Date().getFullYear();
    const uniqueSuffix = randomBytes(12).toString('hex').toUpperCase();
    const certId = `IC-${year}-${uniqueSuffix}`;

    let newCert = {
      id: certId,
      recipient_name: cleanName,
      recipient_email: cleanEmail,
      program_name,
      completion_date,
      certificate_type,
      status: 'valid',
      is_paid: !!is_paid,
      price: price || 0.00,
      payment_status: payment_status || 'free',
      created_at: new Date().toISOString()
    };

    if (isSupabaseActive) {
      try {
        const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
        const { data, error } = await supabase
          .from('certificates')
          .insert({
            id: certId,
            recipient_name: cleanName,
            recipient_email: cleanEmail,
            program_name,
            completion_date,
            certificate_type,
            status: 'valid',
            is_paid: !!is_paid,
            price: price || 0.00,
            payment_status: payment_status || 'free'
          })
          .select()
          .single();

        if (error) throw error;
        newCert = { ...newCert, ...data, certificate_type: (data && data.certificate_type) || certificate_type };
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    } else {
      // Mock saving in dev src/data.json
      const { readFileSync, writeFileSync } = await import('fs');
      const { join, dirname } = await import('path');
      const { fileURLToPath } = await import('url');
      try {
        const dataPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data.json');
        const defaultData = JSON.parse(readFileSync(dataPath, 'utf-8'));
        if (!defaultData.certificates) defaultData.certificates = [];
        defaultData.certificates.unshift(newCert);
        writeFileSync(dataPath, JSON.stringify(defaultData, null, 2), 'utf-8');
      } catch (e) {
        console.error('Failed to update local mock DB:', e.message);
      }
    }

    // Attempt to email immediately upon creation
    try {
      const verifyUrl = verificationUrl(newCert.id);
      const pdfBuffer = await generateCertificatePdf(newCert, settings, verifyUrl);
      const emailRes = await sendCertificateEmail({
        recipient_name: newCert.recipient_name,
        recipient_email: newCert.recipient_email,
        program_name: newCert.program_name,
        verifyUrl,
        pdfBuffer,
        certificateId: newCert.id
      });

      let responseMsg = 'Certificate generated successfully.';
      if (emailRes.method === 'skipped') {
        responseMsg += ' (Email delivery skipped as no recipient email was provided.)';
      } else if (emailRes.method === 'simulation') {
        responseMsg += ' Email delivery is unavailable because SMTP is not configured.';
      } else if (emailRes.success) {
        responseMsg += ' Email sent.';
      } else {
        responseMsg += ` However, email delivery failed: ${emailRes.error}`;
      }

      const logTarget = [newCert.recipient_name, newCert.recipient_email].filter(Boolean).join(' - ') || 'No recipient specified';
      await logActivity(adminUser.email, 'Generate Certificate', `Issued certificate ${newCert.id} (${logTarget})`);

      return res.status(200).json({ success: true, data: newCert, message: responseMsg, emailSent: emailRes.success && emailRes.method === 'smtp' });
    } catch (err) {
      return res.status(200).json({ success: true, data: newCert, message: 'Certificate generated, but PDF or email delivery failed.', emailSent: false });
    }
  }

  // PATCH /api/certificates (Revoke/Reinstate OR Edit Certificate Details)
  if (req.method === 'PATCH') {
    const { id, action, status, recipient_name, recipient_email, program_name, completion_date, certificate_type } = req.body || {};
    if (!id) {
      return res.status(400).json({ error: 'Missing certificate ID.' });
    }

    if (action === 'edit') {
      if (!program_name || !completion_date || !certificate_type) {
        return res.status(400).json({ error: 'Program name, completion date, and certificate type are required.' });
      }

      const cleanName = (typeof recipient_name === 'string' && recipient_name.trim()) ? recipient_name.trim() : null;
      const cleanEmail = (typeof recipient_email === 'string' && recipient_email.trim()) ? recipient_email.trim() : null;

      const updateFields = {
        recipient_name: cleanName,
        recipient_email: cleanEmail,
        program_name,
        completion_date,
        certificate_type
      };

      if (!isSupabaseActive) {
        const { readFileSync, writeFileSync } = await import('fs');
        const { join, dirname } = await import('path');
        const { fileURLToPath } = await import('url');
        try {
          const dataPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data.json');
          const defaultData = JSON.parse(readFileSync(dataPath, 'utf-8'));
          let updatedCert = null;
          if (defaultData.certificates) {
            defaultData.certificates = defaultData.certificates.map(c => {
              if (c.id === id) {
                updatedCert = { ...c, ...updateFields };
                return updatedCert;
              }
              return c;
            });
          }
          writeFileSync(dataPath, JSON.stringify(defaultData, null, 2), 'utf-8');
          await logActivity(adminUser.email, 'Edit Certificate', `Updated details for certificate ${id}`);
          return res.status(200).json({ success: true, data: updatedCert, message: 'Certificate updated successfully.' });
        } catch (e) {
          return res.status(500).json({ error: e.message });
        }
      }

      try {
        const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
        const { data, error } = await supabase
          .from('certificates')
          .update(updateFields)
          .eq('id', id)
          .select()
          .single();

        if (error) throw error;
        await logActivity(adminUser.email, 'Edit Certificate', `Updated details for certificate ${id}`);
        return res.status(200).json({ success: true, data, message: 'Certificate updated successfully.' });
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    }

    // Status update (Revoke / Reinstate)
    if (!status || !['valid', 'revoked'].includes(status)) {
      return res.status(400).json({ error: 'Missing required update parameters (status).' });
    }

    if (!isSupabaseActive) {
      const { readFileSync, writeFileSync } = await import('fs');
      const { join, dirname } = await import('path');
      const { fileURLToPath } = await import('url');
      try {
        const dataPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data.json');
        const defaultData = JSON.parse(readFileSync(dataPath, 'utf-8'));
        if (defaultData.certificates) {
          defaultData.certificates = defaultData.certificates.map(c => c.id === id ? { ...c, status } : c);
        }
        writeFileSync(dataPath, JSON.stringify(defaultData, null, 2), 'utf-8');
        return res.status(200).json({ success: true });
      } catch (e) {
        return res.status(500).json({ error: e.message });
      }
    }

    try {
      const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
      const { data, error } = await supabase
        .from('certificates')
        .update({ status })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      await logActivity(adminUser.email, status === 'revoked' ? 'Revoke Certificate' : 'Reinstate Certificate', `Updated certificate ${id} status to ${status}`);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
