import { listEntries, prefix } from '../lib/reading-inbox.js';
import { publishedReadingCircle, readingCircleContent } from '../lib/reading-circle.js';
import { canAccess, getAuthenticatedUser } from '../lib/_auth-middleware.js';
import { isUpcomingSession, scheduledSessionTime, sessionDisplayDate, sortPublicSessions } from '../lib/sessions.js';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

// Load fallback default data
let defaultData = {};
try {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const jsonPath = join(__dirname, '..', 'src', 'data.json');
  defaultData = JSON.parse(readFileSync(jsonPath, 'utf-8'));
} catch (e) {
  defaultData = { submissions: { applications: [], contacts: [] } };
}

function publicFallback() {
  const { home, about, seo, sessions, blog, team, contact, admin } = defaultData;
  const { upcoming, archive } = sortPublicSessions(sessions || []);
  return {
    home, about, seo, blog, contact,
    readingCircle: readingCircleContent(defaultData.readingCircle),
    admin: {
      web3formsKey: admin?.web3formsKey,
      promotionNotice: admin?.promotionNotice,
      promotionNoticeEnabled: admin?.promotionNoticeEnabled
    },
    team: (team || []).filter(member => member.is_visible !== false),
    sessions: [...upcoming, ...archive].map(({ googleMeetLink, meetLink, ...session }) => session)
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const privateRequest = req.query?.scope === 'admin';
  let user;
  if (privateRequest) {
    res.setHeader('Cache-Control', 'no-store');
    try {
      user = await getAuthenticatedUser(req);
      if (!user) return res.status(401).json({ error: 'Admin sign-in is required.' });
    } catch {
      return res.status(503).json({ error: 'Admin access is unavailable.' });
    }
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return res.status(200).json(publicFallback());
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false }
    });

    // Run parallel fetches from Supabase
    const [
      siteRes,
      homeContentRes,
      seoRes,
      contactRes,
      socialRes,
      statsRes,
      teaserColsRes,
      howStepsRes,
      pillarsRes,
      geoLevelsRes,
      partnersRes,
      valuesRes,
      diffsRes,
      teamRes,
      sessionsRes,
      blogRes,
      submissionsRes,
      approvedEntries
    ] = await Promise.all([
      supabase.from('site_settings').select('*').eq('id', 1).single(),
      supabase.from('homepage_content').select('*').eq('id', 1).single(),
      supabase.from('seo_settings').select('*'),
      supabase.from('contact_settings').select('*').eq('id', 1).single(),
      supabase.from('social_links').select('*').eq('id', 1).single(),
      supabase.from('statistics').select('*').order('sort_order', { ascending: true }),
      supabase.from('about_teaser_columns').select('*').order('sort_order', { ascending: true }),
      supabase.from('how_it_works_steps').select('*').order('sort_order', { ascending: true }),
      supabase.from('pillars').select('*').order('sort_order', { ascending: true }),
      supabase.from('geographic_levels').select('*').order('sort_order', { ascending: true }),
      supabase.from('partners').select('*').order('sort_order', { ascending: true }),
      supabase.from('about_values').select('*').order('sort_order', { ascending: true }),
      supabase.from('about_differences').select('*').order('sort_order', { ascending: true }),
      supabase.from('team_members').select('*').order('sort_order', { ascending: true }),
      supabase.from('sessions').select('*').order('scheduled_at', { ascending: false }),
      supabase.from('blog').select('*').order('published_at', { ascending: false }),
      canAccess(user, 'subs')
        ? supabase.from('submissions').select('*').order('created_at', { ascending: false })
        : { data: null },
      privateRequest ? [] : listEntries(supabase, null, true).catch(() => {
        console.error('Could not load approved reading contributions.');
        return [];
      })
    ]);

    // Handle site settings
    const siteSettings = siteRes.data || { 
      title: 'Intellect Circle', 
      logo_url: '/assets/logo.png', 
      web3forms_key: '', 
      navigation_links: [],
      authorized_signature_url: '',
      president_name: 'Ahmad Yasin',
      president_title: 'President, Intellect Circle',
      president_signature_url: '',
      vice_president_name: 'Zainab Shah',
      vice_president_title: 'Vice President, Intellect Circle',
      vice_president_signature_url: '',
      promotion_notice: 'Verified Intellect Circle digital certificates are provided free of charge for this session as part of our launch promotion.',
      promotion_notice_enabled: true
    };

    // Format SEO
    const seo = {};
    if (seoRes.data) {
      seoRes.data.forEach(item => {
        seo[item.page_key] = {
          title: item.title,
          description: item.description,
          keywords: item.keywords,
          ogImage: item.og_image,
          favicon: item.favicon,
          canonicalUrl: item.canonical_url
        };
      });
    }

    // Format home content
    const home = {
      hero: {
        headline: homeContentRes.data?.hero_headline || 'Intellect Circle',
        tagline: homeContentRes.data?.hero_tagline || 'A structured learning community for young intellects.',
        description: homeContentRes.data?.hero_description || 'Gathering bi-weekly to share expertise, challenge perspectives, and build deep intellectual connections.',
        ctaApplyLabel: homeContentRes.data?.hero_cta_apply_label || 'Apply to Join',
        ctaLearnLabel: homeContentRes.data?.hero_cta_learn_label || 'Learn More'
      },
      stats: (statsRes.data || []).map(s => ({ id: s.key, label: s.label, value: s.value })),
      aboutTeaser: {
        title: homeContentRes.data?.about_teaser_title || 'What Is Intellect Circle?',
        subtitle: homeContentRes.data?.about_teaser_subtitle || 'A curated community dedicated to rigorous intellectual exchange and personal mastery.',
        columns: (teaserColsRes.data || []).map(col => ({ title: col.title, description: col.description }))
      },
      howItWorks: {
        title: 'How It Works',
        steps: (howStepsRes.data || []).map(step => ({ number: step.number, text: step.text }))
      },
      pillars: {
        title: homeContentRes.data?.pillars_title || 'Pillars of Intellect Circle',
        items: (() => {
          const dbItems = (pillarsRes.data && Array.isArray(pillarsRes.data)) ? pillarsRes.data : [];
          const defaultItems = defaultData.home?.pillars?.items || [];
          const raw = dbItems.length > 0 ? dbItems : defaultItems;
          const seen = new Set();
          const clean = [];
          for (const p of raw) {
            const k = (p.name || '').trim().toLowerCase();
            if (k && !seen.has(k)) {
              seen.add(k);
              const status = (p.status || '').trim().toLowerCase() === 'live' ? 'Live' : 'Coming Soon';
              clean.push({ id: p.id || `pillar-${clean.length + 1}`, name: p.name.trim(), description: p.description || '', status });
            }
          }
          // If live database had fewer pillars due to previous deletion bug, ensure core default pillars are preserved
          if (clean.length < defaultItems.length) {
            for (const dp of defaultItems) {
              const k = (dp.name || '').trim().toLowerCase();
              if (k && !seen.has(k)) {
                seen.add(k);
                const status = (dp.status || '').trim().toLowerCase() === 'live' ? 'Live' : 'Coming Soon';
                clean.push({ id: dp.id || `pillar-${clean.length + 1}`, name: dp.name.trim(), description: dp.description || '', status });
              }
            }
          }
          return clean;
        })()
      },
      geographicModel: {
        title: homeContentRes.data?.geographic_model_title || 'Geographic Model',
        description: homeContentRes.data?.geographic_model_description || 'A structural scaling strategy beginning on your block.',
        levels: (() => {
          const dbLevels = (geoLevelsRes.data && Array.isArray(geoLevelsRes.data)) ? geoLevelsRes.data : [];
          const defaultLevels = defaultData.home?.geographicModel?.levels || [];
          const raw = dbLevels.length > 0 ? dbLevels : defaultLevels;
          const seen = new Set();
          const clean = [];
          for (const l of raw) {
            const k = (l.label || '').trim().toLowerCase();
            if (k && !seen.has(k)) {
              seen.add(k);
              clean.push({ label: l.label.trim(), active: Boolean(l.active) });
            }
          }
          if (clean.length < defaultLevels.length) {
            for (const dl of defaultLevels) {
              const k = (dl.label || '').trim().toLowerCase();
              if (k && !seen.has(k)) {
                seen.add(k);
                clean.push({ label: dl.label.trim(), active: Boolean(dl.active) });
              }
            }
          }
          return clean;
        })()
      },
      collaborations: {
        title: 'Collaborations & Networks',
        partners: (partnersRes.data || []).map(p => ({ id: p.id, name: p.name, logoUrl: p.logo_url, description: p.description }))
      },
      ctaSection: {
        headline: homeContentRes.data?.cta_headline || 'Ready to expand your intellectual horizons?',
        subheadline: homeContentRes.data?.cta_subheadline || 'Applications are open for our upcoming cohort.',
        buttonLabel: homeContentRes.data?.cta_button_label || 'Apply for Membership'
      },
      featuredSessionId: '',
      featuredPosterUrl: siteSettings.featured_poster_url || ''
    };

    // Format about page
    const about = {
      vision: {
        title: 'Our Vision',
        text: 'To nurture a generation of articulate, critically thinking leaders who bridge diverse disciplines to drive intellectual progress in Pakistan.'
      },
      mission: {
        title: 'Our Mission',
        text: 'To provide a structured, peer-led forum where ambitious youth (ages 17–30) share expertise, practice rhetoric, and engage in high-signal discussions.'
      },
      values: (valuesRes.data || []).map(v => ({ id: v.id, icon: v.icon, title: v.title, description: v.description })),
      founderStory: {
        title: 'How it Started',
        text: 'Intellect Circle began as a small gathering of students in Lahore who were frustrated by the lack of focused spaces for serious learning outside standard curricula...'
      },
      differences: (diffsRes.data || []).map(d => ({ title: d.title, description: d.description }))
    };

    // Parse specific vision/mission values if saved inside site config or just keep the formatted ones
    // Format team
    const team = (teamRes.data || []).filter(member => canAccess(user, 'team') || member.is_visible !== false).map(member => ({
      id: member.id,
      name: member.name,
      role: member.role,
      bio: member.bio,
      photo: member.photo,
      is_visible: member.is_visible,
      skills: member.skills || []
    }));

    // Format sessions
    const sessions = (sessionsRes.data || []).map(s => {
      const upcoming = isUpcomingSession({ ...s, status: s.status || 'upcoming' });
      const computedStatus = !privateRequest && !upcoming && (!s.status || s.status === 'upcoming') ? 'completed' : s.status || 'upcoming';
      return {
        id: s.id,
        title: s.title,
        presenter: s.presenter,
        date: sessionDisplayDate(s.scheduled_at),
        scheduledAt: s.scheduled_at,
        time: scheduledSessionTime(s.scheduled_at),
        format: s.format,
        summary: s.summary,
        isUpcoming: upcoming,
        status: computedStatus,
        takeaways: s.takeaways || [],
        photo: s.photo,
        registrationLink: s.registration_link,
        ...(canAccess(user, 'sessions') && { googleMeetLink: s.google_meet_link || '', meetLink: s.google_meet_link || '' })
      };
    });

    const { upcoming, archive } = sortPublicSessions(sessions);
    home.featuredSessionId = (upcoming[0] || archive[0])?.id || '';

    // Format blog recaps
    const blog = (blogRes.data || []).map(b => ({
      id: b.id,
      title: b.title,
      date: new Date(b.published_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
      publishedAt: b.published_at,
      author: b.author,
      excerpt: b.excerpt,
      content: b.content,
      cover_image: b.cover_image || ''
    }));

    // Format contact settings
    const contact = {
      email: contactRes.data?.email || '',
      whatsapp: contactRes.data?.whatsapp || '',
      address: contactRes.data?.address || '',
      instagram: socialRes.data?.instagram || '',
      linkedin: socialRes.data?.linkedin || '',
      facebook: socialRes.data?.facebook || '',
      twitter: socialRes.data?.twitter || ''
    };

    if (submissionsRes.error) throw submissionsRes.error;

    // Format submissions
    const applications = [];
    const contacts = [];
    const sessionRegistrations = [];
    if (submissionsRes.data) {
      submissionsRes.data.forEach(row => {
        if (row.type === 'application') {
          applications.push({
            id: row.id,
            name: row.name,
            email: row.email,
            mobileNumber: row.mobile_number,
            age: row.age,
            city: row.city,
            occupation: row.occupation,
            whyJoin: row.why_join,
            heardAbout: row.heard_about,
            heardAboutCombined: row.heard_about,
            submittedAt: row.created_at
          });
        } else if (row.type === 'contact' && !row.message?.startsWith(prefix)) {
          contacts.push({
            id: row.id,
            name: row.name,
            email: row.email,
            message: row.message,
            submittedAt: row.created_at
          });
        } else if (row.type === 'session_registration') {
          sessionRegistrations.push({
            id: row.id,
            name: row.name,
            email: row.email,
            mobileNumber: row.mobile_number,
            sessionId: row.session_id || '',
            sessionTitle: row.session_title || row.why_join || '',
            message: row.message || '',
            submittedAt: row.created_at
          });
        }
      });
    }

    const assembledData = {
      admin: {
        email: 'admin@intellectcircle.com', // Supabase Auth handled, dummy returned for compatibility
        passwordHash: '',
        web3formsKey: siteSettings.web3forms_key || '',
        authorizedSignatureUrl: siteSettings.authorized_signature_url || '',
        presidentName: siteSettings.president_name || 'Ahmad Yasin',
        presidentTitle: siteSettings.president_title || 'President, Intellect Circle',
        presidentSignatureUrl: siteSettings.president_signature_url || '',
        vicePresidentName: siteSettings.vice_president_name || 'Zainab Shah',
        vicePresidentTitle: siteSettings.vice_president_title || 'Vice President, Intellect Circle',
        vicePresidentSignatureUrl: siteSettings.vice_president_signature_url || '',
        promotionNotice: siteSettings.promotion_notice || 'Verified Intellect Circle digital certificates are provided free of charge for this session as part of our launch promotion.',
        promotionNoticeEnabled: siteSettings.promotion_notice_enabled !== false,
        // Certificate layout coordinates (pass through to frontend)
        cert_name_x: siteSettings.cert_name_x,
        cert_name_y: siteSettings.cert_name_y,
        cert_name_size: siteSettings.cert_name_size,
        cert_program_x: siteSettings.cert_program_x,
        cert_program_y: siteSettings.cert_program_y,
        cert_program_size: siteSettings.cert_program_size,
        cert_date_x: siteSettings.cert_date_x,
        cert_date_y: siteSettings.cert_date_y,
        cert_date_size: siteSettings.cert_date_size,
        cert_pres_x: siteSettings.cert_pres_x,
        cert_pres_y: siteSettings.cert_pres_y,
        cert_pres_w: siteSettings.cert_pres_w,
        cert_pres_h: siteSettings.cert_pres_h,
        cert_vp_x: siteSettings.cert_vp_x,
        cert_vp_y: siteSettings.cert_vp_y,
        cert_vp_w: siteSettings.cert_vp_w,
        cert_vp_h: siteSettings.cert_vp_h,
        cert_qr_x: siteSettings.cert_qr_x,
        cert_qr_y: siteSettings.cert_qr_y,
        cert_qr_size: siteSettings.cert_qr_size,
        cert_id_x: siteSettings.cert_id_x,
        cert_id_y: siteSettings.cert_id_y,
        cert_id_size: siteSettings.cert_id_size,
      },
      seo,
      home,
      about,
      team,
      sessions: privateRequest ? sessions : [...upcoming, ...archive],
      blog,
      contact,
      readingCircle: publishedReadingCircle(siteSettings.reading_circle_content, approvedEntries),
      ...(canAccess(user, 'subs') && { submissions: { applications, contacts, sessionRegistrations } })
    };

    if (!canAccess(user, 'certificates') && !canAccess(user, 'system')) {
      assembledData.admin = {
        web3formsKey: siteSettings.web3forms_key || '',
        promotionNotice: siteSettings.promotion_notice || '',
        promotionNoticeEnabled: siteSettings.promotion_notice_enabled !== false
      };
    }
    return res.status(200).json(assembledData);
  } catch (error) {
    console.error('Error combining relational Supabase tables:', error);
    if (privateRequest) return res.status(503).json({ error: 'Admin data is unavailable.' });
    return res.status(200).json(publicFallback());
  }
}
