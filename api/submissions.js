import { randomUUID } from 'node:crypto';
import { newEntry, encodeEntry, prefix } from '../lib/reading-inbox.js';
import { readingCircleContent } from '../lib/reading-circle.js';
import { canAccess, getAuthenticatedUser, getServiceClient } from '../lib/_auth-middleware.js';
import { isUpcomingSession, scheduledSessionTime, sessionDisplayDate } from '../lib/sessions.js';
import nodemailer from 'nodemailer';
import { generateSessionRegistrationConfirmedEmail, sendEmail as sendServiceEmail, processScheduledSessionEmails } from '../lib/email-service.js';

async function sendWelcomeEmail({ name, email }) {
  const mailSubject = `Welcome to the Intellect Circle Community!`;
  const mailText = `Dear ${name},

Welcome to the Intellect Circle community! We are excited to have you on board.

To get started, please join our WhatsApp Community using the link below:
https://chat.whatsapp.com/GQEEjulFJLJ6FjHfacdQie?s=cl&p=a&ilr=1&amv=1

Stay connected and follow our social media pages:
- Instagram: https://instagram.com/intellectcircle
- LinkedIn: https://www.linkedin.com/company/intellect-circle/
- Facebook: https://www.facebook.com/profile.php?id=61590726385267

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
        to: email,
        subject: mailSubject,
        text: mailText
      });
      console.log(`[Welcome Email] Sent welcome email to ${email}`);
      return { success: true };
    } catch (error) {
      console.error(`[Welcome Email] SMTP error sending to ${email}:`, error.message);
      return { success: false, error: error.message };
    }
  } else {
    const msg = `[Welcome Email Simulation] SMTP not configured. Welcomed ${name} (${email}).`;
    console.log(msg);
    return { success: true, simulated: true };
  }
}

async function sendReceiptEmail({ name, email }) {
  const mailSubject = `Application Received - Intellect Circle`;
  const mailText = `Dear ${name},

Thank you for your application to join Intellect Circle! We have successfully received your submission, and our review committee is currently reviewing your profile.

What Happens Next:
1. Weekly Review: We evaluate each application to maintain a focused, high-signal peer learning network.
2. Introductory Call: Shortlisted applicants receive an invite for a brief 10-minute online introductory call.
3. Circle Induction: Accepted members are introduced in our bi-weekly meetings, joined to local chapters, and scheduled for their first presentation.

While your application is being processed, you are warmly invited to join our official WhatsApp Community:
https://chat.whatsapp.com/GQEEjulFJLJ6FjHfacdQie?s=cl&p=a&ilr=1&amv=1

Stay connected and follow our social media pages:
- Instagram: https://instagram.com/intellectcircle
- LinkedIn: https://www.linkedin.com/company/intellect-circle/
- Facebook: https://www.facebook.com/profile.php?id=61590726385267

Please check your spam or junk folder if you do not receive further updates, and ensure to mark our address as safe.

Best regards,
Intellect Circle Team
https://intellectcircle.dpdns.org`;

  const mailHtml = `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
    <div style="background-color: #0b132b; padding: 28px 24px; text-align: center; border-bottom: 3px solid #c9a84c;">
      <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 700; letter-spacing: 0.5px;">Intellect Circle</h1>
      <p style="color: #c9a84c; margin: 6px 0 0; font-size: 13px; text-transform: uppercase; letter-spacing: 1px;">Application Received</p>
    </div>
    <div style="padding: 30px 24px; color: #1e293b; line-height: 1.6;">
      <p style="font-size: 16px; margin-top: 0;">Dear <strong>${escapeHtml(name)}</strong>,</p>
      <p style="font-size: 15px; color: #475569;">Thank you for applying to join Intellect Circle. We have received your application, and our selection committee is currently reviewing your profile.</p>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #c9a84c; border-radius: 6px; padding: 18px 20px; margin: 24px 0;">
        <h3 style="margin: 0 0 10px; color: #0b132b; font-size: 16px;">What Happens Next</h3>
        <ul style="margin: 0; padding-left: 18px; color: #475569; font-size: 14px; line-height: 1.6;">
          <li style="margin-bottom: 6px;"><strong>Weekly Review:</strong> We verify background and motivation to maintain a high-signal environment.</li>
          <li style="margin-bottom: 6px;"><strong>Brief Call:</strong> Qualified candidates receive an invitation for a 10-minute online introductory chat.</li>
          <li><strong>Circle Induction:</strong> Accepted members get access to internal bi-weekly sessions and regional chapters.</li>
        </ul>
      </div>

      <div style="text-align: center; margin: 30px 0; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 22px 18px;">
        <p style="font-size: 16px; font-weight: 700; color: #166534; margin: 0 0 6px;">Join Our WhatsApp Community</p>
        <p style="font-size: 13px; color: #15803d; margin: 0 0 16px; line-height: 1.5;">
          While your application is reviewed, connect with members and get instant alerts for upcoming knowledge talks.
        </p>
        <a href="https://chat.whatsapp.com/GQEEjulFJLJ6FjHfacdQie?s=cl&p=a&ilr=1&amv=1" style="display: inline-block; background-color: #25D366; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 26px; border-radius: 6px; font-size: 15px; box-shadow: 0 4px 12px rgba(37, 211, 102, 0.3);">
          Join WhatsApp Community →
        </a>
      </div>

      <div style="background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 6px; padding: 12px 16px; margin: 20px 0; font-size: 13px; color: #92400e;">
        <strong>Tip:</strong> Please check your spam or junk folder if you do not receive further updates, and add our email to your safe contacts.
      </div>

      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 28px 0;" />
      <p style="font-size: 13px; color: #94a3b8; margin: 0;">
        Intellect Circle — A structured peer-to-peer knowledge sharing community.<br />
        Visit us at <a href="https://intellectcircle.dpdns.org" style="color: #c9a84c;">intellectcircle.dpdns.org</a>
      </p>
    </div>
  </div>
  `;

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
        to: email,
        subject: mailSubject,
        text: mailText,
        html: mailHtml
      });
      console.log(`[Receipt Email] Sent application receipt email to ${email}`);
      return { success: true };
    } catch (error) {
      console.error(`[Receipt Email] SMTP error sending to ${email}:`, error.message);
      return { success: false, error: error.message };
    }
  } else {
    const msg = `[Receipt Email Simulation] SMTP not configured. Acknowledged application for ${name} (${email}).`;
    console.log(msg);
    return { success: true, simulated: true };
  }
}

async function sendSessionRegistrationEmail({ name, email, sessionTitle, presenter, date, time, format, meetLink, photo, siteUrl }) {
  const { subject, text, html } = generateSessionRegistrationConfirmedEmail({
    name,
    sessionTitle,
    presenter,
    date,
    time,
    format,
    meetLink,
    photo,
    siteUrl: siteUrl || process.env.SITE_URL || 'https://intellectcircle.dpdns.org'
  });

  return await sendServiceEmail({ to: email, subject, text, html });
}

async function processPendingWelcomeEmails(supabase) {
  try {
    const { data: pending, error } = await supabase
      .from('submissions')
      .select('*')
      .eq('type', 'application')
      .eq('welcome_email_status', 'pending')
      .lte('welcome_email_send_after', new Date().toISOString());

    if (error) {
      console.error('[Welcome Email Processor] Failed to fetch pending submissions:', error.message);
      return;
    }

    if (!pending || pending.length === 0) {
      return;
    }

    console.log(`[Welcome Email Processor] Found ${pending.length} pending welcome emails to send.`);
    for (const app of pending) {
      const result = await sendWelcomeEmail({ name: app.name, email: app.email });
      const status = result.success ? 'sent' : 'failed';

      const { error: updateError } = await supabase
        .from('submissions')
        .update({
          welcome_email_status: status,
          welcome_email_sent_at: new Date().toISOString()
        })
        .eq('id', app.id);

      if (updateError) {
        console.error(`[Welcome Email Processor] Failed to update status for submission ${app.id}:`, updateError.message);
      }
    }
  } catch (err) {
    console.error('[Welcome Email Processor] Error processing welcome emails:', err.message);
  }
}

function boundedText(value, limit) {
  return typeof value === 'string' && value.trim().length <= limit ? value.trim() : '';
}

function validEmail(value) {
  const email = boundedText(value, 254).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])
  );
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { action } = req.query;
  if (!action || !['submit-application', 'submit-contact', 'register-session', 'delete-submission'].includes(action)) {
    return res.status(400).json({ error: 'Invalid or missing action parameter.' });
  }

  if (action === 'delete-submission') {
    const user = await getAuthenticatedUser(req).catch(() => null);
    if (!canAccess(user, 'subs')) return res.status(user ? 403 : 401).json({ error: 'Permission required.' });
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabase = getServiceClient();
  if (!supabase) return res.status(503).json({ error: 'Submissions are temporarily unavailable.' });

  // Run lazy email check/processor in background
  processPendingWelcomeEmails(supabase).catch(console.error);

  try {
    if (action === 'submit-application') {
      const application = req.body || {};
      const name = boundedText(application.name, 150);
      const email = validEmail(application.email);
      const mobile = boundedText(application.mobileNumber, 40);
      const age = Number(application.age);
      const city = boundedText(application.city, 150);
      const occupation = boundedText(application.occupation, 200);
      const motivation = boundedText(application.whyJoin, 6000);
      if (!name || !email || !mobile || !Number.isInteger(age) || age < 17 || age > 30 ||
          !city || !occupation || motivation.length < 30) {
        return res.status(400).json({ error: 'Enter valid contact details, age, city, occupation and motivation.' });
      }

      // Insert application row with welcome email status and schedule
      const insertRes = await fetch(`${supabaseUrl}/rest/v1/submissions`, {
        method: 'POST',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        },
        body: JSON.stringify({
          type: 'application',
          name,
          email,
          mobile_number: mobile,
          age,
          city,
          occupation,
          why_join: motivation,
          heard_about: boundedText(application.heardAboutCombined, 300),
          welcome_email_status: 'pending',
          welcome_email_send_after: new Date(Date.now() + 3600 * 1000).toISOString() // 1 hour from now
        })
      });

      if (!insertRes.ok) {
        const errorText = await insertRes.text();
        throw new Error(`Supabase insert failed: ${errorText}`);
      }

      // Send auto-acknowledgement / receipt email immediately
      try {
        await sendReceiptEmail({ name, email });
      } catch (emailErr) {
        console.error('[Receipt Email Error] Auto-acknowledgement email delivery failed:', emailErr.message || emailErr);
      }

      return res.status(200).json({ success: true, message: 'Application submitted successfully' });
    }

    if (action === 'submit-contact') {
      const contactMsg = req.body || {};
      const name = boundedText(contactMsg.name, 150);
      const email = validEmail(contactMsg.email);
      const id = randomUUID();
      let message = boundedText(contactMsg.message, 6000);
      if (message.startsWith(prefix)) return res.status(400).json({ error: 'Invalid message.' });
      if (contactMsg.reading) {
        const { data, error } = await supabase.from('site_settings').select('reading_circle_content').eq('id', 1).single();
        if (error) throw error;
        try {
          message = encodeEntry(id, newEntry(contactMsg.reading, readingCircleContent(data.reading_circle_content), name));
        } catch (e) {
          return res.status(400).json({ error: e.message });
        }
      }
      if (!name || !email || message.length < 10) {
        return res.status(400).json({ error: 'Enter a valid name, email address, and message.' });
      }

      // Insert contact inquiry row
      const insertRes = await fetch(`${supabaseUrl}/rest/v1/submissions`, {
        method: 'POST',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        },
        body: JSON.stringify({
          ...(contactMsg.reading && { id }),
          type: 'contact',
          name,
          email,
          message
        })
      });

      if (!insertRes.ok) {
        const errorText = await insertRes.text();
        throw new Error(`Supabase insert failed: ${errorText}`);
      }

      return res.status(200).json({ success: true, message: 'Contact inquiry submitted successfully' });
    }

    if (action === 'register-session') {
      const body = req.body || {};
      const { sessionId } = body;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const phone = body.phone || body.mobileNumber || '';
      if (!name || name.length > 150 || email.length > 254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          typeof phone !== 'string' || !phone.trim() || phone.length > 40 ||
          typeof sessionId !== 'string' || !sessionId) {
        return res.status(400).json({ error: 'A valid name, email, phone number and session are required.' });
      }

      const { data: session, error: lookupError } = await supabase.from('sessions')
        .select('id,title,status,scheduled_at,time,format,presenter,photo,google_meet_link')
        .eq('id', sessionId).maybeSingle();
      if (lookupError) throw lookupError;
      if (!session || !isUpcomingSession({ ...session, status: session.status || 'upcoming' })) {
        return res.status(409).json({ error: 'Registration for this session is closed.' });
      }

      const { error: insertError } = await supabase.from('submissions').insert({
        type: 'session_registration', name, email, mobile_number: phone.trim(),
        session_id: session.id, session_title: session.title,
        message: `Registered for session: ${session.title}`
      });
      if (insertError) throw insertError;

      let confirmationSent = false;
      try {
        const emailResult = await sendSessionRegistrationEmail({
          name, email, sessionTitle: session.title, presenter: session.presenter,
          date: sessionDisplayDate(session.scheduled_at, { weekday: 'long' }),
          time: scheduledSessionTime(session.scheduled_at), format: session.format, meetLink: session.google_meet_link, photo: session.photo
        });
        confirmationSent = emailResult.success && !emailResult.simulated;
      } catch (emailError) {
        console.error('Registration confirmation could not be sent:', emailError.message);
      }

      processScheduledSessionEmails({ supabase }).catch(console.error);
      return res.status(200).json({ success: true, confirmationSent });
    }

    if (action === 'delete-submission') {
      const { id } = req.body || {};
      if (typeof id !== 'string' || !id) return res.status(400).json({ error: 'Missing submission ID.' });
      const { error } = await supabase.from('submissions').delete().eq('id', id)
        .or('message.is.null,message.not.like.' + prefix + '*');
      if (error) throw error;
      return res.status(200).json({ success: true });
    }
  } catch (error) {
    console.error(`Submissions action ${action} failed:`, error);
    return res.status(500).json({ error: 'Unable to complete the submission request.' });
  }
}
