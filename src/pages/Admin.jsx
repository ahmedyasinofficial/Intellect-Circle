import React, { useState, useEffect, useRef, useCallback } from 'react';
import logoImage from '../assets/logo.png';
import { supabase, isSupabaseConfigured } from '../supabase';
import { exportToCSV, exportToExcel } from '../utils/exportData';
import MediaLibrary from '../components/MediaLibrary';
import RichTextEditor from '../components/RichTextEditor';
import { 
  OverviewIcon, CopyIcon, StatsIcon, CalendarIcon, BlogIcon, 
  TeamIcon, SubsIcon, MediaIcon, SEOIcon, LogsIcon, 
  KeysIcon, TrashIcon, EditIcon, PlusIcon, ArrowUpIcon, 
  ArrowDownIcon, LogOutIcon, InfoIcon, DownloadIcon, UploadIcon,
  CertificateIcon, SparklesIcon, BookOpenIcon, MegaphoneIcon, 
  LayersIcon, GlobeIcon, MapPinIcon, FileSpreadsheetIcon, MailIcon, ExternalLinkIcon,
  SearchIcon, LockIcon
} from '../components/Icons';

function Admin({ data, saveDatabase, deleteSubmission, isLoggedIn, onLogin, onLogout, refreshData, navigateTo = () => (window.location.hash = '#/') }) {
  const admin = data.admin || {};
  const team = data.team || [];
  const sessions = data.sessions || [];
  const blog = data.blog || [];
  const home = data.home || {};
  const about = data.about || {};
  const contact = data.contact || {};
  const seo = data.seo || {};

  // Supabase Auth and Token state
  const [token, setToken] = useState(() => {
    try {
      const stored = localStorage.getItem('ic_admin_active_user_perms');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && !parsed.isMaster && parsed.userEmail) {
          return 'custom-token-' + (parsed.userEmail || 'restricted');
        }
      }
    } catch {}
    return null;
  });

  const [userEmail, setUserEmail] = useState(() => {
    try {
      const stored = localStorage.getItem('ic_admin_active_user_perms');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.userEmail) return parsed.userEmail;
      }
    } catch {}
    return '';
  });
  
  // Dashboard metrics and activity logs
  const [activityLogs, setActivityLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);

  // Live submissions state
  const [submissions, setSubmissions] = useState({ applications: [], contacts: [] });
  const [subsLoading, setSubsLoading] = useState(false);
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [subStatusFilter, setSubStatusFilter] = useState('all');
  const [subSort, setSubSort] = useState('newest');

  // Analytics state
  const [analyticsData, setAnalyticsData] = useState({ pageViews: 0, uniqueVisitors: 0, chartData: [] });
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // Control Room Navigation & Sidebar State
  const [activeTab, setActiveTab] = useState('overview');
  const [websiteSubTab, setWebsiteSubTab] = useState('hero'); // 'hero' | 'about' | 'cta' | 'pillars' | 'geographic'
  const [blogSubTab, setBlogSubTab] = useState('list'); // 'list' | 'create'
  const [sessionSubTab, setSessionSubTab] = useState('list'); // 'list' | 'create'
  const [teamSubTab, setTeamSubTab] = useState('list'); // 'list' | 'create'
  const [memberPhotoPreview, setMemberPhotoPreview] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [userAccessRole, setUserAccessRole] = useState('full');

  // Custom User Credentials & Granular Page Access Rights
  const [customUsers, setCustomUsers] = useState(() => {
    try {
      const stored = localStorage.getItem('ic_admin_custom_users');
      if (stored) return JSON.parse(stored);
    } catch {}
    return [
      {
        id: 'usr-default-editor',
        email: 'editor@intellectcircle.org',
        password: 'editor123',
        name: 'Blog & Content Editor',
        allowedPages: ['blog', 'overview', 'sessions']
      }
    ];
  });

  const [activeUserPermissions, setActiveUserPermissions] = useState(() => {
    try {
      const stored = localStorage.getItem('ic_admin_active_user_perms');
      if (stored) return JSON.parse(stored);
    } catch {}
    return { isMaster: true, allowedPages: ['*'] };
  });

  const [newUserForm, setNewUserForm] = useState({
    email: '',
    password: '',
    name: '',
    allowedPages: ['blog']
  });
  const [editingUser, setEditingUser] = useState(null);

  const saveCustomUsers = async (users) => {
    setCustomUsers(users);
    try {
      localStorage.setItem('ic_admin_custom_users', JSON.stringify(users));
    } catch {}

    try {
      const res = await fetch('/api/restricted-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ users })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        console.error('[saveCustomUsers] Backend save error:', errData);
        triggerNotification(errData.error || 'Failed to sync users with database.', 'error');
        return false;
      }

      // Re-fetch fresh user list from server after save
      const freshRes = await fetch('/api/restricted-users');
      if (freshRes.ok) {
        const freshData = await freshRes.json();
        if (Array.isArray(freshData.users)) {
          setCustomUsers(freshData.users);
          try {
            localStorage.setItem('ic_admin_custom_users', JSON.stringify(freshData.users));
          } catch {}

          // If active user is a restricted user, sync activeUserPermissions immediately
          if (activeUserPermissions && !activeUserPermissions.isMaster && userEmail) {
            const currentEmail = userEmail.toLowerCase().trim();
            const updatedSelf = freshData.users.find(u => u.email?.toLowerCase().trim() === currentEmail);
            if (updatedSelf) {
              const newPerms = {
                isMaster: false,
                allowedPages: updatedSelf.allowedPages || [],
                userEmail: updatedSelf.email,
                name: updatedSelf.name
              };
              setActiveUserPermissions(newPerms);
              try {
                localStorage.setItem('ic_admin_active_user_perms', JSON.stringify(newPerms));
              } catch {}
            }
          }
        }
      }
      return true;
    } catch (err) {
      console.warn('[saveCustomUsers] Server sync error:', err.message);
      return false;
    }
  };

  const isPageAllowed = useCallback((pageKey) => {
    if (!activeUserPermissions) return false;
    // Master Admin has full access to all pages
    if (activeUserPermissions.isMaster) return true;

    // Access Control & User Management ('access') is NEVER allowed for restricted users
    if (pageKey === 'access') return false;

    // All other pages (including 'overview') require permission in allowedPages array
    const allowed = activeUserPermissions.allowedPages || [];
    return allowed.includes(pageKey) || allowed.includes('*');
  }, [activeUserPermissions]);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('ic_admin_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const toggleSidebar = () => {
    setIsSidebarCollapsed(prev => {
      const nextState = !prev;
      try {
        localStorage.setItem('ic_admin_sidebar_collapsed', String(nextState));
      } catch {}
      return nextState;
    });
  };

  const closeMobileSidebar = () => setIsMobileSidebarOpen(false);

  // Certificates state
  const [certificates, setCertificates] = useState([]);
  const [certsLoading, setCertsLoading] = useState(false);
  const [showCertForm, setShowCertForm] = useState(false);
  const [certForm, setCertForm] = useState({ recipient_name: '', recipient_email: '', program_name: '', completion_date: '', certificate_type: '' });
  const [editingCert, setEditingCert] = useState(null);
  const [editCertForm, setEditCertForm] = useState({ recipient_name: '', recipient_email: '', program_name: '', completion_date: '', certificate_type: '' });
  const [showCertSettings, setShowCertSettings] = useState(false);
  const [certLayout, setCertLayout] = useState({
    cert_name_x: 1755, cert_name_y: 900, cert_name_size: 38,
    cert_program_x: 1755, cert_program_y: 1250, cert_program_size: 22,
    cert_date_x: 1755, cert_date_y: 1580, cert_date_size: 14,
    cert_pres_x: 640, cert_pres_y: 1980, cert_pres_w: 280, cert_pres_h: 80,
    cert_vp_x: 2870, cert_vp_y: 1980, cert_vp_w: 280, cert_vp_h: 80,
    cert_qr_x: 3120, cert_qr_y: 2150, cert_qr_size: 180,
    cert_id_x: 3120, cert_id_y: 2280, cert_id_size: 10,
  });
  const [certLayoutSaving, setCertLayoutSaving] = useState(false);

  // Database Schema Status state
  const [dbStatus, setDbStatus] = useState('loading');
  const [dbSqlSchema, setDbSqlSchema] = useState('');
  const [showSqlModal, setShowSqlModal] = useState(false);
  const [certSearch, setCertSearch] = useState('');

  // CSV/Excel/PDF Import & Batch automation state
  const [parsedAttendees, setParsedAttendees] = useState([]);
  const [selectedAttendees, setSelectedAttendees] = useState({});
  const [attendeeSearch, setAttendeeSearch] = useState('');
  const [sessionForAttendance, setSessionForAttendance] = useState('');
  const [dateForAttendance, setDateForAttendance] = useState(new Date().toISOString().split('T')[0]);
  const [certTypeForAttendance, setCertTypeForAttendance] = useState('');
  const [automationLogs, setAutomationLogs] = useState([]);
  const [isProcessingBatch, setIsProcessingBatch] = useState(false);
  const [attendanceDuplicates, setAttendanceDuplicates] = useState([]);
  const [previewCert, setPreviewCert] = useState(null);
  const [previewPdfUrl, setPreviewPdfUrl] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(null);
  const previewBlobUrlRef = useRef(null);
  const [previewKey, setPreviewKey] = useState(0);
  const [pasteText, setPasteText] = useState('');
  const [importTab, setImportTab] = useState('file'); // 'file' | 'paste'

  // Search & Pagination States
  const [sessionSearch, setSessionSearch] = useState('');
  const [sessionFilter, setSessionFilter] = useState('all');
  const [sessionPage, setSessionPage] = useState(1);
  const [notifyingSessionId, setNotifyingSessionId] = useState(null);
  const [notifyModal, setNotifyModal] = useState(null);
  // notifyModal shape: { session, timing, sendAt, recipientMode, members, selectedEmails(Set), customEmailsInput, memberSearch }
  const [reminderModal, setReminderModal] = useState(null);
  // reminderModal shape: { session, attendees, minutes, sending, customMeetLink }
  const itemsPerPage = 6;

  const [blogSearch, setBlogSearch] = useState('');
  const [blogPage, setBlogPage] = useState(1);

  const [subsSearch, setSubsSearch] = useState('');
  const [subsTab, setSubsTab] = useState('applications'); // 'applications' | 'contacts'
  const [subsPage, setSubsPage] = useState(1);

  // Modal / Form states
  const [showMediaLibrary, setShowMediaLibrary] = useState(false);
  const [mediaFieldCallback, setMediaFieldCallback] = useState(null);
  
  const [editingSession, setEditingSession] = useState(null);
  const [editingBlog, setEditingBlog] = useState(null);
  const [editingMember, setEditingMember] = useState(null);

  // Form Fields
  const [sessionForm, setSessionForm] = useState({ title: '', presenter: '', scheduled_at: '', time: '', format: '', summary: '', status: 'upcoming', photo: '', takeaways: [], registration_link: '', google_meet_link: '', notify_members: true, notify_timing: 'immediate', notify_send_at: '', reminder_10m_enabled: true, reminder_10m_minutes: 10, reminder_10m_audience: 'all' });
  const [blogForm, setBlogForm] = useState({ title: '', published_at: '', author: '', excerpt: '', content: '', cover_image: '' });
  const [memberForm, setMemberForm] = useState({ name: '', role: '', bio: '', photo: '', skills: [], is_visible: true });

  // Pillars & Geographic Model State
  const [pillarItems, setPillarItems] = useState(() => (home.pillars?.items || []));
  const [pillarTitle, setPillarTitle] = useState(() => (home.pillars?.title || 'Pillars of Intellect Circle'));
  const [geoLevels, setGeoLevels] = useState(() => (home.geographicModel?.levels || []));
  const [geoTitle, setGeoTitle] = useState(() => (home.geographicModel?.title || 'Geographic Model'));
  const [geoDescription, setGeoDescription] = useState(() => (home.geographicModel?.description || ''));

  // Sync pillar/geo state if `data` is refreshed externally (e.g. after a full page refresh or refreshData call)
  useEffect(() => {
    setPillarItems(data.home?.pillars?.items || []);
    setPillarTitle(data.home?.pillars?.title || 'Pillars of Intellect Circle');
    setGeoLevels(data.home?.geographicModel?.levels || []);
    setGeoTitle(data.home?.geographicModel?.title || 'Geographic Model');
    setGeoDescription(data.home?.geographicModel?.description || '');
  }, [data]);


  // What Is Intellect Circle? Columns State
  const [teaserColumns, setTeaserColumns] = useState(() => (home.aboutTeaser?.columns || [
    { title: 'What We Do', description: '' },
    { title: 'How We Meet', description: '' },
    { title: 'Why It Matters', description: '' }
  ]));

  // How It Works Steps State
  const [howStepsItems, setHowStepsItems] = useState(() => (home.howItWorks?.steps || []));

  // About Page — Founder Story State
  const [founderStoryTitle, setFounderStoryTitle] = useState(() => (about.founderStory?.title || 'How it Started'));
  const [founderStoryText, setFounderStoryText] = useState(() => (about.founderStory?.text || ''));

  // About Page — What Makes Us Different State
  const [differencesItems, setDifferencesItems] = useState(() => (about.differences || [
    { title: 'Strict Time Limits', description: '60 minutes, zero filler. Every second of our sessions is optimized for learning.' },
    { title: 'Diverse Domains', description: '' },
    { title: 'Selective Peer Network', description: '' },
    { title: 'No Passive Listeners', description: '' }
  ]));

  // Notifications / Login
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [notification, setNotification] = useState(null);
  const [loading, setLoading] = useState(false);

  const triggerNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // Check Supabase session
  useEffect(() => {
    const checkSession = async () => {
      if (isSupabaseConfigured()) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          setToken(session.access_token);
          setUserEmail(session.user.email);
          if (!isLoggedIn) onLogin();
        }

        // Listen for changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
          if (session) {
            setToken(session.access_token);
            setUserEmail(session.user.email);
            if (!isLoggedIn) onLogin();
          } else {
            // Only log out if current session is NOT a restricted custom user session
            const isCustomUser = activeUserPermissions && !activeUserPermissions.isMaster;
            if (!isCustomUser) {
              setToken(null);
              setUserEmail('');
              if (isLoggedIn) onLogout();
            }
          }
        });

        return () => subscription.unsubscribe();
      }
    };
    checkSession();
  }, [isLoggedIn, activeUserPermissions]);

  // Fetch restricted users on mount & keep active user permissions fresh
  useEffect(() => {
    const fetchRestrictedUsers = async () => {
      try {
        const res = await fetch('/api/restricted-users');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.users) && data.users.length > 0) {
            setCustomUsers(data.users);
            try {
              localStorage.setItem('ic_admin_custom_users', JSON.stringify(data.users));
            } catch {}

            // Keep activeUserPermissions in sync if logged in as a restricted user
            const storedPerms = localStorage.getItem('ic_admin_active_user_perms');
            if (storedPerms) {
              try {
                const parsedPerms = JSON.parse(storedPerms);
                if (parsedPerms && !parsedPerms.isMaster && parsedPerms.userEmail) {
                  const match = data.users.find(u => u.email?.toLowerCase().trim() === parsedPerms.userEmail.toLowerCase().trim());
                  if (match) {
                    const freshPerms = {
                      isMaster: false,
                      allowedPages: match.allowedPages || [],
                      userEmail: match.email,
                      name: match.name
                    };
                    setActiveUserPermissions(freshPerms);
                    localStorage.setItem('ic_admin_active_user_perms', JSON.stringify(freshPerms));
                  }
                }
              } catch {}
            }
          }
        }
      } catch (err) {
        console.warn('Failed to load restricted users from API:', err);
      }
    };
    fetchRestrictedUsers();
  }, []);

  // Auto switch tab if current activeTab becomes disallowed for a restricted user
  useEffect(() => {
    if (!activeUserPermissions || activeUserPermissions.isMaster) return;
    if (!isPageAllowed(activeTab)) {
      const allowed = activeUserPermissions.allowedPages || [];
      const firstValid = allowed.find(p => p !== 'access' && p !== '*') || 'blog';
      setActiveTab(firstValid);
    }
  }, [activeUserPermissions, activeTab, isPageAllowed]);

  // Fetch live submissions & logs on login/tab switch
  const fetchSubmissionsAndLogs = async () => {
    setSubsLoading(true);
    try {
      const response = await fetch('/api/get-data');
      if (response.ok) {
        const freshData = await response.json();
        if (freshData && freshData.submissions) {
          setSubmissions(freshData.submissions);
        }
        if (refreshData) refreshData(freshData);
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
      setSubmissions(data.submissions || { applications: [], contacts: [] });
    } finally {
      setSubsLoading(false);
    }

    // Fetch activity logs
    if (isLoggedIn) {
      setLogsLoading(true);
      try {
        const response = await fetch('/api/activity-log', {
          headers: { ...(token && { 'Authorization': `Bearer ${token}` }) }
        });
        if (response.ok) {
          const logs = await response.json();
          setActivityLogs(logs || []);
        }
      } catch (err) {
        console.error('Failed to load logs:', err);
      } finally {
        setLogsLoading(false);
      }
    }

    // Fetch analytics
    setAnalyticsLoading(true);
    try {
      const aRes = await fetch('/api/analytics');
      if (aRes.ok) {
        const aData = await aRes.json();
        setAnalyticsData(aData);
      }
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  useEffect(() => {
    if (isLoggedIn) {
      fetchSubmissionsAndLogs();
    }
  }, [isLoggedIn, activeTab, token]);

  // Authenticate Login
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoading(true);

    const inputEmail = loginEmail.trim().toLowerCase();
    const inputPass = loginPassword.trim();

    if (!inputEmail || !inputPass) {
      setLoginError('Please enter both email and password.');
      setLoading(false);
      return;
    }

    // 1. Gather all custom/restricted users from all sources
    let allCustomUsers = [];

    // Local state & localStorage
    try {
      if (Array.isArray(customUsers)) allCustomUsers.push(...customUsers);
      const stored = localStorage.getItem('ic_admin_custom_users');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) allCustomUsers.push(...parsed);
      }
    } catch {}

    // API fetch
    try {
      const resp = await fetch('/api/restricted-users');
      if (resp.ok) {
        const json = await resp.json();
        if (Array.isArray(json.users) && json.users.length > 0) {
          allCustomUsers.push(...json.users);
          setCustomUsers(json.users);
          try {
            localStorage.setItem('ic_admin_custom_users', JSON.stringify(json.users));
          } catch {}
        }
      }
    } catch (fetchErr) {
      console.warn('[Login] Could not fetch server-side users:', fetchErr.message);
    }

    // Direct Supabase query fallback
    if (isSupabaseConfigured()) {
      try {
        const { data: supaUsers } = await supabase.from('restricted_users').select('*');
        if (supaUsers && Array.isArray(supaUsers) && supaUsers.length > 0) {
          const mapped = supaUsers.map(r => ({
            id: r.id,
            email: r.email,
            password: r.password,
            name: r.name,
            allowedPages: r.allowed_pages || []
          }));
          allCustomUsers.push(...mapped);
        }
      } catch (sbErr) {
        console.warn('[Login] Supabase direct check failed:', sbErr);
      }
    }

    // Deduplicate by email case-insensitively
    const userMap = new Map();
    allCustomUsers.forEach(u => {
      if (u && u.email) {
        userMap.set(u.email.trim().toLowerCase(), u);
      }
    });
    const uniqueUsers = Array.from(userMap.values());

    // Check if input email belongs to a restricted user
    const existingRestrictedUser = uniqueUsers.find(u =>
      u.email?.trim().toLowerCase() === inputEmail
    );

    if (existingRestrictedUser) {
      if (existingRestrictedUser.password?.trim() === inputPass) {
        const perms = {
          isMaster: false,
          allowedPages: existingRestrictedUser.allowedPages || [],
          userEmail: existingRestrictedUser.email,
          name: existingRestrictedUser.name
        };
        setToken('custom-token-' + existingRestrictedUser.id);
        setUserEmail(existingRestrictedUser.email);
        setActiveUserPermissions(perms);
        try {
          localStorage.setItem('ic_admin_active_user_perms', JSON.stringify(perms));
        } catch {}
        onLogin();
        const allowedList = existingRestrictedUser.allowedPages || [];
        const firstAllowed = allowedList.includes('overview') 
          ? 'overview' 
          : (allowedList.find(p => p !== 'access') || 'blog');
        setActiveTab(firstAllowed);
        triggerNotification(`Signed in as ${existingRestrictedUser.name || existingRestrictedUser.email} (Restricted Access).`, 'success');
        setLoading(false);
        return;
      } else {
        setLoginError('Invalid email or password.');
        setLoading(false);
        return;
      }
    }

    // 2. Production Mode: Auth with Supabase
    if (isSupabaseConfigured()) {
      try {
        const { data: authData, error } = await supabase.auth.signInWithPassword({
          email: loginEmail,
          password: loginPassword
        });

        if (error) {
          setLoginError(error.message);
        } else {
          const perms = { isMaster: true, allowedPages: ['*'] };
          setActiveUserPermissions(perms);
          try {
            localStorage.setItem('ic_admin_active_user_perms', JSON.stringify(perms));
          } catch {}
          setToken(authData.session.access_token);
          setUserEmail(authData.user.email);
          onLogin();
          triggerNotification('Logged in successfully through Supabase Auth.', 'success');
          fetch('/api/activity-log', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authData.session.access_token}` },
            body: JSON.stringify({ action: 'Admin Login', details: `Signed in via Supabase Auth as ${authData.user.email}` })
          }).catch(() => {});
        }
      } catch (err) {
        setLoginError('Authentication connection error.');
      } finally {
        setLoading(false);
      }
    } else {
      // 3. Fallback Development Login
      try {
        const res = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: loginEmail, password: loginPassword })
        });

        if (res.ok) {
          const result = await res.json();
          const perms = { isMaster: true, allowedPages: ['*'] };
          setActiveUserPermissions(perms);
          try {
            localStorage.setItem('ic_admin_active_user_perms', JSON.stringify(perms));
          } catch {}
          setToken(result.session.access_token);
          setUserEmail(result.user.email);
          onLogin();
          triggerNotification('Logged in as Master Administrator.', 'success');
          fetch('/api/activity-log', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${result.session.access_token}` },
            body: JSON.stringify({ action: 'Admin Login', details: `Signed in as Master Admin ${result.user.email}` })
          }).catch(() => {});
        } else {
          const errData = await res.json();
          setLoginError(errData.error || 'Invalid email or password.');
        }
      } catch (err) {
        setLoginError('Local development authentication error.');
      } finally {
        setLoading(false);
      }
    }
  };



  // Sign out
  const handleLogoutClick = async () => {
    // Log the logout before clearing the token
    if (token) {
      fetch('/api/activity-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ action: 'Admin Logout', details: `Signed out as ${userEmail}` })
      }).catch(() => {});
    }
    if (isSupabaseConfigured()) {
      await supabase.auth.signOut().catch(() => {});
    }
    try {
      localStorage.removeItem('ic_admin_active_user_perms');
    } catch {}
    setToken(null);
    setUserEmail('');
    setActiveUserPermissions({ isMaster: true, allowedPages: ['*'] });
    onLogout();
    triggerNotification('Signed out successfully.');
  };

  // Reusable Media Library Selector
  const triggerMediaPicker = (callback) => {
    setMediaFieldCallback(() => callback);
    setShowMediaLibrary(true);
  };

  const handleMediaSelect = (url) => {
    if (mediaFieldCallback) {
      mediaFieldCallback(url);
    }
    setShowMediaLibrary(false);
    setMediaFieldCallback(null);
  };

  // Settings Save
  const handleCopySave = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);

    // Helper: return form value only if the field was actually rendered in the DOM
    const get = (name, fallback) => {
      const val = fd.get(name);
      return val !== null ? val : fallback;
    };

    const existingHero = data.home?.hero || {};
    const existingCta = data.home?.ctaSection || {};
    const existingAbout = data.home?.aboutTeaser || {};
    const existingAboutPage = data.about || {};

    const updated = {
      ...data,
      home: {
        ...data.home,
        hero: {
          headline:     get('homeHeadline',  existingHero.headline    || 'Intellect Circle'),
          tagline:      get('homeTagline',   existingHero.tagline     || 'A structured learning community for young intellects.'),
          description:  get('homeDescription', existingHero.description || 'Gathering bi-weekly to share expertise, challenge perspectives, and build deep intellectual connections.'),
          ctaApplyLabel: get('ctaApplyLabel', existingHero.ctaApplyLabel || 'Apply to Join'),
          ctaLearnLabel: get('ctaLearnLabel', existingHero.ctaLearnLabel || 'Learn More')
        },
        ctaSection: {
          headline:    get('ctaHeadline',    existingCta.headline    || 'Ready to expand your intellectual horizons?'),
          subheadline: get('ctaSubheadline', existingCta.subheadline || 'Applications are open for our upcoming cohort.'),
          buttonLabel: get('ctaButtonLabel', existingCta.buttonLabel || 'Apply for Membership')
        },
        aboutTeaser: {
          title:    get('aboutTeaserTitle',    existingAbout.title    || ''),
          subtitle: get('aboutTeaserSubtitle', existingAbout.subtitle || ''),
          columns:  teaserColumns
        },
        howItWorks: {
          title: 'How It Works',
          steps: howStepsItems
        },
        // Pillars & Geographic Model — use current React state (controlled by the UI)
        pillars: {
          title: pillarTitle,
          items: pillarItems
        },
        geographicModel: {
          title: geoTitle,
          description: geoDescription,
          levels: geoLevels
        },
        collaborations:   data.home?.collaborations   || { title: 'Collaborations & Networks', partners: [] }
      },
      about: {
        ...existingAboutPage,
        founderStory: {
          title: founderStoryTitle,
          text:  founderStoryText
        },
        differences: differencesItems
      }
    };

    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify(updated)
      });

      if (response.ok) {
        saveDatabase(updated);
        triggerNotification('Page content saved successfully.');
      } else {
        const errJson = await response.json().catch(() => ({}));
        triggerNotification(errJson.error || 'Failed to save settings.', 'error');
      }
    } catch (err) {
      triggerNotification(`API connection error: ${err.message}`, 'error');
    }
  };

  // Stats / Metrics Save
  const handleStatsSave = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const newStats = [
      { id: 'members', label: fd.get('statMembersLabel'), value: fd.get('statMembersVal') },
      { id: 'sessions', label: fd.get('statSessionsLabel'), value: fd.get('statSessionsVal') },
      { id: 'topics', label: fd.get('statTopicsLabel'), value: fd.get('statTopicsVal') },
      { id: 'cities', label: fd.get('statCitiesLabel'), value: fd.get('statCitiesVal') }
    ];
    const updated = {
      ...data,
      home: {
        ...data.home,
        stats: newStats
      }
    };

    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify({ home: { stats: newStats } })
      });

      if (response.ok) {
        saveDatabase(updated);
        triggerNotification('Statistics saved successfully.');
      } else {
        triggerNotification('Failed to save statistics.', 'error');
      }
    } catch (err) {
      triggerNotification('API connection error.', 'error');
    }
  };

  // Contacts / Socials Save
  const handleContactSave = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const updated = {
      ...data,
      contact: {
        email: fd.get('email'),
        whatsapp: fd.get('whatsapp'),
        address: fd.get('address'),
        instagram: fd.get('instagram'),
        linkedin: fd.get('linkedin'),
        facebook: fd.get('facebook'),
        twitter: fd.get('twitter')
      }
    };

    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify(updated)
      });

      if (response.ok) {
        saveDatabase(updated);
        triggerNotification('Contact details and social links updated.');
      } else {
        triggerNotification('Failed to save settings.', 'error');
      }
    } catch (err) {
      triggerNotification('API connection error.', 'error');
    }
  };

  // SEO Save
  const handleSEOSave = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const updatedSeo = { ...seo };
    
    // Loop pages keys
    ['home', 'about', 'sessions', 'team', 'apply', 'contact'].forEach(p => {
      updatedSeo[p] = {
        title: fd.get(`seo_${p}_title`),
        description: fd.get(`seo_${p}_desc`),
        keywords: fd.get(`seo_${p}_keywords`),
        ogImage: fd.get(`seo_${p}_og`),
        favicon: fd.get(`seo_${p}_fav`),
        canonicalUrl: fd.get(`seo_${p}_canon`)
      };
    });

    const updated = { ...data, seo: updatedSeo };

    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify(updated)
      });

      if (response.ok) {
        saveDatabase(updated);
        triggerNotification('SEO Settings updated successfully.');
      } else {
        triggerNotification('Failed to save SEO config.', 'error');
      }
    } catch (err) {
      triggerNotification('API connection error.', 'error');
    }
  };

  // Systems / Keys Save
  const handleSystemSave = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const updated = {
      ...data,
      admin: {
        ...admin,
        web3formsKey: fd.get('web3formsKey'),
        authorizedSignatureUrl: fd.get('authorizedSignatureUrl') || admin.authorizedSignatureUrl || '',
        presidentName: fd.get('presidentName') || admin.presidentName || 'Ahmad Yasin',
        presidentTitle: fd.get('presidentTitle') || admin.presidentTitle || 'President, Intellect Circle',
        presidentSignatureUrl: fd.get('presidentSignatureUrl') || admin.presidentSignatureUrl || '',
        vicePresidentName: fd.get('vicePresidentName') || admin.vicePresidentName || 'Zainab Shah',
        vicePresidentTitle: fd.get('vicePresidentTitle') || admin.vicePresidentTitle || 'Vice President, Intellect Circle',
        vicePresidentSignatureUrl: fd.get('vicePresidentSignatureUrl') || admin.vicePresidentSignatureUrl || '',
        promotionNotice: fd.get('promotionNotice') || admin.promotionNotice || '',
        promotionNoticeEnabled: fd.get('promotionNoticeEnabled') === 'true'
      }
    };

    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify(updated)
      });

      if (response.ok) {
        saveDatabase(updated);
        triggerNotification('System configurations updated successfully.');
      } else {
        triggerNotification('Failed to save configuration.', 'error');
      }
    } catch (err) {
      triggerNotification('API connection error.', 'error');
    }
  };

  // Upload handlers for signatures
  const handlePresidentSignatureUpload = (e) => {
    const file = e.target.files[0];
    handleFileUpload(file, async (url) => {
      // Update hidden input if present (Settings tab form)
      const sigInput = document.querySelector('input[name="presidentSignatureUrl"]');
      if (sigInput) sigInput.value = url;
      // Directly save to DB
      try {
        await fetch('/api/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(token && { 'Authorization': `Bearer ${token}` }) },
          body: JSON.stringify({ admin: { presidentSignatureUrl: url } })
        });
        triggerNotification('President signature uploaded and saved!', 'success');
        if (refreshData) refreshData();
      } catch (err) {
        triggerNotification('Upload succeeded but save failed. Please save settings manually.', 'error');
      }
    });
  };

  const handleVicePresidentSignatureUpload = (e) => {
    const file = e.target.files[0];
    handleFileUpload(file, async (url) => {
      const sigInput = document.querySelector('input[name="vicePresidentSignatureUrl"]');
      if (sigInput) sigInput.value = url;
      try {
        await fetch('/api/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(token && { 'Authorization': `Bearer ${token}` }) },
          body: JSON.stringify({ admin: { vicePresidentSignatureUrl: url } })
        });
        triggerNotification('Vice President signature uploaded and saved!', 'success');
        if (refreshData) refreshData();
      } catch (err) {
        triggerNotification('Upload succeeded but save failed. Please save settings manually.', 'error');
      }
    });
  };

  // Signature upload handler (legacy fallback)
  const handleSignatureUpload = (e) => {
    const file = e.target.files[0];
    handleFileUpload(file, (url) => {
      const sigInput = document.querySelector('input[name="authorizedSignatureUrl"]');
      if (sigInput) sigInput.value = url;
    });
  };

  // === Database Health Check ===
  const fetchDbStatus = async () => {
    try {
      const res = await fetch('/api/setup-db', {
        headers: { ...(token && { 'Authorization': `Bearer ${token}` }) }
      });
      if (res.ok) {
        const d = await res.json();
        setDbStatus(d.status);
        setDbSqlSchema(d.sqlSchema || '');
      }
    } catch (e) {
      console.error('Failed to fetch DB schema status:', e);
      setDbStatus('error');
    }
  };

  const handleRunAutoSetup = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/setup-db', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        }
      });
      const d = await res.json();
      if (d.success) {
        triggerNotification(d.message);
        fetchDbStatus();
        fetchCertificates();
      } else {
        triggerNotification(d.error || 'Failed to auto-configure.', 'error');
      }
    } catch (e) {
      triggerNotification('Connection failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // === Universal Attendance Import (CSV / Excel / PDF / Paste) ===

  /**
   * Core deduplication & normalization shared by all import methods.
   * Accepts an array of { name, email } raw objects.
   */
  const processAttendeeRows = (rows) => {
    const results = [];
    const dupes = [];
    const seenEmails = new Set();

    rows.forEach(({ name: rawName, email: rawEmail }) => {
      const email = rawEmail.trim().toLowerCase();
      let name = (rawName || '').trim();
      if (!name || name.toLowerCase() === email.toLowerCase()) {
        name = email.split('@')[0].replace(/[._-]/g, ' ');
      }
      name = name.replace(/\b\w/g, c => c.toUpperCase());

      const record = {
        id: `att-${Date.now()}-${Math.random().toString(36).slice(-4)}`,
        name,
        email,
        status: 'ready'
      };

      if (seenEmails.has(email)) {
        dupes.push(record);
      } else {
        seenEmails.add(email);
        results.push(record);
      }
    });

    setParsedAttendees(results);
    setAttendanceDuplicates(dupes);
    const sel = {};
    results.forEach(r => { sel[r.id] = true; });
    setSelectedAttendees(sel);
    triggerNotification(`Imported ${results.length} attendees. ${dupes.length} duplicates skipped.`);
  };

  /**
   * Intelligent name+email extractor from any plain text.
   * Handles: "Name <email>", "Name, email", "Name\temail", email-only lines,
   * table-like structures from PDF/copied spreadsheets.
   */
  const extractAttendeesFromText = (text) => {
    const EMAIL_RE = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
    const rows = [];

    // Strategy 1: "Full Name <email@domain.com>" or "Name (email)"
    const angleBracket = /([A-Za-z][^<\n(]{1,60}?)\s*[<(]([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})[>)]/g;
    let m;
    const foundByAngle = new Set();
    while ((m = angleBracket.exec(text)) !== null) {
      const name = m[1].trim().replace(/[,;]+$/, '');
      const email = m[2].toLowerCase();
      if (name && email) {
        rows.push({ name, email });
        foundByAngle.add(email);
      }
    }

    // Strategy 2: line-by-line — find email in line and infer name from rest
    const lines = text.split(/\r?\n/);
    const nameHeaderVariants = [
      'name', 'full name', 'fullname', 'participant name', 'participantname',
      'student name', 'studentname', 'recipient name', 'recipientname',
      'attendee name', 'attendeename', 'first name', 'firstname',
      'member name', 'membername', 'person', 'person name', 'email', 'e-mail'
    ];

    const parseLine = (line) =>
      line.split(/(?:,|\t|\s{2,})(?=(?:(?:[^"]*"){2})*[^"]*$)/)
          .map(col => col.replace(/^"|"$/g, '').trim())
          .filter(Boolean);

    // Detect header row
    const firstLineCols = parseLine(lines[0] || '');
    let nameColIdx = -1;
    let startRow = 0;
    const hasHeader = firstLineCols.some(col => nameHeaderVariants.includes(col.toLowerCase()));
    if (hasHeader) {
      startRow = 1;
      nameColIdx = firstLineCols.findIndex(col =>
        ['name', 'full name', 'fullname', 'participant name', 'student name',
         'recipient name', 'attendee name', 'first name', 'member name', 'person'].includes(col.toLowerCase())
      );
    }

    for (let i = startRow; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const emailMatches = line.match(EMAIL_RE);
      if (!emailMatches) continue;
      const email = emailMatches[0].toLowerCase();
      if (foundByAngle.has(email)) continue; // already captured

      const cols = parseLine(line);
      const emailColIdx = cols.findIndex(col => col.toLowerCase() === email);

      let name = '';
      if (nameColIdx !== -1 && nameColIdx < cols.length && nameColIdx !== emailColIdx) {
        name = cols[nameColIdx];
      } else {
        // Pick first non-email, non-numeric column
        for (let c = 0; c < cols.length; c++) {
          const col = cols[c];
          if (c !== emailColIdx && col && !/^[\d:.\-/]+$/.test(col) && !EMAIL_RE.test(col)) {
            name = col;
            break;
          }
        }
      }

      rows.push({ name, email });
    }

    return rows;
  };

  /**
   * CSV parser — handles quoted fields with embedded commas.
   */
  const parseCSVText = (text) => {
    const parseLine = (line) =>
      line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(col => col.replace(/^"|"$/g, '').trim());

    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (lines.length === 0) return [];

    const nameHeaderVariants = [
      'name', 'full name', 'fullname', 'participant name', 'participantname',
      'student name', 'studentname', 'recipient name', 'recipientname',
      'attendee name', 'attendeename', 'first name', 'firstname',
      'member name', 'membername', 'person', 'person name'
    ];

    const firstCols = parseLine(lines[0]);
    const hasHeader = firstCols.some(col =>
      nameHeaderVariants.includes(col.toLowerCase()) ||
      /^(email|e-mail|email\s*address)$/i.test(col)
    );

    let nameColIdx = -1;
    let startRow = 0;
    if (hasHeader) {
      startRow = 1;
      nameColIdx = firstCols.findIndex(col => nameHeaderVariants.includes(col.toLowerCase()));
    }

    const rows = [];
    for (let i = startRow; i < lines.length; i++) {
      const cols = parseLine(lines[i]);
      const emailIdx = cols.findIndex(col => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(col));
      if (emailIdx === -1) continue;
      const email = cols[emailIdx];
      let name = '';
      if (nameColIdx !== -1 && nameColIdx < cols.length) {
        name = cols[nameColIdx];
      } else {
        for (let c = 0; c < cols.length; c++) {
          if (c !== emailIdx && cols[c]) { name = cols[c]; break; }
        }
      }
      rows.push({ name, email });
    }
    return rows;
  };

  /**
   * Universal file upload handler — routes to CSV, Excel, or PDF parser.
   */
  const handleAttendanceImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const ext = file.name.split('.').pop().toLowerCase();
    const isExcel = ext === 'xlsx' || ext === 'xls';
    const isPDF   = ext === 'pdf';

    if (isExcel) {
      // --- Excel via SheetJS (xlsx) ---
      try {
        const XLSX = await import('xlsx');
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const jsonRows = XLSX.utils.sheet_to_json(ws, { defval: '' });

        if (jsonRows.length === 0) {
          triggerNotification('Excel file appears empty or has no parseable rows.', 'error');
          return;
        }

        // Auto-detect columns: find the key that looks like a name and email
        const sampleKeys = Object.keys(jsonRows[0] || {});
        const emailKey = sampleKeys.find(k => /email/i.test(k)) ||
          sampleKeys.find(k => String(jsonRows[0][k]).includes('@'));
        const nameKey  = sampleKeys.find(k =>
          /name|participant|student|attendee|recipient|person/i.test(k) && k !== emailKey
        ) || sampleKeys.find(k => k !== emailKey);

        const rows = jsonRows
          .map(r => {
            // Find email in any cell of the row if no explicit emailKey column
            let email = emailKey ? String(r[emailKey] || '') : '';
            let name  = nameKey  ? String(r[nameKey]  || '') : '';
            if (!email) {
              // Scan all cells for an email pattern
              for (const v of Object.values(r)) {
                if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim())) {
                  email = String(v).trim();
                  break;
                }
              }
            }
            return { name, email };
          })
          .filter(r => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email));

        processAttendeeRows(rows);
      } catch (err) {
        console.error('Excel parse error:', err);
        triggerNotification('Failed to parse Excel file. Make sure it is a valid .xlsx / .xls file.', 'error');
      }
      return;
    }

    if (isPDF) {
      // --- PDF via pdfjs-dist (browser-compatible) ---
      try {
        const pdfjsLib = await import('pdfjs-dist/build/pdf.mjs');
        // Use a CDN-hosted worker to avoid Vite worker bundling complexity
        pdfjsLib.GlobalWorkerOptions.workerSrc =
          `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

        const buffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
        let fullText = '';
        for (let p = 1; p <= pdf.numPages; p++) {
          const page = await pdf.getPage(p);
          const content = await page.getTextContent();
          fullText += content.items.map(item => item.str).join(' ') + '\n';
        }

        const rows = extractAttendeesFromText(fullText);
        if (rows.length === 0) {
          triggerNotification('No email addresses found in the PDF. It may be a scanned/image PDF.', 'error');
          return;
        }
        processAttendeeRows(rows);
      } catch (err) {
        console.error('PDF parse error:', err);
        triggerNotification('Failed to extract text from PDF. Scanned/image PDFs are not supported.', 'error');
      }
      return;
    }

    // --- CSV / plain text fallback ---
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target.result;
      const rows = parseCSVText(text);
      if (rows.length === 0) {
        triggerNotification('No valid email entries found in the CSV.', 'error');
        return;
      }
      processAttendeeRows(rows);
    };
    reader.readAsText(file);
  };

  /**
   * Paste / free-text import handler.
   */
  const handlePasteImport = () => {
    if (!pasteText.trim()) {
      triggerNotification('Please paste some text first.', 'error');
      return;
    }
    const rows = extractAttendeesFromText(pasteText);
    if (rows.length === 0) {
      triggerNotification('Could not find any email addresses in the pasted text.', 'error');
      return;
    }
    processAttendeeRows(rows);
    setPasteText('');
  };

  const handleBatchIssue = async () => {
    const selectedIds = Object.keys(selectedAttendees).filter(id => selectedAttendees[id]);
    if (selectedIds.length === 0) {
      triggerNotification('No attendees selected.', 'error');
      return;
    }
    if (!sessionForAttendance) {
      triggerNotification('Please select the program/session.', 'error');
      return;
    }
    if (!certTypeForAttendance) {
      triggerNotification('Please select a certificate type.', 'error');
      return;
    }

    setIsProcessingBatch(true);
    setAutomationLogs([`Starting batch processing of ${selectedIds.length} certificates...`]);

    for (let id of selectedIds) {
      const attendee = parsedAttendees.find(a => a.id === id);
      if (!attendee) continue;

      setParsedAttendees(prev => prev.map(a => a.id === id ? { ...a, status: 'processing' } : a));

      try {
        const res = await fetch('/api/certificates', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token && { 'Authorization': `Bearer ${token}` })
          },
          body: JSON.stringify({
            recipient_name: attendee.name,
            recipient_email: attendee.email,
            program_name: sessionForAttendance,
            completion_date: dateForAttendance,
            certificate_type: certTypeForAttendance,
            is_paid: false,
            price: 0.00,
            payment_status: 'free'
          })
        });

        const d = await res.json();
        if (d.success) {
          setParsedAttendees(prev => prev.map(a => a.id === id ? { ...a, status: 'success' } : a));
          setAutomationLogs(logs => [...logs, `✓ Emailed & Issued to ${attendee.name} (${d.data.id})`]);
        } else {
          setParsedAttendees(prev => prev.map(a => a.id === id ? { ...a, status: 'failed' } : a));
          setAutomationLogs(logs => [...logs, `✗ Failed for ${attendee.name}: ${d.error || 'Server error'}`]);
        }
      } catch (err) {
        setParsedAttendees(prev => prev.map(a => a.id === id ? { ...a, status: 'failed' } : a));
        setAutomationLogs(logs => [...logs, `✗ Failed for ${attendee.name}: ${err.message}`]);
      }
    }

    setIsProcessingBatch(false);
    setAutomationLogs(logs => [...logs, `Batch complete!`]);
    fetchCertificates();
    triggerNotification('Batch certificate processing finished.');
  };

  // === Certificate Handlers ===
  const fetchCertificates = async () => {
    setCertsLoading(true);
    try {
      const res = await fetch('/api/certificates', {
        headers: { ...(token && { 'Authorization': `Bearer ${token}` }) }
      });
      if (res.ok) {
        const certs = await res.json();
        setCertificates(certs || []);
      }
    } catch (err) {
      console.error('Failed to fetch certificates:', err);
    } finally {
      setCertsLoading(false);
    }
  };

  useEffect(() => {
    if (isLoggedIn && activeTab === 'certificates') {
      fetchCertificates();
      fetchDbStatus();
    }
  }, [isLoggedIn, activeTab]);

  // Hydrate certLayout from database (admin = site_settings row)
  useEffect(() => {
    const layoutKeys = [
      'cert_name_x', 'cert_name_y', 'cert_name_size',
      'cert_program_x', 'cert_program_y', 'cert_program_size',
      'cert_date_x', 'cert_date_y', 'cert_date_size',
      'cert_pres_x', 'cert_pres_y', 'cert_pres_w', 'cert_pres_h',
      'cert_vp_x', 'cert_vp_y', 'cert_vp_w', 'cert_vp_h',
      'cert_qr_x', 'cert_qr_y', 'cert_qr_size',
      'cert_id_x', 'cert_id_y', 'cert_id_size',
    ];
    const fromDb = {};
    let found = false;
    for (const k of layoutKeys) {
      if (admin[k] !== undefined && admin[k] !== null) {
        fromDb[k] = Number(admin[k]);
        found = true;
      }
    }
    if (found) setCertLayout(prev => ({ ...prev, ...fromDb }));
  }, [admin]);

  // Save certificate layout coordinates to Supabase via settings API
  const saveCertLayout = async () => {
    setCertLayoutSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify({ admin: { ...certLayout } })
      });
      if (res.ok) {
        triggerNotification('Certificate layout saved successfully!', 'success');
        if (refreshData) refreshData();
        // Bump preview key so any open preview re-fetches with the new layout
        setPreviewKey(k => k + 1);
      } else {
        triggerNotification('Failed to save layout settings.', 'error');
      }
    } catch (err) {
      triggerNotification('Error saving layout: ' + err.message, 'error');
    }
    setCertLayoutSaving(false);
  };

  const handleResetLayout = () => {
    const defaultLayout = {
      cert_name_x: 1755, cert_name_y: 900, cert_name_size: 38,
      cert_program_x: 1755, cert_program_y: 1250, cert_program_size: 22,
      cert_date_x: 1755, cert_date_y: 1580, cert_date_size: 14,
      cert_pres_x: 640, cert_pres_y: 1980, cert_pres_w: 280, cert_pres_h: 80,
      cert_vp_x: 2870, cert_vp_y: 1980, cert_vp_w: 280, cert_vp_h: 80,
      cert_qr_x: 3120, cert_qr_y: 2150, cert_qr_size: 180,
      cert_id_x: 3120, cert_id_y: 2280, cert_id_size: 10,
    };
    setCertLayout(defaultLayout);
    triggerNotification('Layout values reset to defaults. Click Save to persist.', 'success');
  };

  const buildCertPdfUrl = useCallback((cert, { inline = false } = {}) => {
    const params = new URLSearchParams({ action: 'download-pdf' });
    if (inline) params.set('inline', 'true');

    if (cert._temp || !cert.id) {
      params.set('temp', 'true');
      params.set('id', cert.id || 'IC-PREVIEW');
      params.set('recipient_name', cert.recipient_name || 'Sample Recipient');
      params.set('program_name', cert.program_name || 'Sample Program');
      params.set('completion_date', cert.completion_date || new Date().toISOString().split('T')[0]);
      if (cert.certificate_type) params.set('certificate_type', cert.certificate_type);
    } else {
      params.set('id', cert.id);
      if (cert.certificate_type) params.set('certificate_type', cert.certificate_type);
    }

    return `/api/certificates?${params.toString()}`;
  }, []);

  const handleCertDownload = useCallback(async (cert) => {
    try {
      const res = await fetch(buildCertPdfUrl(cert, { inline: false }));
      if (!res.ok) throw new Error('Failed to generate PDF');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `certificate_${cert.id || 'preview'}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      triggerNotification('Failed to download certificate PDF.', 'error');
    }
  }, [buildCertPdfUrl]);

  useEffect(() => {
    if (!previewCert) {
      if (previewBlobUrlRef.current) {
        URL.revokeObjectURL(previewBlobUrlRef.current);
        previewBlobUrlRef.current = null;
      }
      setPreviewPdfUrl(null);
      setPreviewLoading(false);
      setPreviewError(null);
      return;
    }

    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(null);
    setPreviewPdfUrl(null);

    fetch(buildCertPdfUrl(previewCert, { inline: true }))
      .then(async (res) => {
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || 'Failed to load certificate preview');
        }
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        if (previewBlobUrlRef.current) URL.revokeObjectURL(previewBlobUrlRef.current);
        const blobUrl = URL.createObjectURL(blob);
        previewBlobUrlRef.current = blobUrl;
        setPreviewPdfUrl(blobUrl);
        setPreviewLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setPreviewError(err.message);
        setPreviewLoading(false);
      });

    return () => { cancelled = true; };
  }, [previewCert, buildCertPdfUrl, previewKey]);

  const handleCertCreate = async (e) => {
    e.preventDefault();
    if (!certForm.program_name || !certForm.completion_date || !certForm.certificate_type) {
      triggerNotification('Program name, completion date, and certificate type are required.', 'error');
      return;
    }
    setLoading(true);
    try {
      const cleanName = certForm.recipient_name.trim() || null;
      const cleanEmail = certForm.recipient_email.trim() || null;
      const res = await fetch('/api/certificates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify({
          recipient_name: cleanName,
          recipient_email: cleanEmail,
          program_name: certForm.program_name,
          completion_date: certForm.completion_date,
          certificate_type: certForm.certificate_type,
          is_paid: false,
          price: 0.00,
          payment_status: 'free'
        })
      });
      const resJson = await res.json();
      if (resJson.success) {
        triggerNotification(resJson.message || `Certificate ${resJson.data.id} generated successfully.`);
        setCertForm({ recipient_name: '', recipient_email: '', program_name: '', completion_date: '', certificate_type: '' });
        setShowCertForm(false);
        fetchCertificates();
      } else {
        triggerNotification(resJson.error || 'Failed to generate certificate.', 'error');
      }
    } catch (err) {
      triggerNotification('API connection error.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCertStartEdit = (cert) => {
    setEditingCert(cert);
    setEditCertForm({
      recipient_name: cert.recipient_name || '',
      recipient_email: cert.recipient_email || '',
      program_name: cert.program_name || '',
      completion_date: cert.completion_date ? new Date(cert.completion_date).toISOString().split('T')[0] : '',
      certificate_type: cert.certificate_type || 'Intellect Circle Certificate'
    });
  };

  const handleCertSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingCert) return;
    if (!editCertForm.program_name || !editCertForm.completion_date || !editCertForm.certificate_type) {
      triggerNotification('Program name, completion date, and certificate type are required.', 'error');
      return;
    }
    setLoading(true);
    try {
      const cleanName = editCertForm.recipient_name.trim() || null;
      const cleanEmail = editCertForm.recipient_email.trim() || null;
      const res = await fetch('/api/certificates', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify({
          action: 'edit',
          id: editingCert.id,
          recipient_name: cleanName,
          recipient_email: cleanEmail,
          program_name: editCertForm.program_name,
          completion_date: editCertForm.completion_date,
          certificate_type: editCertForm.certificate_type
        })
      });
      const resJson = await res.json();
      if (resJson.success) {
        triggerNotification(`Certificate ${editingCert.id} details updated successfully.`);
        setEditingCert(null);
        fetchCertificates();
      } else {
        triggerNotification(resJson.error || 'Failed to update certificate.', 'error');
      }
    } catch (err) {
      triggerNotification('API connection error.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCertResend = async (certId) => {
    setLoading(true);
    try {
      const res = await fetch('/api/certificates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify({
          id: certId,
          action: 'resend-email'
        })
      });
      const d = await res.json();
      if (d.success) {
        triggerNotification(d.message || 'Email successfully resent.');
      } else {
        triggerNotification(d.error || 'Failed to resend email.', 'error');
      }
    } catch (err) {
      triggerNotification('Connection failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCertStatusChange = async (certId, newStatus) => {
    try {
      const res = await fetch('/api/certificates', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify({ id: certId, status: newStatus })
      });
      const resJson = await res.json();
      if (resJson.success) {
        triggerNotification(`Certificate ${certId} ${newStatus === 'revoked' ? 'revoked' : 'reinstated'}.`);
        fetchCertificates();
      } else {
        triggerNotification(resJson.error || 'Failed to update certificate.', 'error');
      }
    } catch (err) {
      triggerNotification('API connection error.', 'error');
    }
  };

  // CRUD: TEAM MEMBERS
  const startAddMember = () => {
    setEditingMember({ isNew: true });
    setMemberForm({ name: '', role: '', bio: '', photo: '', skills: [], is_visible: true });
    setTeamSubTab('create');
  };

  const startEditMember = (m) => {
    setEditingMember(m);
    setMemberForm({
      name: m.name,
      role: m.role,
      bio: m.bio || '',
      photo: m.photo || '',
      skills: m.skills || [],
      is_visible: m.is_visible !== false
    });
    setTeamSubTab('create');
  };

  // Generic file upload → Media Library → returns URL
  const handleFileUpload = async (file, onSuccess) => {
    if (!file) return;
    
    if (file.size > 5 * 1024 * 1024) {
      alert('File size exceeds the 5MB limit.');
      return;
    }

    setLoading(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64Data = reader.result;
      try {
        const response = await fetch('/api/media?action=upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token && { 'Authorization': `Bearer ${token}` })
          },
          body: JSON.stringify({ fileName: file.name, base64Data })
        });

        if (response.ok) {
          const result = await response.json();
          if (result.success) {
            onSuccess(result.url);
            triggerNotification('Image uploaded successfully.');
          } else {
            alert('Upload failed. Check console.');
          }
        } else {
          const errData = await response.json().catch(() => ({}));
          alert(`Upload failed: ${errData.error || response.statusText}`);
        }
      } catch (err) {
        console.error('Error uploading file:', err);
        alert('Upload failed. Check console.');
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleMemberPhotoUpload = (e) => {
    const file = e.target.files[0];
    handleFileUpload(file, (url) => {
      setMemberForm(prev => ({ ...prev, photo: url }));
    });
  };

  const handleSessionPhotoUpload = (e) => {
    const file = e.target.files[0];
    handleFileUpload(file, (url) => {
      setSessionForm(prev => ({ ...prev, photo: url }));
    });
  };

  const handleMemberSubmit = async (e) => {
    e.preventDefault();
    if (!memberForm.name || !memberForm.role) {
      alert('Name and Role are required.');
      return;
    }

    const isNew = editingMember.isNew;
    const url = '/api/content?type=team';
    const method = isNew ? 'POST' : 'PUT';
    const body = isNew 
      ? { ...memberForm } 
      : { id: editingMember.id, ...memberForm };

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify(body)
      });

      if (res.ok) {
        triggerNotification(isNew ? 'Added core team member.' : 'Updated member details.', 'success');
        setEditingMember(null);
        setTeamSubTab('list');
        fetchSubmissionsAndLogs(); // Reload data
      } else {
        const errData = await res.json().catch(() => ({}));
        triggerNotification(errData.error || res.statusText || 'Failed to edit team member.', 'error');
      }
    } catch (err) {
      triggerNotification('Failed to edit team member.', 'error');
    }
  };

  const handleDeleteMember = async (id) => {
    if (!window.confirm('Delete this team member record?')) return;

    try {
      const res = await fetch('/api/content?type=team', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify({ id })
      });

      if (res.ok) {
        triggerNotification('Removed team member successfully.');
        fetchSubmissionsAndLogs();
      }
    } catch (err) {
      triggerNotification('Failed to delete team member.', 'error');
    }
  };

  // Reorder Team members
  const moveMemberOrder = async (index, direction) => {
    const newList = [...team];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= newList.length) return;

    // Swap
    const temp = newList[index];
    newList[index] = newList[targetIndex];
    newList[targetIndex] = temp;

    // Save ordering
    try {
      const res = await fetch('/api/content?type=team', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify({ reorder: newList.map(m => m.id) })
      });

      if (res.ok) {
        fetchSubmissionsAndLogs();
      }
    } catch (err) {
      console.error('Failed to save ordering', err);
    }
  };

  // CRUD: SESSIONS
  const startAddSession = () => {
    setEditingSession({ isNew: true });
    setSessionForm({
      title: '',
      presenter: '',
      scheduled_at: new Date(Date.now() + 86400000).toISOString().substring(0, 16),
      time: '18:00 PKT',
      format: '30min talk + Q&A',
      summary: '',
      status: 'upcoming',
      photo: '',
      takeaways: [],
      registration_link: '',
      google_meet_link: '',
      notify_members: true,
      notify_timing: 'immediate',
      notify_send_at: ''
    });
    setSessionSubTab('create');
  };

  const startEditSession = (s) => {
    setEditingSession(s);
    setSessionForm({
      title: s.title,
      presenter: s.presenter,
      scheduled_at: s.scheduledAt ? new Date(s.scheduledAt).toISOString().substring(0, 16) : (s.scheduled_at ? new Date(s.scheduled_at).toISOString().substring(0, 16) : new Date().toISOString().substring(0, 16)),
      time: s.time || '18:00 PKT',
      format: s.format || '',
      summary: s.summary || '',
      status: s.status || 'upcoming',
      photo: s.photo || '',
      takeaways: s.takeaways || [],
      registration_link: s.registrationLink || s.registration_link || '',
      google_meet_link: s.googleMeetLink || s.meetLink || s.google_meet_link || '',
      notify_members: false
    });
    setSessionSubTab('create');
  };

  // Opens the notify modal — builds a unique deduplicated member list from all submissions
  const handleNotifySessionMembers = (s) => {
    const allSubs = [
      ...(submissions.applications || []),
      ...(submissions.contacts || []),
      ...(submissions.sessionRegistrations || [])
    ];
    const memberMap = new Map();
    allSubs.forEach(sub => {
      if (sub.email && sub.email.includes('@')) {
        const key = sub.email.trim().toLowerCase();
        if (!memberMap.has(key)) {
          memberMap.set(key, { email: key, name: (sub.name || sub.fullName || '').trim() || 'Member', source: sub.type || 'submission' });
        }
      }
    });
    const members = Array.from(memberMap.values()).sort((a, b) => a.name.localeCompare(b.name));
    setNotifyModal({
      session: s,
      timing: 'immediate',
      sendAt: '',
      recipientMode: 'all',   // 'all' | 'selected'
      members,
      selectedEmails: new Set(),
      customEmailsInput: '',
      memberSearch: ''
    });
  };

  // Called when admin confirms the notify modal
  const handleNotifySubmit = async () => {
    if (!notifyModal) return;
    const { session, timing, sendAt, recipientMode, members, selectedEmails, customEmailsInput } = notifyModal;
    const isScheduled = timing === 'scheduled' && sendAt;

    if (timing === 'scheduled' && !sendAt) {
      alert('Please select a date and time to schedule the email.');
      return;
    }

    // Build recipients list
    let recipients = null; // null = send to all
    if (recipientMode === 'selected') {
      // Start from checked members
      const picked = members.filter(m => selectedEmails.has(m.email));
      // Add any custom emails the admin typed
      const customParsed = customEmailsInput
        .split(/[,\n;]+/)
        .map(e => e.trim().toLowerCase())
        .filter(e => e.includes('@') && !selectedEmails.has(e))
        .map(e => ({ email: e, name: 'Guest' }));
      recipients = [...picked, ...customParsed];
      if (recipients.length === 0) {
        alert('Please select at least one recipient or add a custom email.');
        return;
      }
    }

    setNotifyModal(null);
    setNotifyingSessionId(session.id);

    if (isScheduled) {
      try {
        const res = await fetch('/api/content?type=sessions', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...(token && { 'Authorization': `Bearer ${token}` }) },
          body: JSON.stringify({
            id: session.id,
            notify_enabled: true,
            notify_timing: 'scheduled',
            notify_send_at: new Date(sendAt).toISOString(),
            notify_status: 'scheduled'
          })
        });
        const resData = await res.json().catch(() => ({}));
        if (res.ok && resData.success) {
          const recStr = recipients ? `${recipients.length} selected recipient${recipients.length === 1 ? '' : 's'}` : 'all members';
          triggerNotification(`Email for "${session.title}" scheduled for ${new Date(sendAt).toLocaleString()} → ${recStr}.`, 'success');
        } else {
          triggerNotification(resData.error || 'Failed to schedule the announcement.', 'error');
        }
      } catch {
        triggerNotification('Failed to schedule the announcement.', 'error');
      } finally {
        setNotifyingSessionId(null);
      }
      return;
    }

    // Immediate send
    const recLabel = recipients ? `${recipients.length} recipient${recipients.length === 1 ? '' : 's'}` : 'all members';
    triggerNotification(`Sending session announcement to ${recLabel}...`, 'info');
    try {
      const res = await fetch('/api/content?type=sessions&action=notify-members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token && { 'Authorization': `Bearer ${token}` }) },
        body: JSON.stringify({ sessionId: session.id, sessionData: session, recipients })
      });
      const resData = await res.json().catch(() => ({}));
      if (res.ok && resData.success) {
        const sent = resData.emailStats?.sent ?? 0;
        const total = resData.emailStats?.total ?? 0;
        const simulated = resData.emailStats?.simulated;
        let msg = `✅ Sent to ${sent}${total > 0 ? ` of ${total}` : ''} recipient${sent === 1 ? '' : 's'}!`;
        if (simulated) msg += ' (SMTP simulated)';
        triggerNotification(msg, 'success');
      } else {
        triggerNotification(resData.error || 'Failed to send session announcement emails.', 'error');
      }
    } catch {
      triggerNotification('Failed to send session announcement emails.', 'error');
    } finally {
      setNotifyingSessionId(null);
    }
  };

  // Opens the starting soon reminder modal
  const handleOpenReminderModal = (s) => {
    // 1. All unique email submitters across the entire site (applications, contacts, session registrations)
    const allSubs = [
      ...(submissions?.applications || []),
      ...(submissions?.contacts || []),
      ...(submissions?.sessionRegistrations || [])
    ];
    const allMap = new Map();
    allSubs.forEach(sub => {
      if (sub.email && sub.email.includes('@')) {
        const k = sub.email.trim().toLowerCase();
        if (!allMap.has(k)) {
          allMap.set(k, {
            email: k,
            name: (sub.name || sub.fullName || '').trim() || 'Valued Member',
            phone: sub.mobileNumber || sub.phone || '',
            source: sub.type === 'session_registration' ? 'Session Registration' : (sub.type === 'contact' ? 'Contact Form' : 'Application')
          });
        }
      }
    });
    const allMembers = Array.from(allMap.values()).sort((a, b) => a.name.localeCompare(b.name));

    // 2. Specific registered attendees for this session
    const allRegistrations = submissions?.sessionRegistrations || [];
    const sId = String(s.id || '');
    const sTitle = (s.title || '').trim().toLowerCase();

    const matchedAttendees = allRegistrations.filter(r => {
      const rId = String(r.sessionId || '');
      const rTitle = (r.sessionTitle || '').trim().toLowerCase();
      return (sId && rId === sId) || (sTitle && rTitle && (rTitle === sTitle || sTitle.includes(rTitle) || rTitle.includes(sTitle)));
    });

    const attendeeMap = new Map();
    matchedAttendees.forEach(a => {
      if (a.email && a.email.includes('@')) {
        const k = a.email.trim().toLowerCase();
        if (!attendeeMap.has(k)) {
          attendeeMap.set(k, {
            email: k,
            name: (a.name || '').trim() || 'Valued Attendee',
            phone: a.mobileNumber || a.phone || '',
            source: 'Session Registration'
          });
        }
      }
    });
    const registeredAttendees = Array.from(attendeeMap.values()).sort((a, b) => a.name.localeCompare(b.name));

    setReminderModal({
      session: s,
      audienceMode: s.reminder_10m_audience || 'all', // 'all' | 'registered' | 'selected'
      allMembers,
      registeredAttendees,
      selectedEmails: new Set(),
      customEmailsInput: '',
      minutes: s.reminder_10m_minutes || 10,
      sending: false,
      customMeetLink: s.googleMeetLink || s.meetLink || s.google_meet_link || '',
      memberSearch: ''
    });
  };

  // Dispatches the starting soon reminder to chosen audience (everyone, registered attendees, or specific selected emails)
  const handleSendReminderSubmit = async () => {
    if (!reminderModal) return;
    const { session, audienceMode, allMembers, registeredAttendees, selectedEmails, customEmailsInput, minutes, customMeetLink } = reminderModal;

    let targetRecipients = [];
    let targetDesc = '';

    if (audienceMode === 'all') {
      targetRecipients = allMembers;
      targetDesc = 'all community members';
    } else if (audienceMode === 'registered') {
      targetRecipients = registeredAttendees;
      targetDesc = 'registered attendees';
    } else {
      // audienceMode === 'selected': specific people + custom emails
      const pool = [...allMembers, ...registeredAttendees];
      const pickedMap = new Map();
      pool.forEach(m => {
        if (selectedEmails.has(m.email)) {
          pickedMap.set(m.email, m);
        }
      });

      const customParsed = (customEmailsInput || '')
        .split(/[,\n;]+/)
        .map(e => e.trim().toLowerCase())
        .filter(e => e.includes('@') && !pickedMap.has(e))
        .map(e => ({ email: e, name: 'Guest', source: 'Custom Recipient' }));

      targetRecipients = [...Array.from(pickedMap.values()), ...customParsed];
      targetDesc = 'selected recipients';

      if (targetRecipients.length === 0) {
        triggerNotification('Please select at least one recipient or enter a valid email address.', 'error');
        return;
      }
    }

    const count = targetRecipients.length;
    if (count === 0) {
      triggerNotification('No recipients available to send to.', 'error');
      return;
    }

    setReminderModal(prev => ({ ...prev, sending: true }));
    triggerNotification(`Sending ${minutes}-minute reminder to ${targetDesc} (${count} recipient${count === 1 ? '' : 's'})...`, 'info');

    try {
      const sessionPayload = {
        ...session,
        google_meet_link: customMeetLink || session.google_meet_link || session.googleMeetLink || '',
        googleMeetLink: customMeetLink || session.google_meet_link || session.googleMeetLink || '',
        reminder_10m_audience: audienceMode
      };

      const res = await fetch('/api/content?type=sessions&action=notify-registered-10m', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify({
          sessionId: session.id,
          sessionData: sessionPayload,
          minutes: parseInt(minutes, 10) || 10,
          targetAudience: audienceMode,
          recipients: targetRecipients
        })
      });

      const resData = await res.json().catch(() => ({}));
      if (res.ok && resData.success) {
        const sent = resData.emailStats?.sent ?? 0;
        const total = resData.emailStats?.total ?? 0;
        const simulated = resData.emailStats?.simulated;
        let msg = `Reminder successfully dispatched to ${sent}${total > 0 ? ` of ${total}` : ''} recipient${sent === 1 ? '' : 's'}.`;
        if (simulated) msg += ' (SMTP simulated)';
        triggerNotification(msg, 'success');
        setReminderModal(null);
        fetchSubmissionsAndLogs();
      } else {
        triggerNotification(resData.error || 'Failed to dispatch session reminder.', 'error');
        setReminderModal(prev => ({ ...prev, sending: false }));
      }
    } catch {
      triggerNotification('Failed to dispatch session reminder.', 'error');
      setReminderModal(prev => ({ ...prev, sending: false }));
    }
  };

  const handleSessionSubmit = async (e) => {
    e.preventDefault();
    if (!sessionForm.title || !sessionForm.presenter || !sessionForm.scheduled_at) {
      alert('Title, Presenter and Date are required.');
      return;
    }

    const isNew = editingSession ? editingSession.isNew : true;
    const url = '/api/content?type=sessions';
    const method = isNew ? 'POST' : 'PUT';
    const notifyEnabled = sessionForm.notify_members !== false;
    const notifyScheduled = notifyEnabled && sessionForm.notify_timing === 'scheduled' && sessionForm.notify_send_at;

    const body = isNew
      ? {
          ...sessionForm,
          notifyMembers: notifyEnabled,
          notify_enabled: notifyEnabled,
          notify_timing: sessionForm.notify_timing || 'immediate',
          notify_send_at: notifyScheduled ? new Date(sessionForm.notify_send_at).toISOString() : null
        }
      : {
          id: editingSession.id,
          ...sessionForm
        };

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify(body)
      });

      if (res.ok) {
        const resData = await res.json().catch(() => ({}));
        let successMsg = isNew ? 'Session added successfully.' : 'Session details updated.';
        if (isNew && resData.emailStats) {
          const es = resData.emailStats;
          if (es.scheduled) {
            const sendAtStr = es.sendAt ? new Date(es.sendAt).toLocaleString() : 'the scheduled time';
            successMsg += ` Email announcement is scheduled to send at ${sendAtStr}.`;
          } else if (es.sent > 0) {
            successMsg += ` Notified ${es.sent} member${es.sent === 1 ? '' : 's'} via email.`;
            if (es.simulated) successMsg += ' (SMTP simulated)';
          }
        }
        triggerNotification(successMsg, 'success');
        setEditingSession(null);
        setSessionSubTab('list');
        fetchSubmissionsAndLogs();
      } else {
        const errData = await res.json().catch(() => ({}));
        triggerNotification(errData.error || res.statusText || 'Failed to edit session.', 'error');
      }
    } catch (err) {
      triggerNotification('Failed to edit session.', 'error');
    }
  };

  const handleDeleteSession = async (id) => {
    if (!window.confirm('Delete this session record?')) return;

    try {
      const res = await fetch('/api/content?type=sessions', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify({ id })
      });

      if (res.ok) {
        triggerNotification('Deleted session successfully.');
        fetchSubmissionsAndLogs();
      }
    } catch (err) {
      triggerNotification('Failed to delete session.', 'error');
    }
  };

  // CRUD: BLOGS
  const startAddBlog = () => {
    setEditingBlog({ isNew: true });
    setBlogForm({ title: '', published_at: new Date().toISOString().substring(0, 10), author: '', excerpt: '', content: '', cover_image: '' });
    setBlogSubTab('create');
  };

  const startEditBlog = (b) => {
    setEditingBlog(b);
    let pubDate = '';
    if (b.published_at) {
      pubDate = b.published_at.substring(0, 10);
    } else if (b.publishedAt) {
      try { pubDate = new Date(b.publishedAt).toISOString().substring(0, 10); } catch { pubDate = ''; }
    } else if (b.date) {
      try { pubDate = new Date(b.date).toISOString().substring(0, 10); } catch { pubDate = ''; }
    }
    if (!pubDate) pubDate = new Date().toISOString().substring(0, 10);

    setBlogForm({
      title: b.title || '',
      published_at: pubDate,
      author: b.author || '',
      excerpt: b.excerpt || '',
      content: b.content || '',
      cover_image: b.cover_image || b.coverImage || ''
    });
    setBlogSubTab('create');
  };

  const handleBlogSubmit = async (e) => {
    e.preventDefault();
    if (!blogForm.title || !blogForm.author) {
      alert('Title and Author are required.');
      return;
    }

    const isNew = editingBlog ? editingBlog.isNew : true;
    const url = '/api/content?type=blog';
    const method = isNew ? 'POST' : 'PUT';

    let formattedDate = '';
    try {
      const dt = new Date(blogForm.published_at || Date.now());
      formattedDate = !isNaN(dt.getTime())
        ? dt.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
        : String(blogForm.published_at);
    } catch {
      formattedDate = String(blogForm.published_at);
    }

    const payload = {
      ...blogForm,
      date: formattedDate
    };

    const body = isNew
      ? payload
      : { id: editingBlog.id, ...payload };

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify(body)
      });

      if (res.ok) {
        const resJson = await res.json().catch(() => ({}));
        const savedItem = resJson.data || (isNew ? { id: `blog-${Date.now()}`, ...body } : body);

        // Immediate UI state and localStorage update
        const currentBlogs = Array.isArray(data.blog) ? data.blog : [];
        let updatedBlogs;
        if (isNew) {
          updatedBlogs = [savedItem, ...currentBlogs.filter(b => b.id !== savedItem.id)];
        } else {
          updatedBlogs = currentBlogs.map(b => b.id === savedItem.id ? { ...b, ...savedItem } : b);
        }

        const updatedData = { ...data, blog: updatedBlogs };
        if (saveDatabase) {
          saveDatabase(updatedData);
        }

        triggerNotification(isNew ? 'Added blog recap article.' : 'Updated blog recap article.', 'success');
        setEditingBlog(null);
        setBlogSubTab('list');
        setBlogPage(1);
        fetchSubmissionsAndLogs();
      } else {
        const errData = await res.json().catch(() => ({}));
        triggerNotification(errData.error || res.statusText || 'Failed to edit blog recap.', 'error');
      }
    } catch (err) {
      triggerNotification('Failed to edit blog recap.', 'error');
    }
  };

  const handleDeleteBlog = async (id) => {
    if (!window.confirm('Delete this blog article?')) return;

    try {
      const res = await fetch('/api/content?type=blog', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: JSON.stringify({ id })
      });

      if (res.ok) {
        const currentBlogs = Array.isArray(data.blog) ? data.blog : [];
        const updatedBlogs = currentBlogs.filter(b => b.id !== id);
        const updatedData = { ...data, blog: updatedBlogs };
        if (saveDatabase) {
          saveDatabase(updatedData);
        }
        triggerNotification('Deleted blog recap successfully.');
        fetchSubmissionsAndLogs();
      }
    } catch (err) {
      triggerNotification('Failed to delete blog.', 'error');
    }
  };

  // Submissions Delete Helper
  const handleDeleteSubmission = async (type, id) => {
    if (!window.confirm(`Are you sure you want to delete this record?`)) {
      return;
    }
    await deleteSubmission(type, id);
    triggerNotification('Submission deleted successfully.');
    fetchSubmissionsAndLogs();
  };

  // CSV / Excel Export triggers
  const handleExportCSVClick = () => {
    const list = subsTab === 'applications' 
      ? submissions.applications 
      : (subsTab === 'contacts' ? submissions.contacts : (submissions.sessionRegistrations || []));
    const filename = subsTab === 'applications' 
      ? 'Intellect_Circle_Membership_Applications' 
      : (subsTab === 'contacts' ? 'Intellect_Circle_Contact_Queries' : 'Intellect_Circle_Session_Registrations');
    exportToCSV(list, filename, false);
  };

  const handleExportExcelClick = () => {
    const list = subsTab === 'applications' 
      ? submissions.applications 
      : (subsTab === 'contacts' ? submissions.contacts : (submissions.sessionRegistrations || []));
    const filename = subsTab === 'applications' 
      ? 'Intellect_Circle_Membership_Applications' 
      : (subsTab === 'contacts' ? 'Intellect_Circle_Contact_Queries' : 'Intellect_Circle_Session_Registrations');
    exportToExcel(list, filename);
  };

  // Legacy fallback
  const handleExportClick = handleExportCSVClick;

  // Unauthenticated Login view
  if (!isLoggedIn) {
    return (
      <div className="container" style={{ padding: '80px 0', maxWidth: '480px' }}>
        <div className="admin-login-card">
          <h2>Admin Dashboard Login</h2>
          {loginError && <div className="form-error" style={{ marginBottom: '20px', padding: '10px' }}>{loginError}</div>}
          
          <form onSubmit={handleLoginSubmit}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                type="email"
                className="form-input"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                type="password"
                className="form-input"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-accent" style={{ width: '100%', padding: '12px', marginTop: '10px' }} disabled={loading}>
              {loading ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>

          <p style={{ marginTop: '20px', fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center' }}>
            Grassroots Youth Movement Database
          </p>
          <div style={{ marginTop: '16px', textAlign: 'center' }}>
            <button
              type="button"
              onClick={() => navigateTo('home')}
              style={{ background: 'none', border: 'none', color: '#c9a84c', cursor: 'pointer', fontSize: '0.85rem', textDecoration: 'underline' }}
            >
              &larr; Return to Public Site
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Filtered session records
  const filteredSessions = sessions.filter(s => {
    const matchesSearch = s.title.toLowerCase().includes(sessionSearch.toLowerCase()) || 
                          s.presenter.toLowerCase().includes(sessionSearch.toLowerCase());
    const matchesFilter = sessionFilter === 'all' || s.status === sessionFilter;
    return matchesSearch && matchesFilter;
  });

  const paginatedSessions = filteredSessions.slice(
    (sessionPage - 1) * itemsPerPage,
    sessionPage * itemsPerPage
  );

  const totalSessionPages = Math.ceil(filteredSessions.length / itemsPerPage);

  // Filtered blog records (sorted newest first with safe property lookups)
  const sortedBlogs = [...blog].sort((a, b) => {
    const timeA = new Date(a?.published_at || a?.publishedAt || a?.date || 0).getTime() || 0;
    const timeB = new Date(b?.published_at || b?.publishedAt || b?.date || 0).getTime() || 0;
    return timeB - timeA;
  });
  const filteredBlogs = sortedBlogs.filter(b => {
    if (!b) return false;
    const q = (blogSearch || '').toLowerCase();
    const title = (b.title || '').toLowerCase();
    const author = (b.author || '').toLowerCase();
    return title.includes(q) || author.includes(q);
  });
  const paginatedBlogs = filteredBlogs.slice((blogPage - 1) * itemsPerPage, blogPage * itemsPerPage);
  const totalBlogPages = Math.ceil(filteredBlogs.length / itemsPerPage);

  // Filtered submissions
  const activeSubs = subsTab === 'applications' 
    ? (submissions?.applications || []) 
    : (subsTab === 'contacts' ? (submissions?.contacts || []) : (submissions?.sessionRegistrations || []));
  let filteredSubs = (activeSubs || []).filter(sub => {
    const term = (subsSearch || '').toLowerCase();
    return !term || 
      (sub.name && sub.name.toLowerCase().includes(term)) || 
      (sub.full_name && sub.full_name.toLowerCase().includes(term)) || 
      (sub.email && sub.email.toLowerCase().includes(term)) ||
      (sub.mobileNumber && sub.mobileNumber.toLowerCase().includes(term)) ||
      (sub.sessionTitle && sub.sessionTitle.toLowerCase().includes(term)) ||
      (sub.city && sub.city.toLowerCase().includes(term)) ||
      (sub.occupation && sub.occupation.toLowerCase().includes(term)) ||
      (sub.message && sub.message.toLowerCase().includes(term));
  });

  filteredSubs = [...filteredSubs].sort((a, b) => {
    if (subSort === 'oldest') {
      return new Date(a.submittedAt || a.created_at || 0) - new Date(b.submittedAt || b.created_at || 0);
    } else if (subSort === 'name') {
      return (a.name || a.full_name || '').localeCompare(b.name || b.full_name || '');
    } else { // newest
      return new Date(b.submittedAt || b.created_at || 0) - new Date(a.submittedAt || a.created_at || 0);
    }
  });

  const paginatedSubs = filteredSubs.slice((subsPage - 1) * itemsPerPage, subsPage * itemsPerPage);
  const totalSubsPages = Math.ceil((filteredSubs.length || 1) / itemsPerPage);

  // Global search filtering across sessions, blog posts, applications, contacts, team members, certificates
  const getGlobalSearchResults = () => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    
    const results = [];

    // Search admin pages (navigation targets)
    const pages = [
      { key: 'overview',         label: 'Overview Dashboard',        keywords: ['overview', 'dashboard', 'stats', 'home', 'summary', 'monitor'] },
      { key: 'content_website',  label: 'Website Content Editor',    keywords: ['website', 'content', 'hero', 'about', 'cta', 'homepage', 'text', 'edit'] },
      { key: 'media',            label: 'Media Library',             keywords: ['media', 'image', 'photo', 'upload', 'library', 'file'] },
      { key: 'subs',             label: 'Submissions & Applications',keywords: ['submissions', 'applications', 'applicant', 'contact', 'inquiries', 'forms'] },
      { key: 'sessions',         label: 'Sessions Manager',          keywords: ['sessions', 'workshop', 'event', 'schedule', 'presenter'] },
      { key: 'blog',             label: 'Blogs & Articles Manager',  keywords: ['blog', 'article', 'post', 'publish', 'recaps', 'write'] },
      { key: 'team',             label: 'Hierarchy & Team Manager',  keywords: ['team', 'hierarchy', 'member', 'leadership', 'staff', 'role', 'president'] },
      { key: 'certificates',     label: 'Certificate System',        keywords: ['certificate', 'cert', 'verify', 'award', 'credential', 'generate'] },
      { key: 'stats',            label: 'Analytics & Statistics',    keywords: ['analytics', 'stats', 'statistics', 'traffic', 'visitors', 'views'] },
      { key: 'contact',          label: 'Contact Information',       keywords: ['contact', 'phone', 'address', 'location', 'social', 'instagram', 'linkedin'] },
      { key: 'seo',              label: 'SEO Settings',              keywords: ['seo', 'meta', 'title', 'description', 'keywords', 'search engine', 'og', 'open graph'] },
      { key: 'logs',             label: 'Activity Logs',             keywords: ['logs', 'activity', 'audit', 'history', 'actions', 'log'] },
      { key: 'system',           label: 'System Configurations',     keywords: ['system', 'config', 'keys', 'web3forms', 'signature', 'settings', 'configurations'] },
      { key: 'access',           label: 'Access Control & Users',    keywords: ['access', 'users', 'permissions', 'credentials', 'lock', 'restrict', 'login', 'password'] },
    ];
    pages.forEach(p => {
      if (p.keywords.some(kw => kw.includes(q) || p.label.toLowerCase().includes(q))) {
        results.push({
          id: `page-${p.key}`,
          type: 'Admin Page',
          title: p.label,
          subtitle: `Navigate to the ${p.label} section`,
          action: () => { setActiveTab(p.key); setGlobalSearch(''); }
        });
      }
    });
    
    // Search sessions
    sessions.forEach(s => {
      if ((s.title && s.title.toLowerCase().includes(q)) || 
          (s.presenter && s.presenter.toLowerCase().includes(q)) || 
          (s.summary && s.summary.toLowerCase().includes(q)) ||
          (s.description && s.description.toLowerCase().includes(q))) {
        results.push({
          id: `session-${s.id}`,
          type: 'Session',
          title: s.title || 'Untitled Session',
          subtitle: s.presenter ? `Presenter: ${s.presenter}` : 'Session Workshop',
          action: () => { setActiveTab('sessions'); setSessionSubTab('list'); setSessionSearch(q); setGlobalSearch(''); }
        });
      }
    });

    // Search blog posts
    blog.forEach(b => {
      if ((b.title && b.title.toLowerCase().includes(q)) || 
          (b.author && b.author.toLowerCase().includes(q)) || 
          (b.excerpt && b.excerpt.toLowerCase().includes(q)) ||
          (b.content && b.content.toLowerCase().includes(q))) {
        results.push({
          id: `blog-${b.id}`,
          type: 'Blog / Article',
          title: b.title || 'Untitled Article',
          subtitle: b.author ? `Author: ${b.author}` : 'Blog Article',
          action: () => { setActiveTab('blog'); setBlogSubTab('list'); setBlogSearch(q); setGlobalSearch(''); }
        });
      }
    });

    // Search submissions
    (submissions.applications || []).forEach(a => {
      if ((a.full_name && a.full_name.toLowerCase().includes(q)) || (a.email && a.email.toLowerCase().includes(q))) {
        results.push({
          id: `app-${a.id}`,
          type: 'Application',
          title: a.full_name || 'Applicant',
          subtitle: a.email,
          action: () => { setActiveTab('subs'); setSubsTab('applications'); setSubsSearch(q); setGlobalSearch(''); }
        });
      }
    });

    (submissions.contacts || []).forEach(c => {
      if ((c.name && c.name.toLowerCase().includes(q)) || (c.email && c.email.toLowerCase().includes(q))) {
        results.push({
          id: `contact-${c.id}`,
          type: 'Contact Inquiry',
          title: c.name || 'Contact Sender',
          subtitle: c.email,
          action: () => { setActiveTab('subs'); setSubsTab('contacts'); setSubsSearch(q); setGlobalSearch(''); }
        });
      }
    });

    // Search team
    team.forEach(m => {
      if ((m.name && m.name.toLowerCase().includes(q)) || (m.role && m.role.toLowerCase().includes(q))) {
        results.push({
          id: `team-${m.id}`,
          type: 'Team Member',
          title: m.name || 'Team Member',
          subtitle: m.role || 'Role',
          action: () => { setActiveTab('team'); setTeamSubTab('list'); setGlobalSearch(''); }
        });
      }
    });

    // Search certificates
    certificates.forEach(cert => {
      if ((cert.recipient_name && cert.recipient_name.toLowerCase().includes(q)) || (cert.recipient_email && cert.recipient_email.toLowerCase().includes(q)) || (cert.program_name && cert.program_name.toLowerCase().includes(q))) {
        results.push({
          id: `cert-${cert.id}`,
          type: 'Certificate',
          title: cert.recipient_name || 'Certificate Recipient',
          subtitle: cert.program_name,
          action: () => { setActiveTab('certificates'); setCertSearch(q); setGlobalSearch(''); }
        });
      }
    });

    return results.slice(0, 12);
  };


  return (
    <div className="admin-control-room-wrapper">
      
      {/* Toast Alert */}
      {notification && (
        <div className={`toast-notification ${notification.type}`}>
          {notification.message}
        </div>
      )}

      {/* Header bar */}
      <div className="admin-header-bar">
        <div className="admin-header-left">
          {/* Mobile hamburger */}
          <button
            className="admin-mobile-menu-btn"
            onClick={() => setIsMobileSidebarOpen(prev => !prev)}
            aria-label="Toggle navigation menu"
          >
            <span></span><span></span><span></span>
          </button>
          <img
            src={logoImage}
            alt="Intellect Circle"
            style={{ height: '28px', width: 'auto', objectFit: 'contain', flexShrink: 0 }}
          />
          <span className="user-email-badge admin-header-email">
            {activeUserPermissions && !activeUserPermissions.isMaster
              ? (activeUserPermissions.name || activeUserPermissions.userEmail)
              : (userEmail || 'Administrator')}
            {' — '}
            {activeUserPermissions && !activeUserPermissions.isMaster ? 'Restricted' : 'Master Admin'}
          </span>
        </div>

        {/* Global Search Bar */}
        <div className="admin-header-search">
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <SearchIcon style={{ width: '13px', height: '13px', color: '#94a3b8', position: 'absolute', left: '9px', pointerEvents: 'none' }} />
            <input
              type="text"
              placeholder="Search pages, blogs, sessions..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              style={{
                width: '100%',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '6px',
                padding: '5px 26px 5px 28px',
                color: '#ffffff',
                fontSize: '0.77rem',
                outline: 'none'
              }}
            />
            {globalSearch && (
              <button
                onClick={() => setGlobalSearch('')}
                style={{ position: 'absolute', right: '7px', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '0.75rem', lineHeight: 1 }}
              >&times;</button>
            )}
          </div>

          {globalSearch.trim() !== '' && (
            <div className="admin-search-dropdown">
              <div style={{ padding: '7px 12px', fontSize: '0.68rem', fontWeight: '700', textTransform: 'uppercase', color: '#64748b', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
                Results ({getGlobalSearchResults().length})
              </div>
              {getGlobalSearchResults().length > 0 ? (
                getGlobalSearchResults().map(res => (
                  <div
                    key={res.id}
                    onClick={res.action}
                    className="admin-search-result-item"
                    style={{ padding: '8px 12px', borderBottom: '1px solid #f1f5f9', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '2px' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '0.82rem', color: '#0f172a' }}>{res.title}</strong>
                      <span style={{ fontSize: '0.64rem', padding: '2px 6px', borderRadius: '4px', background: '#e2e8f0', color: '#334155', fontWeight: '600', flexShrink: 0, marginLeft: '8px' }}>{res.type}</span>
                    </div>
                    {res.subtitle && <span style={{ fontSize: '0.73rem', color: '#64748b' }}>{res.subtitle}</span>}
                  </div>
                ))
              ) : (
                <div style={{ padding: '14px', textAlign: 'center', color: '#64748b', fontSize: '0.8rem' }}>No matching results found.</div>
              )}
            </div>
          )}
        </div>

        <div className="admin-header-right">
          <button onClick={() => navigateTo('home')} className="admin-header-btn">
            <ExternalLinkIcon style={{ width: '13px', height: '13px' }} />
            <span className="admin-btn-label">Public Site</span>
          </button>
          <button onClick={handleLogoutClick} className="admin-header-btn" style={{ color: '#fca5a5' }}>
            <LogOutIcon style={{ width: '13px', height: '13px' }} />
            <span className="admin-btn-label">Sign Out</span>
          </button>
        </div>
      </div>


      <div className="admin-control-room-layout">

        {/* Mobile Sidebar Overlay */}
        {isMobileSidebarOpen && (
          <div
            className="admin-mobile-overlay"
            onClick={closeMobileSidebar}
            aria-hidden="true"
          />
        )}
        
        {/* Collapsible Left Sidebar */}
        <aside className={`admin-control-room-sidebar ${isSidebarCollapsed ? 'collapsed' : 'expanded'} ${isMobileSidebarOpen ? 'mobile-open' : ''}`}>
          
          {/* Sidebar Brand */}
          {!isSidebarCollapsed ? (
            <div className="sidebar-brand">
              <div className="sidebar-brand-icon">IC</div>
              <div className="sidebar-brand-text">
                <strong>Intellect Circle</strong>
                <span>Control Room</span>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'center', paddingBottom: '14px', borderBottom: '1px solid #252c3e', marginBottom: '12px' }}>
              <div className="sidebar-brand-icon">IC</div>
            </div>
          )}

          <button 
            type="button" 
            className="sidebar-toggle-btn" 
            onClick={toggleSidebar} 
            title={isSidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          >
            {isSidebarCollapsed ? '→' : '← Collapse'}
          </button>

          {/* OVERVIEW CATEGORY */}
          {!isSidebarCollapsed && <div className="sidebar-category-header">Overview</div>}
          <button 
            className={`sidebar-item-btn ${activeTab === 'overview' ? 'active' : ''}`} 
            onClick={() => { setActiveTab('overview'); closeMobileSidebar(); }}
            title="Dashboard Overview"
          >
            <OverviewIcon />
            {!isSidebarCollapsed && (
              <>
                <span>Dashboard</span>
                {!isPageAllowed('overview') && <LockIcon style={{ marginLeft: 'auto', width: '11px', height: '11px', opacity: 0.5 }} />}
              </>
            )}
          </button>

          {/* CONTENT CATEGORY */}
          {!isSidebarCollapsed && <div className="sidebar-category-header">Content</div>}
          <button 
            className={`sidebar-item-btn ${(activeTab === 'content_website' || activeTab === 'text') ? 'active' : ''}`} 
            onClick={() => { setActiveTab('content_website'); closeMobileSidebar(); }}
            title="Website Content Manager"
          >
            <CopyIcon />
            {!isSidebarCollapsed && (
              <>
                <span>Website Content</span>
                {userAccessRole === 'blog_only' && <span style={{ marginLeft: 'auto', fontSize: '0.7rem' }}>🔒</span>}
              </>
            )}
          </button>
          <button 
            className={`sidebar-item-btn ${activeTab === 'media' ? 'active' : ''}`} 
            onClick={() => { setActiveTab('media'); closeMobileSidebar(); }}
            title="Media Library"
          >
            <MediaIcon />
            {!isSidebarCollapsed && (
              <>
                <span>Media Library</span>
                {!isPageAllowed('media') && <LockIcon style={{ marginLeft: 'auto', width: '11px', height: '11px', opacity: 0.5 }} />}
              </>
            )}
          </button>
          <button 
            className={`sidebar-item-btn ${activeTab === 'seo' ? 'active' : ''}`} 
            onClick={() => { setActiveTab('seo'); closeMobileSidebar(); }}
            title="SEO Settings"
          >
            <SEOIcon />
            {!isSidebarCollapsed && (
              <>
                <span>SEO Settings</span>
                {!isPageAllowed('seo') && <LockIcon style={{ marginLeft: 'auto', width: '11px', height: '11px', opacity: 0.5 }} />}
              </>
            )}
          </button>

          {/* COMMUNITY CATEGORY */}
          {!isSidebarCollapsed && <div className="sidebar-category-header">Community</div>}
          <button 
            className={`sidebar-item-btn ${activeTab === 'subs' ? 'active' : ''}`} 
            onClick={() => { setActiveTab('subs'); closeMobileSidebar(); }}
            title="Submissions Manager"
          >
            <SubsIcon />
            {!isSidebarCollapsed && (
              <>
                <span>Submissions</span>
                {!isPageAllowed('subs') ? (
                  <LockIcon style={{ marginLeft: 'auto', width: '11px', height: '11px', opacity: 0.5 }} />
                ) : (
                  <span className="sidebar-badge">
                    {(submissions.applications?.length || 0) + (submissions.contacts?.length || 0) + (submissions.sessionRegistrations?.length || 0)}
                  </span>
                )}
              </>
            )}
          </button>
          <button 
            className={`sidebar-item-btn ${activeTab === 'sessions' ? 'active' : ''}`} 
            onClick={() => { setActiveTab('sessions'); closeMobileSidebar(); }}
            title="Sessions"
          >
            <CalendarIcon />
            {!isSidebarCollapsed && (
              <>
                <span>Sessions</span>
                {!isPageAllowed('sessions') ? (
                  <LockIcon style={{ marginLeft: 'auto', width: '11px', height: '11px', opacity: 0.5 }} />
                ) : (
                  <span className="sidebar-badge">{sessions.length}</span>
                )}
              </>
            )}
          </button>
          <button 
            className={`sidebar-item-btn ${activeTab === 'blog' ? 'active' : ''}`} 
            onClick={() => { setActiveTab('blog'); closeMobileSidebar(); }}
            title="Blogs & Articles"
          >
            <BlogIcon />
            {!isSidebarCollapsed && (
              <>
                <span>Blogs</span>
                {!isPageAllowed('blog') ? (
                  <LockIcon style={{ marginLeft: 'auto', width: '11px', height: '11px', opacity: 0.5 }} />
                ) : (
                  <span className="sidebar-badge">{blog.length}</span>
                )}
              </>
            )}
          </button>
          <button 
            className={`sidebar-item-btn ${activeTab === 'team' ? 'active' : ''}`} 
            onClick={() => { setActiveTab('team'); closeMobileSidebar(); }}
            title="Hierarchy / Team"
          >
            <TeamIcon />
            {!isSidebarCollapsed && (
              <>
                <span>Hierarchy</span>
                {!isPageAllowed('team') && <LockIcon style={{ marginLeft: 'auto', width: '11px', height: '11px', opacity: 0.5 }} />}
              </>
            )}
          </button>
          <button 
            className={`sidebar-item-btn ${activeTab === 'certificates' ? 'active' : ''}`} 
            onClick={() => { setActiveTab('certificates'); closeMobileSidebar(); }}
            title="Certificates"
          >
            <CertificateIcon />
            {!isSidebarCollapsed && (
              <>
                <span>Certificates</span>
                {!isPageAllowed('certificates') && <LockIcon style={{ marginLeft: 'auto', width: '11px', height: '11px', opacity: 0.5 }} />}
              </>
            )}
          </button>

          {/* ANALYTICS CATEGORY */}
          {!isSidebarCollapsed && <div className="sidebar-category-header">Analytics</div>}
          <button 
            className={`sidebar-item-btn ${activeTab === 'stats' ? 'active' : ''}`} 
            onClick={() => { setActiveTab('stats'); closeMobileSidebar(); }}
            title="Stats & Values"
          >
            <StatsIcon />
            {!isSidebarCollapsed && (
              <>
                <span>Stats & Values</span>
                {!isPageAllowed('stats') && <LockIcon style={{ marginLeft: 'auto', width: '11px', height: '11px', opacity: 0.5 }} />}
              </>
            )}
          </button>
          <button 
            className={`sidebar-item-btn ${activeTab === 'logs' ? 'active' : ''}`} 
            onClick={() => { setActiveTab('logs'); closeMobileSidebar(); }}
            title="Activity Logs"
          >
            <LogsIcon />
            {!isSidebarCollapsed && (
              <>
                <span>Activity Logs</span>
                {!isPageAllowed('logs') && <LockIcon style={{ marginLeft: 'auto', width: '11px', height: '11px', opacity: 0.5 }} />}
              </>
            )}
          </button>

          {/* SETTINGS CATEGORY */}
          {!isSidebarCollapsed && <div className="sidebar-category-header">Settings</div>}
          <button 
            className={`sidebar-item-btn ${activeTab === 'contact' ? 'active' : ''}`} 
            onClick={() => { setActiveTab('contact'); closeMobileSidebar(); }}
            title="Contact & Social"
          >
            <InfoIcon />
            {!isSidebarCollapsed && (
              <>
                <span>Contact & Social</span>
                {!isPageAllowed('contact') && <LockIcon style={{ marginLeft: 'auto', width: '11px', height: '11px', opacity: 0.5 }} />}
              </>
            )}
          </button>
          <button 
            className={`sidebar-item-btn ${activeTab === 'system' ? 'active' : ''}`} 
            onClick={() => { setActiveTab('system'); closeMobileSidebar(); }}
            title="API Keys / System"
          >
            <KeysIcon />
            {!isSidebarCollapsed && (
              <>
                <span>System Config</span>
                {!isPageAllowed('system') && <LockIcon style={{ marginLeft: 'auto', width: '11px', height: '11px', opacity: 0.5 }} />}
              </>
            )}
          </button>
          {activeUserPermissions?.isMaster && (
            <button 
              className={`sidebar-item-btn ${activeTab === 'access' ? 'active' : ''}`} 
              onClick={() => { setActiveTab('access'); closeMobileSidebar(); }}
              title="Access Control"
            >
              <LockIcon style={{ width: '16px', height: '16px' }} />
              {!isSidebarCollapsed && <span>Access Control</span>}
            </button>
          )}
        </aside>

        {/* Main Control Room Content Panel */}
        <main className="admin-control-room-content">

          {/* Access Restricted View for non-master users on locked pages */}
          {!isPageAllowed(activeTab) ? (
            <div className="admin-box" style={{ textAlign: 'center', padding: '60px 24px', margin: '40px auto', maxWidth: '520px', borderRadius: '12px' }}>
              <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: '#fee2e2', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px auto' }}>
                <LockIcon style={{ width: '28px', height: '28px' }} />
              </div>
              <h3 style={{ margin: '0 0 10px 0', fontSize: '1.25rem', color: '#0f172a' }}>Access Restricted</h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem', lineHeight: 1.5, margin: '0 0 24px 0' }}>
                You do not have permission to access this section. Contact your administrator to request access.
              </p>
              <button onClick={() => setActiveTab('overview')} className="btn btn-accent">
                Return to Overview
              </button>
            </div>
          ) : (
            <React.Fragment>
          {/* TAB: OVERVIEW DASHBOARD */}
          {activeTab === 'overview' && (
            <div>
              <div className="admin-panel-header">
                <h2>Operational Overview</h2>
                <span style={{ fontSize: '0.88rem', color: '#718096' }}>Intellect Circle Live Monitoring</span>
              </div>

              {/* Interactive Metric Cards Grid */}
              <div className="overview-metric-grid">
                <div className="overview-metric-card" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('subs')}>
                  <div className="overview-metric-header">
                    <span className="overview-metric-label">Total Applications</span>
                    <div className="overview-metric-icon">
                      <SubsIcon />
                    </div>
                  </div>
                  <div className="overview-metric-value">{submissions.applications.length}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                    <span className="overview-metric-trend positive">↑ Active Cohort</span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--accent-color)', fontWeight: '600' }}>Manage →</span>
                  </div>
                </div>

                <div className="overview-metric-card" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('sessions')}>
                  <div className="overview-metric-header">
                    <span className="overview-metric-label">Sessions Held</span>
                    <div className="overview-metric-icon">
                      <CalendarIcon />
                    </div>
                  </div>
                  <div className="overview-metric-value">{sessions.length}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                    <span className="overview-metric-trend positive">
                      {sessions.filter(s => s.status === 'upcoming').length} Upcoming
                    </span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--accent-color)', fontWeight: '600' }}>Schedule →</span>
                  </div>
                </div>

                <div className="overview-metric-card" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('team')}>
                  <div className="overview-metric-header">
                    <span className="overview-metric-label">Team Members</span>
                    <div className="overview-metric-icon">
                      <TeamIcon />
                    </div>
                  </div>
                  <div className="overview-metric-value">{team.length}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                    <span className="overview-metric-trend neutral">Hierarchy</span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--accent-color)', fontWeight: '600' }}>View →</span>
                  </div>
                </div>

                <div className="overview-metric-card">
                  <div className="overview-metric-header">
                    <span className="overview-metric-label">Page Views</span>
                    <div className="overview-metric-icon">
                      <StatsIcon />
                    </div>
                  </div>
                  <div className="overview-metric-value">{analyticsLoading ? '...' : analyticsData.pageViews.toLocaleString()}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                    <span className="overview-metric-trend positive">Recorded</span>
                  </div>
                </div>

                <div className="overview-metric-card">
                  <div className="overview-metric-header">
                    <span className="overview-metric-label">Unique Visitors</span>
                    <div className="overview-metric-icon">
                      <OverviewIcon />
                    </div>
                  </div>
                  <div className="overview-metric-value">{analyticsLoading ? '...' : analyticsData.uniqueVisitors.toLocaleString()}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                    <span className="overview-metric-trend neutral">Privacy-Safe</span>
                  </div>
                </div>
              </div>

              {/* Quick Actions Bar */}
              <div className="admin-box" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#9ca3af', marginRight: '4px' }}>Quick Actions</span>
                <button onClick={() => setActiveTab('content_website')} className="btn btn-outline" style={{ fontSize: '0.83rem', padding: '6px 13px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <CopyIcon style={{ width: '13px', height: '13px' }} /> Edit Copy
                </button>
                <button onClick={() => setActiveTab('sessions')} className="btn btn-outline" style={{ fontSize: '0.83rem', padding: '6px 13px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <CalendarIcon style={{ width: '13px', height: '13px' }} /> Schedule Session
                </button>
                <button onClick={() => setActiveTab('certificates')} className="btn btn-outline" style={{ fontSize: '0.83rem', padding: '6px 13px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <CertificateIcon style={{ width: '13px', height: '13px' }} /> Issue Certificates
                </button>
                <button onClick={() => setActiveTab('media')} className="btn btn-outline" style={{ fontSize: '0.83rem', padding: '6px 13px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <MediaIcon style={{ width: '13px', height: '13px' }} /> Media Library
                </button>
              </div>


            </div>
          )}

          {/* TAB: WEBSITE CONTENT MANAGER */}
          {(activeTab === 'content_website' || activeTab === 'text') && (
            <div className="website-content-manager-panel">
              <div className="admin-panel-header">
                <div>
                  <h2>Website Content Manager</h2>
                  <p style={{ color: '#718096', margin: '4px 0 0 0', fontSize: '0.9rem' }}>
                    Manage and update copy for public website pages independently.
                  </p>
                </div>
                <button 
                  onClick={(e) => {
                    const form = document.getElementById('website-content-form');
                    if (form) form.requestSubmit();
                  }} 
                  className="btn btn-accent"
                >
                  Save Copy Settings
                </button>
              </div>

              {/* Sub-Tabs Navigation Bar */}
              <div className="website-subtab-bar">
                <button 
                  type="button"
                  className={`website-subtab-btn ${websiteSubTab === 'hero' ? 'active' : ''}`}
                  onClick={() => setWebsiteSubTab('hero')}
                >
                  <SparklesIcon style={{ width: '15px', height: '15px' }} /> Hero Sections
                </button>
                <button 
                  type="button"
                  className={`website-subtab-btn ${websiteSubTab === 'about' ? 'active' : ''}`}
                  onClick={() => setWebsiteSubTab('about')}
                >
                  <BookOpenIcon style={{ width: '15px', height: '15px' }} /> About Sections
                </button>
                <button 
                  type="button"
                  className={`website-subtab-btn ${websiteSubTab === 'cta' ? 'active' : ''}`}
                  onClick={() => setWebsiteSubTab('cta')}
                >
                  <MegaphoneIcon style={{ width: '15px', height: '15px' }} /> CTA Sections
                </button>
                <button 
                  type="button"
                  className={`website-subtab-btn ${websiteSubTab === 'pillars' ? 'active' : ''}`}
                  onClick={() => setWebsiteSubTab('pillars')}
                >
                  <LayersIcon style={{ width: '15px', height: '15px' }} /> Pillars of IC
                </button>
                <button 
                  type="button"
                  className={`website-subtab-btn ${websiteSubTab === 'howitworks' ? 'active' : ''}`}
                  onClick={() => setWebsiteSubTab('howitworks')}
                >
                  <InfoIcon style={{ width: '15px', height: '15px' }} /> How It Works
                </button>
                <button 
                  type="button"
                  className={`website-subtab-btn ${websiteSubTab === 'geographic' ? 'active' : ''}`}
                  onClick={() => setWebsiteSubTab('geographic')}
                >
                  <GlobeIcon style={{ width: '15px', height: '15px' }} /> Geographic Model
                </button>
              </div>

              <form id="website-content-form" onSubmit={handleCopySave}>
                
                {/* Sub-Tab 1: Hero Sections */}
                {websiteSubTab === 'hero' && (
                  <div className="admin-box">
                    <div className="admin-box-title">Homepage Hero Section</div>
                    <div className="form-group">
                      <label className="form-label">Headline</label>
                      <input type="text" name="homeHeadline" className="form-input" defaultValue={home.hero?.headline || 'Intellect Circle'} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Tagline</label>
                      <input type="text" name="homeTagline" className="form-input" defaultValue={home.hero?.tagline || 'A structured learning community for young intellects.'} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Description</label>
                      <textarea name="homeDescription" className="form-input" style={{ minHeight: '100px' }} defaultValue={home.hero?.description || 'Gathering bi-weekly to share expertise, challenge perspectives, and build deep intellectual connections.'} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                      <div className="form-group">
                        <label className="form-label">Apply CTA Button Label</label>
                        <input type="text" name="ctaApplyLabel" className="form-input" defaultValue={home.hero?.ctaApplyLabel || 'Apply to Join'} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Learn CTA Button Label</label>
                        <input type="text" name="ctaLearnLabel" className="form-input" defaultValue={home.hero?.ctaLearnLabel || 'Learn More'} />
                      </div>
                    </div>
                  </div>
                )}

                {/* Sub-Tab 2: About Sections */}
                {websiteSubTab === 'about' && (
                  <>
                    <div className="admin-box">
                      <div className="admin-box-title">About Teaser Section (Home Page)</div>
                      <div className="form-group">
                        <label className="form-label">Teaser Title</label>
                        <input type="text" name="aboutTeaserTitle" className="form-input" defaultValue={home.aboutTeaser?.title} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Teaser Subtitle</label>
                        <textarea name="aboutTeaserSubtitle" className="form-input" style={{ minHeight: '100px' }} defaultValue={home.aboutTeaser?.subtitle} />
                      </div>

                      {/* What Is Intellect Circle? — Column Cards */}
                      <div className="admin-box-title" style={{ marginTop: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>"What Is Intellect Circle?" — Column Cards</span>
                        <button
                          type="button"
                          className="btn btn-accent"
                          style={{ fontSize: '13px', padding: '6px 14px' }}
                          onClick={() => setTeaserColumns(prev => [...prev, { title: 'New Column', description: '' }])}
                        >
                          + Add Column
                        </button>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '10px' }}>
                        {teaserColumns.map((col, idx) => (
                          <div key={idx} style={{ background: 'var(--bg-secondary, #f8f7f5)', borderRadius: '10px', padding: '14px 16px', display: 'flex', gap: '12px', alignItems: 'flex-start', border: '1px solid var(--border-color, #e2e8f0)' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '4px' }}>
                              <button type="button" title="Move Up" onClick={() => setTeaserColumns(prev => { const a = [...prev]; if (idx > 0) { [a[idx-1], a[idx]] = [a[idx], a[idx-1]]; } return a; })} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px', lineHeight: 1, padding: '2px 4px' }}>&#9650;</button>
                              <button type="button" title="Move Down" onClick={() => setTeaserColumns(prev => { const a = [...prev]; if (idx < a.length - 1) { [a[idx], a[idx+1]] = [a[idx+1], a[idx]]; } return a; })} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px', lineHeight: 1, padding: '2px 4px' }}>&#9660;</button>
                            </div>
                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                              <div className="form-group" style={{ margin: 0 }}>
                                <label className="form-label">Column Title</label>
                                <input type="text" className="form-input" value={col.title}
                                  onChange={e => setTeaserColumns(prev => prev.map((c, i) => i === idx ? { ...c, title: e.target.value } : c))} />
                              </div>
                              <div className="form-group" style={{ margin: 0 }}>
                                <label className="form-label">Column Description</label>
                                <textarea className="form-input" rows={3} value={col.description}
                                  onChange={e => setTeaserColumns(prev => prev.map((c, i) => i === idx ? { ...c, description: e.target.value } : c))} />
                              </div>
                            </div>
                            <button type="button" onClick={() => setTeaserColumns(prev => prev.filter((_, i) => i !== idx))}
                              style={{ background: 'var(--danger-color, #e74c3c)', color: 'white', border: 'none', borderRadius: '6px', padding: '6px 10px', cursor: 'pointer', fontSize: '13px', flexShrink: 0, marginTop: '4px' }}>&#x2715;</button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* ── About PAGE: Founder Story ── */}
                    <div className="admin-box" style={{ marginTop: '18px' }}>
                      <div className="admin-box-title">About Page — Founder Story</div>
                      <div className="form-group">
                        <label className="form-label">Section Title</label>
                        <input
                          type="text"
                          className="form-input"
                          value={founderStoryTitle}
                          onChange={e => setFounderStoryTitle(e.target.value)}
                          placeholder="How it Started"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Founder Story Text</label>
                        <textarea
                          className="form-input"
                          style={{ minHeight: '130px' }}
                          value={founderStoryText}
                          onChange={e => setFounderStoryText(e.target.value)}
                          placeholder="Tell the origin story of Intellect Circle..."
                        />
                      </div>
                    </div>

                    {/* ── About PAGE: What Makes Us Different ── */}
                    <div className="admin-box" style={{ marginTop: '18px' }}>
                      <div className="admin-box-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>About Page — "What Makes Us Different"</span>
                        <button
                          type="button"
                          className="btn btn-accent"
                          style={{ fontSize: '13px', padding: '6px 14px' }}
                          onClick={() => setDifferencesItems(prev => [...prev, { title: 'New Point', description: '' }])}
                        >
                          + Add Item
                        </button>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '12px' }}>
                        {differencesItems.map((diff, idx) => (
                          <div key={idx} style={{ background: 'var(--bg-secondary, #f8f7f5)', borderRadius: '10px', padding: '14px 16px', display: 'flex', gap: '12px', alignItems: 'flex-start', border: '1px solid var(--border-color, #e2e8f0)' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '4px' }}>
                              <button type="button" title="Move Up" onClick={() => setDifferencesItems(prev => { const a = [...prev]; if (idx > 0) { [a[idx-1], a[idx]] = [a[idx], a[idx-1]]; } return a; })} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px', lineHeight: 1, padding: '2px 4px' }}>&#9650;</button>
                              <button type="button" title="Move Down" onClick={() => setDifferencesItems(prev => { const a = [...prev]; if (idx < a.length - 1) { [a[idx], a[idx+1]] = [a[idx+1], a[idx]]; } return a; })} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px', lineHeight: 1, padding: '2px 4px' }}>&#9660;</button>
                            </div>
                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                              <div className="form-group" style={{ margin: 0 }}>
                                <label className="form-label">Point Title</label>
                                <input
                                  type="text"
                                  className="form-input"
                                  value={diff.title}
                                  onChange={e => setDifferencesItems(prev => prev.map((d, i) => i === idx ? { ...d, title: e.target.value } : d))}
                                />
                              </div>
                              <div className="form-group" style={{ margin: 0 }}>
                                <label className="form-label">Description</label>
                                <textarea
                                  className="form-input"
                                  rows={3}
                                  value={diff.description}
                                  onChange={e => setDifferencesItems(prev => prev.map((d, i) => i === idx ? { ...d, description: e.target.value } : d))}
                                />
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setDifferencesItems(prev => prev.filter((_, i) => i !== idx))}
                              style={{ background: 'var(--danger-color, #e74c3c)', color: 'white', border: 'none', borderRadius: '6px', padding: '6px 10px', cursor: 'pointer', fontSize: '13px', flexShrink: 0, marginTop: '4px' }}
                            >&#x2715;</button>
                          </div>
                        ))}
                        {differencesItems.length === 0 && (
                          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', textAlign: 'center', padding: '20px' }}>No items yet. Click "+ Add Item" to get started.</p>
                        )}
                      </div>
                    </div>
                  </>
                )}

                {/* Sub-Tab 3: CTA Sections */}
                {websiteSubTab === 'cta' && (
                  <div className="admin-box">
                    <div className="admin-box-title">CTA Callout Banner</div>
                    <div className="form-group">
                      <label className="form-label">CTA Banner Headline</label>
                      <input type="text" name="ctaHeadline" className="form-input" defaultValue={home.ctaSection?.headline} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">CTA Banner Subheadline</label>
                      <input type="text" name="ctaSubheadline" className="form-input" defaultValue={home.ctaSection?.subheadline} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">CTA Button Text</label>
                      <input type="text" name="ctaButtonLabel" className="form-input" defaultValue={home.ctaSection?.buttonLabel} />
                    </div>
                  </div>
                )}

                {/* Sub-Tab 4: Pillars of Intellect Circle */}
                {/* Sub-Tab: How It Works */}
                {websiteSubTab === 'howitworks' && (
                  <div className="admin-box">
                    <div className="admin-box-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>How It Works — Steps</span>
                      <button
                        type="button"
                        className="btn btn-accent"
                        style={{ fontSize: '13px', padding: '6px 14px' }}
                        onClick={() => setHowStepsItems(prev => [...prev, { number: String(prev.length + 1).padStart(2, '0'), text: '' }])}
                      >
                        + Add Step
                      </button>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '14px' }}>
                      {howStepsItems.map((step, idx) => (
                        <div key={idx} style={{ background: 'var(--bg-secondary, #f8f7f5)', borderRadius: '10px', padding: '14px 16px', display: 'flex', gap: '12px', alignItems: 'flex-start', border: '1px solid var(--border-color, #e2e8f0)' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '4px' }}>
                            <button type="button" title="Move Up" onClick={() => setHowStepsItems(prev => { const a = [...prev]; if (idx > 0) { [a[idx-1], a[idx]] = [a[idx], a[idx-1]]; } return a; })} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px', lineHeight: 1, padding: '2px 4px' }}>&#9650;</button>
                            <button type="button" title="Move Down" onClick={() => setHowStepsItems(prev => { const a = [...prev]; if (idx < a.length - 1) { [a[idx], a[idx+1]] = [a[idx+1], a[idx]]; } return a; })} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px', lineHeight: 1, padding: '2px 4px' }}>&#9660;</button>
                          </div>
                          <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '80px 1fr', gap: '12px', alignItems: 'start' }}>
                            <div className="form-group" style={{ margin: 0 }}>
                              <label className="form-label">Step No.</label>
                              <input type="text" className="form-input" value={step.number}
                                onChange={e => setHowStepsItems(prev => prev.map((s, i) => i === idx ? { ...s, number: e.target.value } : s))} />
                            </div>
                            <div className="form-group" style={{ margin: 0 }}>
                              <label className="form-label">Step Description</label>
                              <textarea className="form-input" rows={2} value={step.text}
                                onChange={e => setHowStepsItems(prev => prev.map((s, i) => i === idx ? { ...s, text: e.target.value } : s))} />
                            </div>
                          </div>
                          <button type="button" onClick={() => setHowStepsItems(prev => prev.filter((_, i) => i !== idx))}
                            style={{ background: 'var(--danger-color, #e74c3c)', color: 'white', border: 'none', borderRadius: '6px', padding: '6px 10px', cursor: 'pointer', fontSize: '13px', flexShrink: 0, marginTop: '4px' }}>&#x2715;</button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {websiteSubTab === 'pillars' && (
                  <div className="admin-box">
                    <div className="admin-box-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>Pillars of Intellect Circle</span>
                      <button 
                        type="button" 
                        className="btn btn-accent" 
                        style={{ fontSize: '13px', padding: '6px 14px' }}
                        onClick={() => {
                          const newId = `pillar-${Date.now()}`;
                          setPillarItems(prev => [...prev, { id: newId, name: 'New Pillar', description: '', status: 'Coming Soon' }]);
                        }}
                      >
                        + Add Pillar Card
                      </button>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Section Title</label>
                      <input type="text" className="form-input" value={pillarTitle} onChange={e => setPillarTitle(e.target.value)} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '14px' }}>
                      {pillarItems.map((pillar, idx) => (
                        <div key={pillar.id} style={{ background: 'var(--bg-secondary, #f8f7f5)', borderRadius: '10px', padding: '14px 16px', display: 'flex', gap: '12px', alignItems: 'flex-start', border: '1px solid var(--border-color, #e2e8f0)' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '4px' }}>
                            <button type="button" title="Move Up" onClick={() => setPillarItems(prev => { const a = [...prev]; if (idx > 0) { [a[idx-1], a[idx]] = [a[idx], a[idx-1]]; } return a; })} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px', lineHeight: 1, padding: '2px 4px' }}>▲</button>
                            <button type="button" title="Move Down" onClick={() => setPillarItems(prev => { const a = [...prev]; if (idx < a.length - 1) { [a[idx], a[idx+1]] = [a[idx+1], a[idx]]; } return a; })} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px', lineHeight: 1, padding: '2px 4px' }}>▼</button>
                          </div>
                          <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                            <div className="form-group" style={{ margin: 0 }}>
                              <label className="form-label">Pillar Name</label>
                              <input type="text" className="form-input" value={pillar.name}
                                onChange={e => setPillarItems(prev => prev.map((p, i) => i === idx ? { ...p, name: e.target.value } : p))} />
                            </div>
                            <div className="form-group" style={{ margin: 0 }}>
                              <label className="form-label">Status Badge</label>
                              <select className="form-input" value={pillar.status}
                                onChange={e => setPillarItems(prev => prev.map((p, i) => i === idx ? { ...p, status: e.target.value } : p))}>
                                <option value="Live">Live</option>
                                <option value="Coming Soon">Coming Soon</option>
                              </select>
                            </div>
                            <div className="form-group" style={{ margin: 0, gridColumn: '1 / -1' }}>
                              <label className="form-label">Description</label>
                              <textarea className="form-input" rows={2} value={pillar.description}
                                onChange={e => setPillarItems(prev => prev.map((p, i) => i === idx ? { ...p, description: e.target.value } : p))} />
                            </div>
                          </div>
                          <button type="button" onClick={() => setPillarItems(prev => prev.filter((_, i) => i !== idx))}
                            style={{ background: 'var(--danger-color, #e74c3c)', color: 'white', border: 'none', borderRadius: '6px', padding: '6px 10px', cursor: 'pointer', fontSize: '13px', flexShrink: 0, marginTop: '4px' }}>✕</button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Sub-Tab 5: Geographical Model */}
                {websiteSubTab === 'geographic' && (
                  <div className="admin-box">
                    <div className="admin-box-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>Geographical Expansion Model</span>
                      <button 
                        type="button" 
                        className="btn btn-accent" 
                        style={{ fontSize: '13px', padding: '6px 14px' }}
                        onClick={() => setGeoLevels(prev => [...prev, { label: 'New City', active: false }])}
                      >
                        + Add City Level
                      </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label">Section Title</label>
                        <input type="text" className="form-input" value={geoTitle} onChange={e => setGeoTitle(e.target.value)} />
                      </div>
                      <div className="form-group" style={{ margin: 0, gridColumn: '1 / -1' }}>
                        <label className="form-label">Section Description</label>
                        <textarea className="form-input" rows={2} value={geoDescription} onChange={e => setGeoDescription(e.target.value)} />
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {geoLevels.map((level, idx) => (
                        <div key={idx} style={{ background: 'var(--bg-secondary, #f8f7f5)', borderRadius: '10px', padding: '12px 14px', display: 'flex', gap: '12px', alignItems: 'center', border: '1px solid var(--border-color, #e2e8f0)' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            <button type="button" title="Move Up" onClick={() => setGeoLevels(prev => { const a = [...prev]; if (idx > 0) { [a[idx-1], a[idx]] = [a[idx], a[idx-1]]; } return a; })} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '14px', lineHeight: 1 }}>▲</button>
                            <button type="button" title="Move Down" onClick={() => setGeoLevels(prev => { const a = [...prev]; if (idx < a.length - 1) { [a[idx], a[idx+1]] = [a[idx+1], a[idx]]; } return a; })} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '14px', lineHeight: 1 }}>▼</button>
                          </div>
                          <input type="text" className="form-input" style={{ flex: 1 }} value={level.label}
                            onChange={e => setGeoLevels(prev => prev.map((l, i) => i === idx ? { ...l, label: e.target.value } : l))} />
                          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', whiteSpace: 'nowrap', cursor: 'pointer', userSelect: 'none' }}>
                            <input type="checkbox" checked={level.active}
                              onChange={e => setGeoLevels(prev => prev.map((l, i) => i === idx ? { ...l, active: e.target.checked } : l))} />
                            Active Flagship
                          </label>
                          <button type="button" onClick={() => setGeoLevels(prev => prev.filter((_, i) => i !== idx))}
                            style={{ background: 'var(--danger-color, #e74c3c)', color: 'white', border: 'none', borderRadius: '6px', padding: '6px 10px', cursor: 'pointer', fontSize: '13px' }}>✕</button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </form>
            </div>
          )}

          {/* TAB: MEDIA LIBRARY */}
          {activeTab === 'media' && (
            <MediaLibrary isEmbedded={true} token={token} />
          )}

          {/* TAB: SUBMISSIONS MANAGER */}
          {activeTab === 'subs' && (
            <div>
              <div className="admin-panel-header">
                <div>
                  <h2>Submissions Manager</h2>
                  <p style={{ color: '#718096', margin: '4px 0 0 0', fontSize: '0.9rem' }}>
                    View, filter, search, inspect profiles, and export cohort membership applications and contact inquiries.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button onClick={handleExportCSVClick} className="btn btn-outline-gold" style={{ fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <DownloadIcon style={{ width: '15px', height: '15px' }} /> Export CSV ({filteredSubs.length})
                  </button>
                  <button onClick={handleExportExcelClick} className="btn btn-accent" style={{ fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <FileSpreadsheetIcon style={{ width: '15px', height: '15px' }} /> Export Excel (.xlsx)
                  </button>
                </div>
              </div>

              {/* Submissions Control Bar */}
              <div className="filter-controls-row" style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
                <div className="segmented-tabs">
                  <button className={subsTab === 'applications' ? 'active' : ''} onClick={() => { setSubsTab('applications'); setSubsPage(1); }}>
                    Applications ({submissions.applications?.length || 0})
                  </button>
                  <button className={subsTab === 'contacts' ? 'active' : ''} onClick={() => { setSubsTab('contacts'); setSubsPage(1); }}>
                    Contact Queries ({submissions.contacts?.length || 0})
                  </button>
                  <button className={subsTab === 'registrations' ? 'active' : ''} onClick={() => { setSubsTab('registrations'); setSubsPage(1); }}>
                    Session Registrations ({submissions.sessionRegistrations?.length || 0})
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', flex: 1, justifyContent: 'flex-end' }}>
                  <input
                    type="text"
                    placeholder="Search applicants, emails, cities..."
                    value={subsSearch}
                    onChange={(e) => { setSubsSearch(e.target.value); setSubsPage(1); }}
                    className="form-input"
                    style={{ minWidth: '220px', maxWidth: '320px' }}
                  />

                  <select 
                    className="form-input" 
                    value={subSort} 
                    onChange={(e) => setSubSort(e.target.value)}
                    style={{ width: '135px' }}
                  >
                    <option value="newest">Sort: Newest</option>
                    <option value="oldest">Sort: Oldest</option>
                    <option value="name">Sort: Name</option>
                  </select>
                </div>
              </div>

              {/* Submissions Table View */}
              {subsLoading ? (
                <div style={{ textAlign: 'center', padding: '40px' }}>Loading entries...</div>
              ) : subsTab === 'applications' ? (
                <div className="table-responsive">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Applicant Name</th>
                        <th>Age</th>
                        <th>Location</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedSubs.map(app => (
                        <tr key={app.id} style={{ cursor: 'pointer' }} onClick={() => setSelectedSubmission({ ...app, _type: 'applications' })}>
                          <td>
                            <strong>{app.name}</strong>
                          </td>
                          <td>{app.age || 'N/A'}</td>
                          <td>{app.city || app.location || 'N/A'}</td>
                          <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                            <button 
                              onClick={() => setSelectedSubmission({ ...app, _type: 'applications' })} 
                              className="btn-table edit" 
                              style={{ marginRight: '6px' }}
                            >
                              View Profile
                            </button>
                            <button 
                              onClick={() => handleDeleteSubmission('applications', app.id)} 
                              className="btn-table delete"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                      {filteredSubs.length === 0 && (
                        <tr>
                          <td colSpan="4" style={{ textAlign: 'center', color: '#718096', padding: '30px' }}>
                            No membership applications match your search.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : subsTab === 'contacts' ? (
                <div className="table-responsive">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Sender</th>
                        <th>Email</th>
                        <th>Message Preview</th>
                        <th>Date Received</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedSubs.map(c => (
                        <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => setSelectedSubmission({ ...c, _type: 'contacts' })}>
                          <td><strong>{c.name}</strong></td>
                          <td>{c.email}</td>
                          <td><span style={{ fontSize: '0.86rem', color: '#4a5568' }}>{c.message ? c.message.slice(0, 55) + '...' : 'No message'}</span></td>
                          <td>{c.submittedAt ? new Date(c.submittedAt).toLocaleDateString() : 'N/A'}</td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <button 
                              onClick={() => setSelectedSubmission({ ...c, _type: 'contacts' })} 
                              className="btn-table edit"
                              style={{ marginRight: '6px' }}
                            >
                              View Details
                            </button>
                            <button 
                              onClick={() => handleDeleteSubmission('contacts', c.id)} 
                              className="btn-table delete"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                      {filteredSubs.length === 0 && (
                        <tr>
                          <td colSpan="5" style={{ textAlign: 'center', color: '#718096', padding: '30px' }}>
                            No contact queries match your search.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Attendee Name</th>
                        <th>Email Address</th>
                        <th>Phone / WhatsApp</th>
                        <th>Session Title</th>
                        <th>Registered Date</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedSubs.map(r => (
                        <tr key={r.id}>
                          <td><strong>{r.name}</strong></td>
                          <td>
                            <a href={`mailto:${r.email}`} style={{ color: 'var(--primary-color)', textDecoration: 'none' }}>
                              {r.email}
                            </a>
                          </td>
                          <td>
                            {r.mobileNumber ? (
                              <a 
                                href={`https://wa.me/${r.mobileNumber.replace(/[^0-9]/g, '')}`} 
                                target="_blank" 
                                rel="noopener noreferrer" 
                                style={{ color: '#25D366', fontWeight: 500, textDecoration: 'none' }}
                              >
                                {r.mobileNumber}
                              </a>
                            ) : 'N/A'}
                          </td>
                          <td>
                            <span style={{ fontWeight: 600, color: '#0f172a' }}>
                              {r.sessionTitle || 'Featured Session'}
                            </span>
                          </td>
                          <td>{r.submittedAt ? new Date(r.submittedAt).toLocaleDateString() : 'N/A'}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button 
                              onClick={() => handleDeleteSubmission('sessionRegistrations', r.id)} 
                              className="btn-table delete"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                      {filteredSubs.length === 0 && (
                        <tr>
                          <td colSpan="6" style={{ textAlign: 'center', color: '#718096', padding: '30px' }}>
                            No session registrations found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Pagination */}
              {totalSubsPages > 1 && (
                <div className="pagination" style={{ marginTop: '20px' }}>
                  <button onClick={() => setSubsPage(p => Math.max(1, p - 1))} disabled={subsPage === 1}>&larr; Prev</button>
                  <span>Page {subsPage} of {totalSubsPages}</span>
                  <button onClick={() => setSubsPage(p => Math.min(totalSubsPages, p + 1))} disabled={subsPage === totalSubsPages}>Next &rarr;</button>
                </div>
              )}

              {/* Submission Profile View Side Drawer Overlay */}
              {selectedSubmission && (
                <div className="submission-profile-drawer-overlay" onClick={() => setSelectedSubmission(null)}>
                  <div className="submission-profile-drawer" onClick={(e) => e.stopPropagation()}>
                    <div className="drawer-header">
                      <div>
                        <h3>{selectedSubmission._type === 'applications' ? 'Applicant Profile' : 'Contact Query Details'}</h3>
                        <span style={{ fontSize: '0.8rem', opacity: 0.8 }}>ID: {selectedSubmission.id}</span>
                      </div>
                      <button className="drawer-close-btn" onClick={() => setSelectedSubmission(null)}>&times;</button>
                    </div>

                    <div className="drawer-body">
                      <div className="drawer-info-grid">
                        <div className="drawer-info-item">
                          <label>Full Name</label>
                          <p>{selectedSubmission.name}</p>
                        </div>
                        {selectedSubmission.age && (
                          <div className="drawer-info-item">
                            <label>Age</label>
                            <p>{selectedSubmission.age} years old</p>
                          </div>
                        )}
                        <div className="drawer-info-item">
                          <label>Email Address</label>
                          <p>
                            <a href={`mailto:${selectedSubmission.email}`} style={{ color: 'var(--accent-color)' }}>
                              {selectedSubmission.email || 'N/A'}
                            </a>
                          </p>
                        </div>
                        {selectedSubmission.mobileNumber && (
                          <div className="drawer-info-item">
                            <label>Phone Number</label>
                            <p>
                              <a href={`tel:${selectedSubmission.mobileNumber}`} style={{ color: 'inherit' }}>
                                {selectedSubmission.mobileNumber}
                              </a>
                            </p>
                          </div>
                        )}
                        {selectedSubmission.city && (
                          <div className="drawer-info-item">
                            <label>City / Location</label>
                            <p>{selectedSubmission.city}</p>
                          </div>
                        )}
                        {selectedSubmission.occupation && (
                          <div className="drawer-info-item">
                            <label>Study / Occupation</label>
                            <p>{selectedSubmission.occupation}</p>
                          </div>
                        )}
                        <div className="drawer-info-item" style={{ gridColumn: '1 / -1' }}>
                          <label>Submitted At</label>
                          <p>{selectedSubmission.submittedAt ? new Date(selectedSubmission.submittedAt).toLocaleString() : 'N/A'}</p>
                        </div>
                      </div>

                      {selectedSubmission.whyJoin && (
                        <div style={{ background: '#f8f9fa', padding: '16px', borderRadius: '10px' }}>
                          <label style={{ fontSize: '0.78rem', textTransform: 'uppercase', fontWeight: '700', color: '#718096' }}>
                            Motivation to Join Intellect Circle
                          </label>
                          <p style={{ marginTop: '8px', color: '#2d3748', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
                            {selectedSubmission.whyJoin}
                          </p>
                        </div>
                      )}

                      {selectedSubmission.heardAbout && (
                        <div style={{ background: '#f8f9fa', padding: '12px 16px', borderRadius: '10px' }}>
                          <label style={{ fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: '700', color: '#718096' }}>
                            How They Heard About Intellect Circle
                          </label>
                          <p style={{ marginTop: '4px', color: '#2d3748', fontWeight: '500' }}>
                            {selectedSubmission.heardAbout}
                          </p>
                        </div>
                      )}

                      {selectedSubmission.message && (
                        <div style={{ background: '#f8f9fa', padding: '16px', borderRadius: '10px' }}>
                          <label style={{ fontSize: '0.78rem', textTransform: 'uppercase', fontWeight: '700', color: '#718096' }}>
                            Message Body
                          </label>
                          <p style={{ marginTop: '8px', color: '#2d3748', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
                            {selectedSubmission.message}
                          </p>
                        </div>
                      )}

                      <div style={{ display: 'flex', gap: '10px', marginTop: 'auto', paddingTop: '20px', borderTop: '1px solid #e2e8f0' }}>
                        {selectedSubmission.email && (
                          <a 
                            href={`mailto:${selectedSubmission.email}`} 
                            className="btn btn-accent" 
                            style={{ flex: 1, textAlign: 'center', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                          >
                            <MailIcon style={{ width: '16px', height: '16px' }} /> Email Applicant
                          </a>
                        )}
                        <button 
                          onClick={() => {
                            handleDeleteSubmission(selectedSubmission._type, selectedSubmission.id);
                            setSelectedSubmission(null);
                          }}
                          className="btn btn-outline"
                          style={{ color: '#e74c3c', borderColor: '#e74c3c', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        >
                          <TrashIcon style={{ width: '14px', height: '14px' }} /> Delete Record
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: SESSIONS MANAGER */}
          {activeTab === 'sessions' && (
            <div>
              <div className="admin-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h2>Sessions & Workshops Manager</h2>
                  <p style={{ color: '#64748b', margin: '4px 0 0 0', fontSize: '0.88rem' }}>
                    Schedule, edit, and organize learning sessions and recorded workshops.
                  </p>
                </div>
                <button
                  onClick={() => setSessionSubTab(sessionSubTab === 'create' ? 'list' : 'create')}
                  className="btn btn-accent"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  {sessionSubTab === 'create' ? 'View All Sessions' : '+ Create New Session'}
                </button>
              </div>

              {/* Sub-Tabs Navigation */}
              <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
                <button
                  type="button"
                  onClick={() => setSessionSubTab('list')}
                  style={{
                    background: sessionSubTab === 'list' ? '#0f172a' : '#e2e8f0',
                    color: sessionSubTab === 'list' ? '#ffffff' : '#334155',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '8px 16px',
                    fontSize: '0.85rem',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                >
                  All Sessions ({sessions.length})
                </button>
                <button
                  type="button"
                  style={{
                    background: sessionSubTab === 'create' ? '#c9a84c' : '#e2e8f0',
                    color: sessionSubTab === 'create' ? '#0f172a' : '#334155',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '8px 16px',
                    fontSize: '0.85rem',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                  onClick={() => {
                    if (sessionSubTab === 'create') {
                      setSessionSubTab('list');
                    } else {
                      startAddSession();
                    }
                  }}
                >
                  {sessionSubTab === 'create' ? 'View All Sessions' : 'Create New Session'}
                </button>
              </div>

              {/* Add / Edit Session Form */}
              {sessionSubTab === 'create' && (
                <div className="admin-box" style={{ marginBottom: '24px' }}>
                  <div className="admin-box-title">{editingSession && !editingSession.isNew ? 'Edit Session' : 'Create New Session'}</div>
                  <form onSubmit={handleSessionSubmit}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                      <div className="form-group">
                        <label className="form-label">Session Title *</label>
                        <input
                          type="text"
                          className="form-input"
                          required
                          placeholder="e.g. Critical Thinking in Youth Movements"
                          value={sessionForm.title}
                          onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Presenter / Speaker *</label>
                        <input
                          type="text"
                          className="form-input"
                          required
                          placeholder="e.g. Ahmad Yasin"
                          value={sessionForm.presenter}
                          onChange={(e) => setSessionForm({ ...sessionForm, presenter: e.target.value })}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Date *</label>
                        <input
                          type="datetime-local"
                          className="form-input"
                          required
                          value={sessionForm.scheduled_at}
                          onChange={(e) => setSessionForm({ ...sessionForm, scheduled_at: e.target.value })}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Time</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="e.g. 7:00 PM PKT"
                          value={sessionForm.time}
                          onChange={(e) => setSessionForm({ ...sessionForm, time: e.target.value })}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Status *</label>
                        <select
                          className="form-input"
                          value={sessionForm.status}
                          onChange={(e) => setSessionForm({ ...sessionForm, status: e.target.value })}
                        >
                          <option value="upcoming">Upcoming Session</option>
                          <option value="completed">Completed Session</option>
                          <option value="cancelled">Cancelled Session</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Cover Photo URL</label>
                        <div className="media-input-group">
                          <input
                            type="text"
                            className="form-input"
                            placeholder="https://..."
                            value={sessionForm.photo}
                            onChange={(e) => setSessionForm({ ...sessionForm, photo: e.target.value })}
                          />
                          <button type="button" onClick={() => triggerMediaPicker(url => setSessionForm(prev => ({ ...prev, photo: url })))} className="btn-select-media">Library</button>
                        </div>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Google Meet Link (Optional)</label>
                        <input
                          type="url"
                          className="form-input"
                          placeholder="https://meet.google.com/xxx-yyyy-zzz"
                          value={sessionForm.google_meet_link || ''}
                          onChange={(e) => setSessionForm({ ...sessionForm, google_meet_link: e.target.value })}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Registration Link (Optional)</label>
                        <input
                          type="url"
                          className="form-input"
                          placeholder="Leave blank to use default: /sessions page"
                          value={sessionForm.registration_link || ''}
                          onChange={(e) => setSessionForm({ ...sessionForm, registration_link: e.target.value })}
                        />
                      </div>
                      <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                        <label className="form-label">Description</label>
                        <textarea
                          className="form-input"
                          rows="3"
                          placeholder="Brief overview of the session scope..."
                          value={sessionForm.summary}
                          onChange={(e) => setSessionForm({ ...sessionForm, summary: e.target.value })}
                        />
                      </div>
                      {(!editingSession || editingSession.isNew) && (
                        <div className="form-group" style={{ gridColumn: '1 / -1', marginTop: '4px' }}>
                          {/* ── Email Notification Toggle ── */}
                          <label style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '12px',
                            cursor: 'pointer',
                            padding: '14px 16px',
                            background: sessionForm.notify_members !== false ? '#fffbeb' : '#f8fafc',
                            border: `1px solid ${sessionForm.notify_members !== false ? '#c9a84c' : '#cbd5e1'}`,
                            borderRadius: sessionForm.notify_members !== false ? '8px 8px 0 0' : '8px',
                            transition: 'background 0.2s, border-color 0.2s'
                          }}>
                            <input
                              type="checkbox"
                              checked={sessionForm.notify_members !== false}
                              onChange={(e) => setSessionForm({ ...sessionForm, notify_members: e.target.checked })}
                              style={{ marginTop: '3px', width: '18px', height: '18px', accentColor: '#c9a84c', flexShrink: 0 }}
                            />
                            <div style={{ flex: 1 }}>
                              <strong style={{ display: 'block', fontSize: '0.92rem', color: '#0b132b' }}>
                                Send email announcement to all community members &amp; applicants
                              </strong>
                              <span style={{ fontSize: '0.82rem', color: '#64748b', lineHeight: 1.45, display: 'block', marginTop: '2px' }}>
                                Automatically delivers a professional announcement email with session topic, speaker, date, time, and registration link to every member who has submitted their email.
                              </span>
                            </div>
                          </label>

                          {/* ── Timing Controls (only visible when notifications are enabled) ── */}
                          {sessionForm.notify_members !== false && (
                            <div style={{
                              padding: '14px 16px',
                              background: '#f0f9ff',
                              border: '1px solid #bae6fd',
                              borderTop: 'none',
                              borderRadius: '0 0 8px 8px',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '12px'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#0369a1', whiteSpace: 'nowrap' }}>📅 Send timing:</span>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '0.88rem', color: '#1e293b' }}>
                                  <input
                                    type="radio"
                                    name="notify_timing"
                                    value="immediate"
                                    checked={sessionForm.notify_timing !== 'scheduled'}
                                    onChange={() => setSessionForm({ ...sessionForm, notify_timing: 'immediate', notify_send_at: '' })}
                                    style={{ accentColor: '#c9a84c' }}
                                  />
                                  Send immediately on save
                                </label>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '0.88rem', color: '#1e293b' }}>
                                  <input
                                    type="radio"
                                    name="notify_timing"
                                    value="scheduled"
                                    checked={sessionForm.notify_timing === 'scheduled'}
                                    onChange={() => setSessionForm({ ...sessionForm, notify_timing: 'scheduled' })}
                                    style={{ accentColor: '#c9a84c' }}
                                  />
                                  Schedule for a specific date &amp; time
                                </label>
                              </div>

                              {sessionForm.notify_timing === 'scheduled' && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#0369a1', whiteSpace: 'nowrap' }}>🕐 Send at:</span>
                                  <input
                                    type="datetime-local"
                                    className="form-input"
                                    style={{ flex: 1, minWidth: '200px', maxWidth: '300px' }}
                                    value={sessionForm.notify_send_at || ''}
                                    min={new Date().toISOString().substring(0, 16)}
                                    onChange={(e) => setSessionForm({ ...sessionForm, notify_send_at: e.target.value })}
                                  />
                                  {sessionForm.notify_send_at && (
                                    <span style={{ fontSize: '0.8rem', color: '#0369a1' }}>
                                      Emails will be queued and dispatched automatically at this time.
                                    </span>
                                  )}
                                  {!sessionForm.notify_send_at && (
                                    <span style={{ fontSize: '0.8rem', color: '#dc2626' }}>
                                      Please select a future date and time.
                                    </span>
                                  )}
                                </div>
                              )}

                              {sessionForm.notify_timing !== 'scheduled' && (
                                <p style={{ margin: 0, fontSize: '0.8rem', color: '#0369a1' }}>
                                  ✉️ Emails will be sent to all members immediately when you click &quot;Save Session &amp; Announce&quot;.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                    </div>
                    <div style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
                      <button type="submit" className="btn btn-accent">
                        {editingSession && !editingSession.isNew ? 'Update Session' : 'Save Session & Announce'}
                      </button>
                      <button type="button" className="btn btn-outline" onClick={() => { setEditingSession(null); setSessionSubTab('list'); }}>
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* ════════════════════════════════════════
                  NOTIFY MEMBERS — PREMIUM MODAL
                  ════════════════════════════════════════ */}
              {notifyModal && (() => {
                const filteredMembers = (notifyModal.members || []).filter(m =>
                  !notifyModal.memberSearch ||
                  m.name.toLowerCase().includes(notifyModal.memberSearch.toLowerCase()) ||
                  m.email.includes(notifyModal.memberSearch.toLowerCase())
                );
                const selectedCount = notifyModal.selectedEmails?.size || 0;
                const customCount = (notifyModal.customEmailsInput || '')
                  .split(/[,\n;]+/).map(e => e.trim()).filter(e => e.includes('@')).length;
                const totalRecipients = notifyModal.recipientMode === 'all'
                  ? notifyModal.members.length
                  : selectedCount + customCount;
                const canSubmit = !(notifyModal.timing === 'scheduled' && !notifyModal.sendAt) &&
                  !(notifyModal.recipientMode === 'selected' && totalRecipients === 0);

                return (
                  <div style={{
                    position: 'fixed', inset: 0, zIndex: 1000,
                    background: 'rgba(7,14,35,0.72)', backdropFilter: 'blur(6px)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px'
                  }} onClick={(e) => { if (e.target === e.currentTarget) setNotifyModal(null); }}>

                    <div style={{
                      background: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '580px',
                      boxShadow: '0 32px 80px rgba(7,14,35,0.35)', overflow: 'hidden',
                      maxHeight: '92vh', display: 'flex', flexDirection: 'column'
                    }}>

                      {/* ── Header ── */}
                      <div style={{ background: 'linear-gradient(135deg, #0b132b 0%, #1a2744 100%)', padding: '22px 26px 18px', borderBottom: '3px solid #c9a84c', flexShrink: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                              <span style={{ fontSize: '1.1rem' }}>✉️</span>
                              <h3 style={{ margin: 0, color: '#ffffff', fontSize: '1.08rem', fontWeight: 700 }}>Send Session Invitation</h3>
                            </div>
                            <p style={{ margin: 0, color: '#c9a84c', fontSize: '0.78rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.8px', lineHeight: 1.4 }}>
                              {notifyModal.session.title}
                            </p>
                          </div>
                          <button onClick={() => setNotifyModal(null)} style={{
                            background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)',
                            color: '#fff', borderRadius: '8px', width: '32px', height: '32px',
                            cursor: 'pointer', fontSize: '1rem', lineHeight: 1, flexShrink: 0
                          }}>✕</button>
                        </div>
                        {/* Recipient count badge */}
                        <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: '5px',
                            background: totalRecipients > 0 ? 'rgba(201,168,76,0.2)' : 'rgba(255,255,255,0.08)',
                            border: `1px solid ${totalRecipients > 0 ? '#c9a84c' : 'rgba(255,255,255,0.15)'}`,
                            color: totalRecipients > 0 ? '#f6d887' : '#94a3b8',
                            fontSize: '0.78rem', fontWeight: 700, padding: '4px 10px', borderRadius: '20px'
                          }}>
                            👥 {totalRecipients} recipient{totalRecipients !== 1 ? 's' : ''} selected
                          </span>
                          {notifyModal.timing === 'scheduled' && notifyModal.sendAt && (
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: '5px',
                              background: 'rgba(99,102,241,0.2)', border: '1px solid rgba(99,102,241,0.4)',
                              color: '#a5b4fc', fontSize: '0.78rem', fontWeight: 700, padding: '4px 10px', borderRadius: '20px'
                            }}>
                              🕐 Scheduled
                            </span>
                          )}
                        </div>
                      </div>

                      {/* ── Scrollable Body ── */}
                      <div style={{ overflowY: 'auto', flex: 1, padding: '22px 26px', display: 'flex', flexDirection: 'column', gap: '20px' }}>

                        {/* ─ Section 1: Who to send to ─ */}
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                            <div style={{ width: '22px', height: '22px', borderRadius: '50%', background: '#0b132b', color: '#c9a84c', fontSize: '0.72rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>1</div>
                            <span style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0b132b' }}>Choose Recipients</span>
                          </div>

                          {/* Mode toggle */}
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '14px' }}>
                            {[
                              { mode: 'all', icon: '🌐', label: 'All Members', desc: `Everyone in your community (${notifyModal.members.length} people)` },
                              { mode: 'selected', icon: '🎯', label: 'Select Recipients', desc: 'Pick specific people or add emails manually' }
                            ].map(({ mode, icon, label, desc }) => (
                              <label key={mode} style={{
                                display: 'flex', flexDirection: 'column', gap: '4px',
                                cursor: 'pointer', padding: '12px 14px', borderRadius: '10px',
                                border: `2px solid ${notifyModal.recipientMode === mode ? '#c9a84c' : '#e2e8f0'}`,
                                background: notifyModal.recipientMode === mode ? '#fffbeb' : '#f8fafc',
                                transition: 'all 0.15s', boxShadow: notifyModal.recipientMode === mode ? '0 0 0 3px rgba(201,168,76,0.12)' : 'none'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <input type="radio" name="recipient_mode" value={mode}
                                    checked={notifyModal.recipientMode === mode}
                                    onChange={() => setNotifyModal(m => ({ ...m, recipientMode: mode }))}
                                    style={{ accentColor: '#c9a84c' }} />
                                  <span style={{ fontSize: '0.9rem' }}>{icon}</span>
                                  <strong style={{ fontSize: '0.85rem', color: '#0b132b' }}>{label}</strong>
                                </div>
                                <span style={{ fontSize: '0.75rem', color: '#64748b', paddingLeft: '22px', lineHeight: 1.4 }}>{desc}</span>
                              </label>
                            ))}
                          </div>

                          {/* Selected mode: member list + custom emails */}
                          {notifyModal.recipientMode === 'selected' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>

                              {/* Search + checklist */}
                              {notifyModal.members.length > 0 && (
                                <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden' }}>
                                  {/* Search bar */}
                                  <div style={{ padding: '10px 12px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>🔍</span>
                                    <input
                                      type="text"
                                      placeholder="Search by name or email…"
                                      value={notifyModal.memberSearch || ''}
                                      onChange={e => setNotifyModal(m => ({ ...m, memberSearch: e.target.value }))}
                                      style={{ border: 'none', background: 'transparent', outline: 'none', flex: 1, fontSize: '0.84rem', color: '#1e293b' }}
                                    />
                                    {selectedCount > 0 && (
                                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#c9a84c', background: '#fffbeb', padding: '2px 8px', borderRadius: '12px', border: '1px solid #c9a84c', whiteSpace: 'nowrap' }}>
                                        {selectedCount} selected
                                      </span>
                                    )}
                                  </div>

                                  {/* Select all / deselect all row */}
                                  <div style={{ padding: '8px 12px', background: '#f1f5f9', borderBottom: '1px solid #e2e8f0', display: 'flex', gap: '12px' }}>
                                    <button type="button" onClick={() => setNotifyModal(m => ({ ...m, selectedEmails: new Set(m.members.map(mb => mb.email)) }))}
                                      style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0369a1', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                                      ✅ Select all ({notifyModal.members.length})
                                    </button>
                                    <span style={{ color: '#cbd5e1' }}>|</span>
                                    <button type="button" onClick={() => setNotifyModal(m => ({ ...m, selectedEmails: new Set() }))}
                                      style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                                      ✕ Clear all
                                    </button>
                                  </div>

                                  {/* Member rows */}
                                  <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                                    {filteredMembers.length === 0 ? (
                                      <p style={{ margin: 0, padding: '14px 12px', color: '#94a3b8', fontSize: '0.83rem', textAlign: 'center' }}>No members match your search.</p>
                                    ) : filteredMembers.map(member => {
                                      const checked = notifyModal.selectedEmails?.has(member.email);
                                      return (
                                        <label key={member.email} style={{
                                          display: 'flex', alignItems: 'center', gap: '10px',
                                          padding: '9px 12px', cursor: 'pointer',
                                          background: checked ? '#fffbeb' : 'transparent',
                                          borderBottom: '1px solid #f1f5f9',
                                          transition: 'background 0.1s'
                                        }}>
                                          <input type="checkbox" checked={!!checked}
                                            onChange={() => setNotifyModal(m => {
                                              const next = new Set(m.selectedEmails);
                                              checked ? next.delete(member.email) : next.add(member.email);
                                              return { ...m, selectedEmails: next };
                                            })}
                                            style={{ accentColor: '#c9a84c', width: '15px', height: '15px', flexShrink: 0 }}
                                          />
                                          {/* Avatar initial */}
                                          <div style={{
                                            width: '30px', height: '30px', borderRadius: '50%', flexShrink: 0,
                                            background: checked ? '#c9a84c' : '#e2e8f0',
                                            color: checked ? '#0b132b' : '#64748b',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            fontSize: '0.72rem', fontWeight: 800, transition: 'all 0.15s'
                                          }}>
                                            {member.name.charAt(0).toUpperCase()}
                                          </div>
                                          <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ fontWeight: 600, fontSize: '0.84rem', color: '#0b132b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{member.name}</div>
                                            <div style={{ fontSize: '0.75rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{member.email}</div>
                                          </div>
                                          <span style={{ fontSize: '0.68rem', color: '#94a3b8', background: '#f1f5f9', padding: '2px 6px', borderRadius: '8px', flexShrink: 0, textTransform: 'capitalize' }}>
                                            {member.source?.replace('_', ' ') || 'member'}
                                          </span>
                                        </label>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {notifyModal.members.length === 0 && (
                                <div style={{ padding: '14px', background: '#fef9c3', border: '1px solid #fde68a', borderRadius: '8px', fontSize: '0.83rem', color: '#92400e' }}>
                                  ⚠️ No submission data found. You can still add emails manually below.
                                </div>
                              )}

                              {/* Custom email input */}
                              <div>
                                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#0b132b', marginBottom: '6px' }}>
                                  ✏️ Add Custom Emails
                                  <span style={{ fontWeight: 400, color: '#64748b', marginLeft: '6px' }}>(comma, semicolon, or new line separated)</span>
                                </label>
                                <textarea
                                  rows={3}
                                  placeholder={'john@example.com\naisha@company.org, ali@email.com'}
                                  value={notifyModal.customEmailsInput || ''}
                                  onChange={e => setNotifyModal(m => ({ ...m, customEmailsInput: e.target.value }))}
                                  className="form-input"
                                  style={{ width: '100%', resize: 'vertical', fontFamily: 'monospace', fontSize: '0.82rem', boxSizing: 'border-box' }}
                                />
                                {customCount > 0 && (
                                  <p style={{ margin: '4px 0 0', fontSize: '0.76rem', color: '#0369a1', fontWeight: 600 }}>
                                    ✅ {customCount} valid email{customCount !== 1 ? 's' : ''} detected
                                  </p>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* ─ Divider ─ */}
                        <div style={{ borderTop: '1px dashed #e2e8f0' }} />

                        {/* ─ Section 2: When to send ─ */}
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                            <div style={{ width: '22px', height: '22px', borderRadius: '50%', background: '#0b132b', color: '#c9a84c', fontSize: '0.72rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>2</div>
                            <span style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0b132b' }}>Choose Send Time</span>
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                            {[
                              { val: 'immediate', icon: '⚡', label: 'Send Now', desc: 'Emails go out immediately' },
                              { val: 'scheduled', icon: '🗓️', label: 'Schedule', desc: 'Pick a future date & time' }
                            ].map(({ val, icon, label, desc }) => (
                              <label key={val} style={{
                                display: 'flex', flexDirection: 'column', gap: '3px',
                                cursor: 'pointer', padding: '11px 13px', borderRadius: '10px',
                                border: `2px solid ${notifyModal.timing === val ? '#c9a84c' : '#e2e8f0'}`,
                                background: notifyModal.timing === val ? '#fffbeb' : '#f8fafc',
                                transition: 'all 0.15s', boxShadow: notifyModal.timing === val ? '0 0 0 3px rgba(201,168,76,0.12)' : 'none'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                                  <input type="radio" name="notify_timing_modal" value={val}
                                    checked={notifyModal.timing === val}
                                    onChange={() => setNotifyModal(m => ({ ...m, timing: val, sendAt: val === 'immediate' ? '' : m.sendAt }))}
                                    style={{ accentColor: '#c9a84c' }} />
                                  <span style={{ fontSize: '0.9rem' }}>{icon}</span>
                                  <strong style={{ fontSize: '0.84rem', color: '#0b132b' }}>{label}</strong>
                                </div>
                                <span style={{ fontSize: '0.74rem', color: '#64748b', paddingLeft: '20px' }}>{desc}</span>
                              </label>
                            ))}
                          </div>

                          {notifyModal.timing === 'scheduled' && (
                            <div style={{ marginTop: '12px', padding: '14px', background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0369a1' }}>🕐 Send at (your local time):</label>
                              <input
                                type="datetime-local"
                                className="form-input"
                                value={notifyModal.sendAt || ''}
                                min={new Date().toISOString().substring(0, 16)}
                                onChange={e => setNotifyModal(m => ({ ...m, sendAt: e.target.value }))}
                                style={{ fontSize: '0.88rem' }}
                              />
                              {notifyModal.sendAt ? (
                                <p style={{ margin: 0, fontSize: '0.76rem', color: '#0369a1', fontWeight: 600 }}>
                                  ✅ Will be dispatched automatically on {new Date(notifyModal.sendAt).toLocaleString()}
                                </p>
                              ) : (
                                <p style={{ margin: 0, fontSize: '0.76rem', color: '#dc2626', fontWeight: 600 }}>
                                  ⚠️ Please select a future date and time.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* ── Footer ── */}
                      <div style={{ padding: '16px 26px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', gap: '10px', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                        <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                          {canSubmit
                            ? `📨 Ready to send to ${totalRecipients} recipient${totalRecipients !== 1 ? 's' : ''}`
                            : notifyModal.recipientMode === 'selected' && totalRecipients === 0
                              ? '⚠️ Select at least one recipient'
                              : '⚠️ Select a scheduled time'}
                        </span>
                        <div style={{ display: 'flex', gap: '10px' }}>
                          <button className="btn btn-outline" onClick={() => setNotifyModal(null)}>Cancel</button>
                          <button
                            className="btn btn-accent"
                            onClick={handleNotifySubmit}
                            disabled={!canSubmit}
                            style={{
                              opacity: canSubmit ? 1 : 0.45,
                              cursor: canSubmit ? 'pointer' : 'not-allowed',
                              display: 'flex', alignItems: 'center', gap: '6px'
                            }}
                          >
                            {notifyModal.timing === 'scheduled' ? '📅 Schedule Email' : '✉️ Send Now'}
                          </button>
                        </div>
                      </div>

                    </div>
                  </div>
                );
              })()}

              {/* ════════════════════════════════════════
                  STARTING SOON (10-MIN) REMINDER MODAL
                  ════════════════════════════════════════ */}
              {reminderModal && (() => {
                const mode = reminderModal.audienceMode || 'all';
                const isAll = mode === 'all';
                const isRegistered = mode === 'registered';
                const isSelected = mode === 'selected';

                const allMembers = reminderModal.allMembers || [];
                const registeredAttendees = reminderModal.registeredAttendees || [];
                const poster = reminderModal.session?.photo;

                // Member pool for selection
                const pool = isRegistered ? registeredAttendees : allMembers;

                const query = (reminderModal.memberSearch || '').trim().toLowerCase();
                const filteredList = query
                  ? pool.filter(m => (m.name || '').toLowerCase().includes(query) || (m.email || '').toLowerCase().includes(query))
                  : pool;

                // Custom parsed emails count
                const customEmailsList = (reminderModal.customEmailsInput || '')
                  .split(/[,\n;]+/)
                  .map(e => e.trim().toLowerCase())
                  .filter(e => e.includes('@'));
                const customCount = customEmailsList.length;
                const selectedCount = reminderModal.selectedEmails?.size || 0;

                const totalRecipients = isSelected
                  ? (selectedCount + customCount)
                  : (isAll ? allMembers.length : registeredAttendees.length);

                return (
                  <div style={{
                    position: 'fixed', inset: 0, zIndex: 1000,
                    background: 'rgba(7,14,35,0.75)', backdropFilter: 'blur(6px)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px'
                  }} onClick={(e) => { if (e.target === e.currentTarget && !reminderModal.sending) setReminderModal(null); }}>

                    <div style={{
                      background: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '620px',
                      boxShadow: '0 32px 80px rgba(7,14,35,0.4)', overflow: 'hidden',
                      maxHeight: '92vh', display: 'flex', flexDirection: 'column'
                    }}>

                      {/* ── Header ── */}
                      <div style={{ background: 'linear-gradient(135deg, #0b132b 0%, #1e293b 100%)', padding: '22px 26px 18px', borderBottom: '3px solid #c9a84c', flexShrink: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                              <span style={{ color: '#c9a84c', fontSize: '1.05rem' }}>✦</span>
                              <h3 style={{ margin: 0, color: '#ffffff', fontSize: '1.12rem', fontWeight: 700, letterSpacing: '0.3px' }}>Session Starting Reminder</h3>
                              <span style={{ background: 'rgba(201, 168, 76, 0.18)', border: '1px solid #c9a84c', color: '#fcd34d', fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: '12px', textTransform: 'uppercase' }}>
                                {reminderModal.minutes}m Reminder
                              </span>
                            </div>
                            <p style={{ margin: 0, color: '#fcd34d', fontSize: '0.82rem', fontWeight: 600, lineHeight: 1.4 }}>
                              {reminderModal.session.title}
                            </p>
                          </div>
                          <button 
                            disabled={reminderModal.sending}
                            onClick={() => setReminderModal(null)} 
                            style={{
                              background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)',
                              color: '#fff', borderRadius: '8px', width: '32px', height: '32px',
                              cursor: 'pointer', fontSize: '1rem', lineHeight: 1, flexShrink: 0
                            }}
                          >✕</button>
                        </div>
                        <p style={{ margin: '8px 0 0', color: '#cbd5e1', fontSize: '0.78rem' }}>
                          Dispatches an official reminder email with the attached poster and Google Meet access link.
                        </p>
                      </div>

                      {/* ── Body ── */}
                      <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        
                        {/* Target Audience Selector Tabs */}
                        <div>
                          <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, color: '#0b132b', marginBottom: '8px' }}>
                            Target Audience
                          </label>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                            <button
                              type="button"
                              onClick={() => setReminderModal(prev => ({ ...prev, audienceMode: 'all' }))}
                              style={{
                                padding: '8px 6px', borderRadius: '8px', border: '1.5px solid',
                                borderColor: isAll ? '#0b132b' : '#e2e8f0',
                                background: isAll ? '#0b132b' : '#ffffff',
                                color: isAll ? '#fcd34d' : '#475569',
                                fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', textAlign: 'center',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px'
                              }}
                            >
                              <span>● Everyone ({allMembers.length})</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setReminderModal(prev => ({ ...prev, audienceMode: 'registered' }))}
                              style={{
                                padding: '8px 6px', borderRadius: '8px', border: '1.5px solid',
                                borderColor: isRegistered ? '#0b132b' : '#e2e8f0',
                                background: isRegistered ? '#0b132b' : '#ffffff',
                                color: isRegistered ? '#fcd34d' : '#475569',
                                fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', textAlign: 'center',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px'
                              }}
                            >
                              <span>● Registered ({registeredAttendees.length})</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setReminderModal(prev => ({ ...prev, audienceMode: 'selected' }))}
                              style={{
                                padding: '8px 6px', borderRadius: '8px', border: '1.5px solid',
                                borderColor: isSelected ? '#0b132b' : '#e2e8f0',
                                background: isSelected ? '#0b132b' : '#ffffff',
                                color: isSelected ? '#fcd34d' : '#475569',
                                fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', textAlign: 'center',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px'
                              }}
                            >
                              <span>✎ Select People ({selectedCount + customCount})</span>
                            </button>
                          </div>
                          <p style={{ margin: '6px 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                            {isAll && '● Sends to all unique email submitters across applications, contacts, and registrations.'}
                            {isRegistered && '● Sends strictly to attendees who registered specifically for this session.'}
                            {isSelected && '● Allows you to select individual members with checkboxes and/or add custom email addresses.'}
                          </p>
                        </div>

                        {/* Specific Selection Section (When 'selected' tab is active) */}
                        {isSelected && (
                          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px' }}>
                            
                            {/* Select / Clear All Controls */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                              <div style={{ display: 'flex', gap: '12px', fontSize: '0.78rem' }}>
                                <button
                                  type="button"
                                  onClick={() => setReminderModal(prev => ({ ...prev, selectedEmails: new Set(allMembers.map(m => m.email)) }))}
                                  style={{ background: 'none', border: 'none', color: '#0369a1', fontWeight: 600, cursor: 'pointer', padding: 0 }}
                                >
                                  ✓ Select all ({allMembers.length})
                                </button>
                                <span style={{ color: '#cbd5e1' }}>|</span>
                                <button
                                  type="button"
                                  onClick={() => setReminderModal(prev => ({ ...prev, selectedEmails: new Set() }))}
                                  style={{ background: 'none', border: 'none', color: '#64748b', fontWeight: 600, cursor: 'pointer', padding: 0 }}
                                >
                                  ✕ Clear
                                </button>
                              </div>
                              <span style={{ fontSize: '0.75rem', color: '#0b132b', fontWeight: 700, background: '#fef3c7', padding: '2px 8px', borderRadius: '6px' }}>
                                {selectedCount} selected
                              </span>
                            </div>

                            {/* Member Search */}
                            <input
                              type="text"
                              className="form-input"
                              placeholder="Search member by name or email..."
                              value={reminderModal.memberSearch || ''}
                              onChange={(e) => setReminderModal(prev => ({ ...prev, memberSearch: e.target.value }))}
                              style={{ fontSize: '0.8rem', padding: '6px 10px', marginBottom: '8px' }}
                            />

                            {/* Checkbox Member List */}
                            <div style={{
                              maxHeight: '140px', overflowY: 'auto', border: '1px solid #cbd5e1',
                              borderRadius: '6px', background: '#ffffff', display: 'flex', flexDirection: 'column'
                            }}>
                              {filteredList.length === 0 ? (
                                <p style={{ margin: 0, padding: '12px', color: '#94a3b8', fontSize: '0.8rem', textAlign: 'center' }}>No members match your search.</p>
                              ) : filteredList.map((m, idx) => {
                                const checked = reminderModal.selectedEmails?.has(m.email);
                                return (
                                  <label
                                    key={idx}
                                    style={{
                                      display: 'flex', alignItems: 'center', gap: '10px',
                                      padding: '7px 10px', cursor: 'pointer',
                                      background: checked ? '#fffbeb' : 'transparent',
                                      borderBottom: '1px solid #f1f5f9'
                                    }}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={!!checked}
                                      onChange={() => setReminderModal(prev => {
                                        const next = new Set(prev.selectedEmails);
                                        checked ? next.delete(m.email) : next.add(m.email);
                                        return { ...prev, selectedEmails: next };
                                      })}
                                      style={{ accentColor: '#c9a84c', width: '15px', height: '15px', flexShrink: 0 }}
                                    />
                                    <div style={{
                                      width: '26px', height: '26px', borderRadius: '50%', flexShrink: 0,
                                      background: checked ? '#0b132b' : '#e2e8f0',
                                      color: checked ? '#c9a84c' : '#475569',
                                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                                      fontSize: '0.72rem', fontWeight: 800
                                    }}>
                                      {m.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                      <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.name}</div>
                                      <div style={{ fontSize: '0.73rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.email}</div>
                                    </div>
                                    {m.source && (
                                      <span style={{ fontSize: '0.66rem', color: '#64748b', background: '#f1f5f9', padding: '1px 6px', borderRadius: '4px', flexShrink: 0 }}>
                                        {m.source}
                                      </span>
                                    )}
                                  </label>
                                );
                              })}
                            </div>

                            {/* Custom Email Input */}
                            <div style={{ marginTop: '12px' }}>
                              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#0b132b', marginBottom: '4px' }}>
                                Add Custom Emails <span style={{ fontWeight: 400, color: '#64748b' }}>(comma or line separated)</span>
                              </label>
                              <textarea
                                rows={2}
                                placeholder="name@company.org, attendee@example.com"
                                value={reminderModal.customEmailsInput || ''}
                                onChange={(e) => setReminderModal(prev => ({ ...prev, customEmailsInput: e.target.value }))}
                                className="form-input"
                                style={{ width: '100%', fontSize: '0.8rem', fontFamily: 'monospace', padding: '6px 10px', resize: 'vertical' }}
                              />
                              {customCount > 0 && (
                                <span style={{ fontSize: '0.74rem', color: '#0369a1', fontWeight: 600, display: 'block', marginTop: '2px' }}>
                                  ✓ {customCount} custom email{customCount === 1 ? '' : 's'} entered
                                </span>
                              )}
                            </div>

                          </div>
                        )}

                        {/* Recipient Roster Preview (for 'all' and 'registered' modes) */}
                        {!isSelected && (
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                              <label style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0b132b' }}>
                                {isAll ? 'Recipients from All Submissions' : 'Registered Attendees'} ({filteredList.length})
                              </label>
                              <span style={{ fontSize: '0.74rem', color: '#64748b' }}>
                                {isAll ? 'All verified emails' : 'Filtered by session registration'}
                              </span>
                            </div>

                            {pool.length > 5 && (
                              <input
                                type="text"
                                className="form-input"
                                placeholder="Filter list by name or email..."
                                value={reminderModal.memberSearch || ''}
                                onChange={(e) => setReminderModal(prev => ({ ...prev, memberSearch: e.target.value }))}
                                style={{ fontSize: '0.8rem', padding: '5px 10px', marginBottom: '8px' }}
                              />
                            )}

                            {filteredList.length > 0 ? (
                              <div style={{
                                maxHeight: '130px', overflowY: 'auto', border: '1px solid #e2e8f0',
                                borderRadius: '8px', padding: '6px', background: '#f8fafc',
                                display: 'flex', flexDirection: 'column', gap: '4px'
                              }}>
                                {filteredList.map((att, idx) => (
                                  <div key={idx} style={{
                                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                    padding: '5px 10px', background: '#ffffff', borderRadius: '6px',
                                    border: '1px solid #e2e8f0', fontSize: '0.8rem'
                                  }}>
                                    <div>
                                      <strong style={{ color: '#0f172a' }}>{att.name}</strong>
                                      <span style={{ color: '#64748b', marginLeft: '6px' }}>&lt;{att.email}&gt;</span>
                                    </div>
                                    {att.source && (
                                      <span style={{ fontSize: '0.66rem', background: '#f1f5f9', color: '#475569', padding: '1px 6px', borderRadius: '4px' }}>
                                        {att.source}
                                      </span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div style={{ padding: '14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', textAlign: 'center' }}>
                                <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>
                                  {query ? 'No matching recipients found.' : (isAll ? 'No email submissions found.' : 'No registrations found for this session yet.')}
                                </p>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Session Poster Status */}
                        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px', display: 'flex', alignItems: 'center', gap: '14px' }}>
                          {poster ? (
                            <img 
                              src={poster} 
                              alt="Poster preview" 
                              style={{ width: '56px', height: '56px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #cbd5e1', flexShrink: 0 }} 
                            />
                          ) : (
                            <div style={{ width: '56px', height: '56px', background: '#f1f5f9', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.78rem', color: '#94a3b8', flexShrink: 0, border: '1px dashed #cbd5e1' }}>
                              No Image
                            </div>
                          )}
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <strong style={{ fontSize: '0.85rem', color: '#0f172a' }}>Session Poster</strong>
                              {poster ? (
                                <span style={{ background: '#dcfce7', color: '#166534', fontSize: '0.68rem', fontWeight: 600, padding: '1px 6px', borderRadius: '4px' }}>✓ Attached</span>
                              ) : (
                                <span style={{ background: '#fee2e2', color: '#991b1b', fontSize: '0.68rem', fontWeight: 600, padding: '1px 6px', borderRadius: '4px' }}>No Poster</span>
                              )}
                            </div>
                            <span style={{ fontSize: '0.76rem', color: '#64748b', display: 'block', marginTop: '2px' }}>
                              {poster ? 'The poster image will be embedded at the top of the reminder email.' : 'You can attach a cover photo in Edit Session.'}
                            </span>
                          </div>
                        </div>

                        {/* Google Meet Link Check / Override */}
                        <div>
                          <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, color: '#0b132b', marginBottom: '6px' }}>
                            Google Meet Room Link
                          </label>
                          <input 
                            type="url"
                            className="form-input"
                            placeholder="https://meet.google.com/xxx-xxxx-xxx"
                            value={reminderModal.customMeetLink || ''}
                            onChange={(e) => setReminderModal(prev => ({ ...prev, customMeetLink: e.target.value }))}
                            style={{ fontSize: '0.85rem', padding: '8px 12px' }}
                          />
                          {!reminderModal.customMeetLink && (
                            <span style={{ fontSize: '0.76rem', color: '#b91c1c', display: 'block', marginTop: '4px' }}>
                              ● Note: No meeting link attached. Paste the Google Meet URL so recipients can join the room directly.
                            </span>
                          )}
                        </div>

                        {/* Reminder Lead Time */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <label style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0b132b', whiteSpace: 'nowrap' }}>
                            Lead Time:
                          </label>
                          <select
                            value={reminderModal.minutes || 10}
                            onChange={(e) => setReminderModal(prev => ({ ...prev, minutes: parseInt(e.target.value, 10) }))}
                            className="form-input"
                            style={{ width: 'auto', padding: '6px 12px', fontSize: '0.84rem' }}
                          >
                            <option value={10}>10 minutes before start (Standard)</option>
                            <option value={15}>15 minutes before start</option>
                            <option value={30}>30 minutes before start</option>
                            <option value={5}>5 minutes before start (Urgent)</option>
                          </select>
                        </div>

                      </div>

                      {/* ── Footer ── */}
                      <div style={{ padding: '14px 24px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                        <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                          {totalRecipients > 0 ? `Targeting ${totalRecipients} recipient${totalRecipients === 1 ? '' : 's'}` : 'Select at least one recipient'}
                        </span>
                        <div style={{ display: 'flex', gap: '10px' }}>
                          <button 
                            disabled={reminderModal.sending}
                            className="btn btn-outline" 
                            onClick={() => setReminderModal(null)}
                          >
                            Cancel
                          </button>
                          <button
                            className="btn btn-accent"
                            onClick={handleSendReminderSubmit}
                            disabled={reminderModal.sending || totalRecipients === 0}
                            style={{
                              background: '#0b132b',
                              borderColor: '#c9a84c',
                              color: '#f6d887',
                              opacity: (reminderModal.sending || totalRecipients === 0) ? 0.5 : 1,
                              cursor: (reminderModal.sending || totalRecipients === 0) ? 'not-allowed' : 'pointer',
                              display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600
                            }}
                          >
                            {reminderModal.sending ? 'Sending...' : `Send ${reminderModal.minutes}m Reminder`}
                          </button>
                        </div>
                      </div>

                    </div>
                  </div>
                );
              })()}


              {/* Sessions Table */}
              {sessionSubTab === 'list' && (
                <div className="admin-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: '12px', flexWrap: 'wrap' }}>
                    <div className="admin-box-title" style={{ margin: 0 }}>Existing Sessions ({sessions.length})</div>
                  <div style={{ display: 'flex', gap: '10px', flex: 1, maxWidth: '400px' }}>
                    <input 
                      type="text" 
                      placeholder="Search sessions or presenters..." 
                      className="form-input" 
                      value={sessionSearch} 
                      onChange={e => { setSessionSearch(e.target.value); setSessionPage(1); }} 
                    />
                    <select className="form-input" value={sessionFilter} onChange={e => { setSessionFilter(e.target.value); setSessionPage(1); }} style={{ width: '130px' }}>
                      <option value="all">All</option>
                      <option value="upcoming">Upcoming</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>

                <div className="table-responsive">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Title</th>
                        <th>Presenter</th>
                        <th>Date & Time</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedSessions.map(s => (
                        <tr key={s.id}>
                          <td><strong>{s.title}</strong></td>
                          <td>{s.presenter}</td>
                          <td>{s.date} {s.time ? `(${s.time})` : ''}</td>
                          <td>
                            <span style={{
                              padding: '3px 8px', borderRadius: '10px', fontSize: '0.75rem', fontWeight: 600,
                              background: s.status === 'upcoming' ? '#FEF3C7' : (s.status === 'cancelled' ? '#FEE2E2' : '#E2E8F0'),
                              color: s.status === 'upcoming' ? '#D97706' : (s.status === 'cancelled' ? '#991B1B' : '#475569')
                            }}>
                              {s.status === 'upcoming' ? 'Upcoming' : (s.status === 'cancelled' ? 'Cancelled' : 'Completed')}
                            </span>
                            {s.photo && (
                              <span 
                                title="Session Poster Attached" 
                                style={{
                                  display: 'inline-flex', alignItems: 'center', marginLeft: '6px',
                                  padding: '2px 6px', borderRadius: '6px', fontSize: '0.72rem',
                                  fontWeight: 600, background: '#fef3c7', color: '#b45309'
                                }}
                              >
                                ✓ Poster
                              </span>
                            )}
                            {(s.googleMeetLink || s.meetLink || s.google_meet_link) && (
                              <a
                                href={s.googleMeetLink || s.meetLink || s.google_meet_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  display: 'inline-block',
                                  marginLeft: '6px',
                                  padding: '2px 6px',
                                  borderRadius: '6px',
                                  fontSize: '0.72rem',
                                  fontWeight: 600,
                                  background: '#EFF6FF',
                                  color: '#1D4ED8',
                                  textDecoration: 'none'
                                }}
                                title="Google Meet Link Attached"
                              >
                                Meet Link ↗
                              </a>
                            )}
                            {s.reminder_10m_status === 'sent' ? (
                              <span 
                                style={{
                                  display: 'inline-flex', alignItems: 'center', marginLeft: '6px',
                                  padding: '2px 6px', borderRadius: '6px', fontSize: '0.72rem',
                                  fontWeight: 600, background: '#dcfce7', color: '#166534'
                                }}
                                title="10-minute starting soon reminder was sent"
                              >
                                ✓ 10m Sent
                              </span>
                            ) : s.reminder_10m_enabled !== false ? (
                              <span 
                                style={{
                                  display: 'inline-flex', alignItems: 'center', marginLeft: '6px',
                                  padding: '2px 6px', borderRadius: '6px', fontSize: '0.72rem',
                                  fontWeight: 600, background: '#e0f2fe', color: '#0369a1'
                                }}
                                title={`Auto reminder active: ${s.reminder_10m_minutes || 10}m before session to ${s.reminder_10m_audience === 'registered' ? 'registered attendees' : 'everyone'}`}
                              >
                                ● {s.reminder_10m_minutes || 10}m Auto ({s.reminder_10m_audience === 'registered' ? 'Reg' : 'All'})
                              </span>
                            ) : (
                              <span 
                                style={{
                                  display: 'inline-flex', alignItems: 'center', marginLeft: '6px',
                                  padding: '2px 6px', borderRadius: '6px', fontSize: '0.72rem',
                                  fontWeight: 500, background: '#f1f5f9', color: '#64748b'
                                }}
                                title="Automated reminder disabled"
                              >
                                10m Off
                              </span>
                            )}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', alignItems: 'center', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                onClick={() => handleOpenReminderModal(s)}
                                className="btn-table"
                                style={{
                                  backgroundColor: '#0b132b',
                                  color: '#f6d887',
                                  border: '1px solid #c9a84c',
                                  fontWeight: 600,
                                  whiteSpace: 'nowrap'
                                }}
                                title="Send starting soon reminder with poster & meet link"
                              >
                                ● 10m Reminder
                              </button>
                              <button
                                type="button"
                                onClick={() => handleNotifySessionMembers(s)}
                                disabled={notifyingSessionId === s.id}
                                className="btn-table"
                                style={{
                                  backgroundColor: '#0b132b',
                                  color: '#c9a84c',
                                  border: '1px solid #c9a84c',
                                  fontWeight: 600,
                                  opacity: notifyingSessionId === s.id ? 0.6 : 1,
                                  whiteSpace: 'nowrap'
                                }}
                                title="Send email reminder to all community members & applicants"
                              >
                                {notifyingSessionId === s.id ? 'Sending...' : '✉ Announce'}
                              </button>
                              <button onClick={() => startEditSession(s)} className="btn-table edit">Edit</button>
                              <button onClick={() => handleDeleteSession(s.id)} className="btn-table delete">Delete</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filteredSessions.length === 0 && (
                        <tr>
                          <td colSpan="5" style={{ textAlign: 'center', color: '#64748b', padding: '30px' }}>
                            No sessions found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {totalSessionPages > 1 && (
                  <div className="pagination" style={{ marginTop: '16px' }}>
                    <button onClick={() => setSessionPage(p => Math.max(1, p - 1))} disabled={sessionPage === 1}>&larr; Prev</button>
                    <span>Page {sessionPage} of {totalSessionPages}</span>
                    <button onClick={() => setSessionPage(p => Math.min(totalSessionPages, p + 1))} disabled={sessionPage === totalSessionPages}>Next &rarr;</button>
                  </div>
                )}
                </div>
              )}
            </div>
          )}

          {/* TAB: BLOGS & ARTICLES MANAGER */}
          {activeTab === 'blog' && (
            <div>
              <div className="admin-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h2>Blogs & Articles Manager</h2>
                  <p style={{ color: '#64748b', margin: '4px 0 0 0', fontSize: '0.88rem' }}>
                    Publish, manage, and edit blog articles, session highlights, and movement posts.
                  </p>
                </div>
                <button
                  onClick={() => {
                    if (blogSubTab === 'create') {
                      setBlogSubTab('list');
                    } else {
                      startAddBlog();
                      setBlogSubTab('create');
                    }
                  }}
                  className="btn btn-accent"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  {blogSubTab === 'create' ? 'View All Blogs' : '+ Publish New Article / Blog'}
                </button>
              </div>

              {/* Sub-Tabs Navigation */}
              <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
                <button
                  type="button"
                  onClick={() => setBlogSubTab('list')}
                  style={{
                    background: blogSubTab === 'list' ? '#0f172a' : '#e2e8f0',
                    color: blogSubTab === 'list' ? '#ffffff' : '#334155',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '8px 16px',
                    fontSize: '0.85rem',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                >
                  Published Articles ({blog.length})
                </button>
                <button
                  type="button"
                  onClick={() => { startAddBlog(); }}
                  style={{
                    background: blogSubTab === 'create' ? '#c9a84c' : '#e2e8f0',
                    color: blogSubTab === 'create' ? '#0f172a' : '#334155',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '8px 16px',
                    fontSize: '0.85rem',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                >
                  Publish New Article
                </button>
              </div>

              {/* Add / Edit Blog Form */}
              {blogSubTab === 'create' && (
                <div className="admin-box" style={{ marginBottom: '24px' }}>
                  <div className="admin-box-title">{editingBlog && !editingBlog.isNew ? 'Edit Blog Article' : 'Publish New Blog / Article'}</div>
                  <form onSubmit={handleBlogSubmit}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                      <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                        <label className="form-label">Article Title *</label>
                        <input
                          type="text"
                          className="form-input"
                          required
                          placeholder="e.g. Highlights from Session #4"
                          value={blogForm.title}
                          onChange={(e) => setBlogForm({ ...blogForm, title: e.target.value })}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Author *</label>
                        <input
                          type="text"
                          className="form-input"
                          required
                          placeholder="Intellect Circle Editorial"
                          value={blogForm.author}
                          onChange={(e) => setBlogForm({ ...blogForm, author: e.target.value })}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Date *</label>
                        <input
                          type="date"
                          className="form-input"
                          required
                          value={blogForm.published_at}
                          onChange={(e) => setBlogForm({ ...blogForm, published_at: e.target.value })}
                        />
                      </div>
                      <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                        <label className="form-label">Cover Image</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '8px' }}>
                          {blogForm.cover_image && (
                            <div style={{ position: 'relative', flexShrink: 0 }}>
                              <div style={{ width: '80px', height: '50px', borderRadius: '6px', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                                <img src={blogForm.cover_image} alt="Cover" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                              </div>
                              <button
                                type="button"
                                title="Remove cover image"
                                onClick={() => setBlogForm(prev => ({ ...prev, cover_image: '' }))}
                                style={{ position: 'absolute', top: '-6px', right: '-6px', width: '18px', height: '18px', borderRadius: '50%', background: '#e53e3e', color: '#fff', border: 'none', fontSize: '11px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
                              >×</button>
                            </div>
                          )}
                          <div style={{ flex: 1 }}>
                            <input
                              type="file"
                              accept="image/*"
                              className="form-input"
                              style={{ padding: '5px' }}
                              onChange={(e) => {
                                const file = e.target.files[0];
                                if (!file) return;
                                handleFileUpload(file, (url) => setBlogForm(prev => ({ ...prev, cover_image: url })));
                              }}
                            />
                          </div>
                        </div>
                        <div className="media-input-group">
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Or paste image URL..."
                            value={blogForm.cover_image}
                            onChange={(e) => setBlogForm({ ...blogForm, cover_image: e.target.value })}
                          />
                          <button type="button" onClick={() => triggerMediaPicker(url => setBlogForm(prev => ({ ...prev, cover_image: url })))} className="btn-select-media">Library</button>
                        </div>
                      </div>
                      <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                        <label className="form-label">Short Excerpt *</label>
                        <textarea
                          className="form-input"
                          rows="2"
                          required
                          placeholder="Brief preview text for cards..."
                          value={blogForm.excerpt}
                          onChange={(e) => setBlogForm({ ...blogForm, excerpt: e.target.value })}
                        />
                      </div>
                      <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                          <label className="form-label" style={{ margin: 0 }}>Full Article Content *</label>
                          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                            Word features + code blocks, callouts, tables &amp; media
                          </span>
                        </div>
                        <RichTextEditor
                          value={blogForm.content}
                          onChange={(content) => setBlogForm(prev => ({ ...prev, content }))}
                          triggerMediaPicker={triggerMediaPicker}
                          placeholder="Write your article here with rich headings, paragraph spacing, code blocks, tables, images, and formatting..."
                          articleMetadata={{
                            title: blogForm.title,
                            author: blogForm.author,
                            published_at: blogForm.published_at,
                            cover_image: blogForm.cover_image,
                            excerpt: blogForm.excerpt
                          }}
                        />
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
                      <button type="submit" className="btn btn-accent">
                        {editingBlog && !editingBlog.isNew ? 'Update Article' : 'Publish Article'}
                      </button>
                      <button type="button" className="btn btn-outline" onClick={() => { setEditingBlog(null); setBlogSubTab('list'); }}>
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Blog Table */}
              {blogSubTab === 'list' && (
                <div className="admin-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <div className="admin-box-title" style={{ margin: 0 }}>Published Articles & Blogs ({blog.length})</div>
                    <input 
                      type="text" 
                      placeholder="Search blogs or authors..." 
                      className="form-input" 
                      style={{ maxWidth: '280px' }}
                      value={blogSearch} 
                      onChange={e => { setBlogSearch(e.target.value); setBlogPage(1); }} 
                    />
                  </div>

                  <div className="table-responsive">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Title</th>
                          <th>Author</th>
                          <th>Category</th>
                          <th>Date</th>
                          <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedBlogs.map(b => (
                          <tr key={b.id}>
                            <td><strong>{b.title}</strong></td>
                            <td>{b.author}</td>
                            <td><span className="log-action-badge">{b.category || 'Blog'}</span></td>
                            <td>{b.date}</td>
                            <td style={{ textAlign: 'right' }}>
                              <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                                <button onClick={() => startEditBlog(b)} className="btn-table edit">Edit</button>
                                <button onClick={() => handleDeleteBlog(b.id)} className="btn-table delete">Delete</button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {filteredBlogs.length === 0 && (
                          <tr>
                            <td colSpan="5" style={{ textAlign: 'center', color: '#64748b', padding: '30px' }}>
                              No blog articles found.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {totalBlogPages > 1 && (
                    <div className="pagination" style={{ marginTop: '16px' }}>
                      <button onClick={() => setBlogPage(p => Math.max(1, p - 1))} disabled={blogPage === 1}>&larr; Prev</button>
                      <span>Page {blogPage} of {totalBlogPages}</span>
                      <button onClick={() => setBlogPage(p => Math.min(totalBlogPages, p + 1))} disabled={blogPage === totalBlogPages}>Next &rarr;</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB: HIERARCHY & TEAM MANAGER */}
          {activeTab === 'team' && (
            <div>
              <div className="admin-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h2>Hierarchy &amp; Team Manager</h2>
                  <p style={{ color: '#64748b', margin: '4px 0 0 0', fontSize: '0.88rem' }}>
                    Manage leadership team profiles, roles, and hierarchy order.
                  </p>
                </div>
                <button
                  onClick={() => setTeamSubTab(teamSubTab === 'create' ? 'list' : 'create')}
                  className="btn btn-accent"
                >
                  {teamSubTab === 'create' ? '← Back to Team List' : '+ Add New Member'}
                </button>
              </div>

              {/* Sub-tabs */}
              <div style={{ display: 'flex', gap: '0', borderBottom: '2px solid #e2e8f0', marginBottom: '24px' }}>
                <button
                  onClick={() => setTeamSubTab('list')}
                  style={{
                    padding: '9px 20px', fontSize: '0.85rem', fontWeight: '600', border: 'none', background: 'none', cursor: 'pointer',
                    borderBottom: teamSubTab === 'list' ? '2px solid var(--accent-color)' : '2px solid transparent',
                    color: teamSubTab === 'list' ? 'var(--accent-color)' : '#64748b', marginBottom: '-2px'
                  }}
                >
                  Current Members ({team.length})
                </button>
                <button
                  onClick={() => { startAddMember(); setTeamSubTab('create'); }}
                  style={{
                    padding: '9px 20px', fontSize: '0.85rem', fontWeight: '600', border: 'none', background: 'none', cursor: 'pointer',
                    borderBottom: teamSubTab === 'create' ? '2px solid var(--accent-color)' : '2px solid transparent',
                    color: teamSubTab === 'create' ? 'var(--accent-color)' : '#64748b', marginBottom: '-2px'
                  }}
                >
                  Add New Member
                </button>
              </div>

              {/* ADD / EDIT MEMBER FORM */}
              {teamSubTab === 'create' && (
                <div className="admin-box" style={{ maxWidth: '720px' }}>
                  <div className="admin-box-title" style={{ marginBottom: '18px' }}>{editingMember && !editingMember.isNew ? 'Edit Leadership Member' : 'Add New Leadership Member'}</div>
                  <form onSubmit={handleMemberSubmit}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                      <div className="form-group">
                        <label className="form-label">Full Name *</label>
                        <input
                          type="text"
                          className="form-input"
                          required
                          placeholder="Ahmad Yasin"
                          value={memberForm.name}
                          onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })}
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label">Designation / Role *</label>
                        <input
                          type="text"
                          className="form-input"
                          required
                          placeholder="Founder & President, Intellect Circles"
                          value={memberForm.role}
                          onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value })}
                        />
                      </div>

                      <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                        <label className="form-label">Short Biography</label>
                        <textarea
                          className="form-input"
                          rows="3"
                          placeholder="A student of knowledge and a builder at heart..."
                          value={memberForm.bio}
                          onChange={(e) => setMemberForm({ ...memberForm, bio: e.target.value })}
                        />
                      </div>

                      {/* Profile Photo Upload & Preview Card */}
                      <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                        <label className="form-label">Profile Photo</label>
                        <div style={{ padding: '16px', border: '1px dashed #cbd5e1', borderRadius: '8px', background: '#f8fafc' }}>
                          {/* Image Preview Box */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '14px' }}>
                            <div style={{ position: 'relative', width: '64px', height: '64px' }}>
                              {memberForm.photo ? (
                                <img src={memberForm.photo} alt="Preview" style={{ width: '64px', height: '64px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #c9a84c' }} />
                              ) : (
                                <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#e2e8f0', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.75rem', textAlign: 'center' }}>
                                  Preview
                                </div>
                              )}
                              {memberForm.photo && (
                                <button
                                  type="button"
                                  onClick={() => setMemberForm(prev => ({ ...prev, photo: '' }))}
                                  style={{ position: 'absolute', top: '-4px', right: '-4px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: '50%', width: '20px', height: '20px', fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}
                                  title="Clear Photo"
                                >
                                  &times;
                                </button>
                              )}
                            </div>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: '0.8rem', fontWeight: '600', color: '#334155', marginBottom: '4px' }}>Upload File or Paste Image Link</div>
                              <input
                                type="file"
                                accept="image/*"
                                className="form-input"
                                style={{ padding: '4px 8px', fontSize: '0.78rem' }}
                                onChange={(e) => {
                                  const file = e.target.files[0];
                                  if (file) {
                                    handleFileUpload(file, (url) => setMemberForm(prev => ({ ...prev, photo: url })));
                                  }
                                }}
                              />
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <input
                              type="text"
                              className="form-input"
                              placeholder="Or select from Media Library / paste URL"
                              value={memberForm.photo}
                              onChange={(e) => setMemberForm(prev => ({ ...prev, photo: e.target.value }))}
                              style={{ flex: 1 }}
                            />
                            <button
                              type="button"
                              onClick={() => triggerMediaPicker(url => setMemberForm(prev => ({ ...prev, photo: url })))}
                              className="btn-select-media"
                              style={{ whiteSpace: 'nowrap' }}
                            >
                              Media Library
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                        <label className="form-label">Skills &amp; Expertises (comma-separated)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="e.g. Leadership, Web Development, Community Building"
                          value={Array.isArray(memberForm.skills) ? memberForm.skills.join(', ') : memberForm.skills || ''}
                          onChange={(e) => setMemberForm({ ...memberForm, skills: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                      <button type="submit" className="btn btn-accent">{editingMember && !editingMember.isNew ? 'Update Member' : 'Add Member'}</button>
                      <button type="button" className="btn btn-outline" onClick={() => { setEditingMember(null); setTeamSubTab('list'); }}>Cancel</button>
                    </div>
                  </form>
                </div>
              )}

              {/* TEAM MEMBERS LIST — name, role, photo only */}
              {teamSubTab === 'list' && (
                <div>
                  {team.length === 0 ? (
                    <div className="admin-box" style={{ textAlign: 'center', padding: '60px 20px' }}>
                      <TeamIcon style={{ width: '48px', height: '48px', color: 'var(--accent-color)', marginBottom: '14px' }} />
                      <h3 style={{ color: 'var(--primary-dark)', marginBottom: '8px' }}>No Team Members Yet</h3>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Click &quot;Add New Member&quot; to get started.</p>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '16px' }}>
                      {[...team].sort((a, b) => (a.order || 0) - (b.order || 0)).map(m => (
                        <div key={m.id} className="admin-box" style={{ padding: '20px', textAlign: 'center', position: 'relative' }}>
                          {m.photoUrl ? (
                            <img src={m.photoUrl} alt={m.name} style={{ width: '72px', height: '72px', borderRadius: '50%', objectFit: 'cover', margin: '0 auto 12px auto', display: 'block', border: '3px solid #e2e8f0' }} />
                          ) : (
                            <div style={{ width: '72px', height: '72px', borderRadius: '50%', background: 'var(--accent-color)', color: '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '1.4rem', margin: '0 auto 12px auto', border: '3px solid #e2e8f0' }}>
                              {m.name ? m.name.charAt(0).toUpperCase() : 'M'}
                            </div>
                          )}
                          <div style={{ fontWeight: '700', fontSize: '0.95rem', color: '#0f172a', marginBottom: '4px' }}>{m.name}</div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b', background: '#f1f5f9', borderRadius: '20px', padding: '3px 10px', display: 'inline-block', marginBottom: '14px' }}>{m.role}</div>
                          <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                            <button onClick={() => startEditMember(m)} className="btn-table edit" style={{ flex: 1 }}>Edit</button>
                            <button onClick={() => handleDeleteMember(m.id)} className="btn-table delete" style={{ flex: 1 }}>Delete</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}


          {/* TAB: STATS & VALUES MANAGER */}
          {activeTab === 'stats' && (
            <form onSubmit={handleStatsSave}>
              <div className="admin-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h2>Stats &amp; Core Movement Values</h2>
                  <p style={{ color: '#64748b', margin: '4px 0 0 0', fontSize: '0.88rem' }}>
                    Configure the key impact metrics and core values displayed across the platform.
                  </p>
                </div>
                <button type="submit" className="btn btn-accent">Save Stats &amp; Values</button>
              </div>

              {/* 4 Cards Grid for Stats */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px', marginBottom: '24px' }}>
                {/* CARD 1: Members */}
                <div className="admin-box" style={{ padding: '20px' }}>
                  <div className="admin-box-title" style={{ color: '#c9a84c', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                    <StatsIcon style={{ width: '18px', height: '18px' }} /> Members
                  </div>
                  <div className="form-group" style={{ marginBottom: '10px' }}>
                    <label className="form-label">Display Label</label>
                    <input
                      type="text"
                      name="statMembersLabel"
                      className="form-input"
                      defaultValue={data.home?.stats?.find(s => s.id === 'members')?.label || 'Active Members'}
                      placeholder="e.g. Active Members"
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Count / Value</label>
                    <input
                      type="text"
                      name="statMembersVal"
                      className="form-input"
                      defaultValue={data.home?.stats?.find(s => s.id === 'members')?.value || '5,000+'}
                      placeholder="e.g. 5,000+"
                    />
                  </div>
                </div>

                {/* CARD 2: Sessions Held */}
                <div className="admin-box" style={{ padding: '20px' }}>
                  <div className="admin-box-title" style={{ color: '#3b82f6', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                    <CalendarIcon style={{ width: '18px', height: '18px' }} /> Sessions Held
                  </div>
                  <div className="form-group" style={{ marginBottom: '10px' }}>
                    <label className="form-label">Display Label</label>
                    <input
                      type="text"
                      name="statSessionsLabel"
                      className="form-input"
                      defaultValue={data.home?.stats?.find(s => s.id === 'sessions')?.label || 'Sessions Held'}
                      placeholder="e.g. Sessions Held"
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Count / Value</label>
                    <input
                      type="text"
                      name="statSessionsVal"
                      className="form-input"
                      defaultValue={data.home?.stats?.find(s => s.id === 'sessions')?.value || '50+'}
                      placeholder="e.g. 50+"
                    />
                  </div>
                </div>

                {/* CARD 3: Topics Covered */}
                <div className="admin-box" style={{ padding: '20px' }}>
                  <div className="admin-box-title" style={{ color: '#10b981', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                    <BookOpenIcon style={{ width: '18px', height: '18px' }} /> Topics Covered
                  </div>
                  <div className="form-group" style={{ marginBottom: '10px' }}>
                    <label className="form-label">Display Label</label>
                    <input
                      type="text"
                      name="statTopicsLabel"
                      className="form-input"
                      defaultValue={data.home?.stats?.find(s => s.id === 'topics')?.label || 'Topics Covered'}
                      placeholder="e.g. Topics Covered"
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Count / Value</label>
                    <input
                      type="text"
                      name="statTopicsVal"
                      className="form-input"
                      defaultValue={data.home?.stats?.find(s => s.id === 'topics')?.value || '100+'}
                      placeholder="e.g. 100+"
                    />
                  </div>
                </div>

                {/* CARD 4: Cities Reached */}
                <div className="admin-box" style={{ padding: '20px' }}>
                  <div className="admin-box-title" style={{ color: '#8b5cf6', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                    <MapPinIcon style={{ width: '18px', height: '18px' }} /> Cities Reached
                  </div>
                  <div className="form-group" style={{ marginBottom: '10px' }}>
                    <label className="form-label">Display Label</label>
                    <input
                      type="text"
                      name="statCitiesLabel"
                      className="form-input"
                      defaultValue={data.home?.stats?.find(s => s.id === 'cities')?.label || 'Cities Reached'}
                      placeholder="e.g. Cities Reached"
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Count / Value</label>
                    <input
                      type="text"
                      name="statCitiesVal"
                      className="form-input"
                      defaultValue={data.home?.stats?.find(s => s.id === 'cities')?.value || '12+'}
                      placeholder="e.g. 12+"
                    />
                  </div>
                </div>
              </div>

              {/* Core Principles & Values */}
              <div className="admin-box">
                <div className="admin-box-title">Core Principles &amp; Values</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                  <div className="form-group">
                    <label className="form-label">Principle 1: Intellect First</label>
                    <input type="text" name="val_1" className="form-input" defaultValue={data.values?.[0] || 'Grassroots Intellectual Dialogue'} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Principle 2: Peer Mentorship</label>
                    <input type="text" name="val_2" className="form-input" defaultValue={data.values?.[1] || 'Peer-to-Peer Knowledge Sharing'} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Principle 3: Open Access</label>
                    <input type="text" name="val_3" className="form-input" defaultValue={data.values?.[2] || 'Inclusive Youth Leadership'} />
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* TAB: CONTACT & SOCIAL INFO */}
          {activeTab === 'contact' && (
            <form onSubmit={handleContactSave}>
              <div className="admin-panel-header">
                <h2>Contact & Social Media Information</h2>
                <button type="submit" className="btn btn-accent">Save Contact Details</button>
              </div>

              <div className="admin-section-grid">
                <div className="admin-box">
                  <div className="admin-box-title">Direct Contact Channels</div>
                  <div className="form-group">
                    <label className="form-label">Official Email Address</label>
                    <input type="email" name="email" className="form-input" defaultValue={contact.email || ''} placeholder="info@intellectcircle.org" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Official Phone / WhatsApp</label>
                    <input type="text" name="whatsapp" className="form-input" defaultValue={contact.whatsapp || contact.phone || ''} placeholder="+92 300 1234567" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Headquarters / Location / Address</label>
                    <input type="text" name="address" className="form-input" defaultValue={contact.address || contact.location || ''} placeholder="Pakistan" />
                  </div>
                </div>

                <div className="admin-box">
                  <div className="admin-box-title">Social Media Links</div>
                  <div className="form-group">
                    <label className="form-label">Instagram Profile URL</label>
                    <input type="url" name="instagram" className="form-input" defaultValue={contact.instagram || ''} placeholder="https://instagram.com/intellectcircle" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">LinkedIn Page URL</label>
                    <input type="url" name="linkedin" className="form-input" defaultValue={contact.linkedin || ''} placeholder="https://linkedin.com/company/intellectcircle" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Facebook Page URL</label>
                    <input type="url" name="facebook" className="form-input" defaultValue={contact.facebook || ''} placeholder="https://facebook.com/intellectcircle" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Twitter / X Handle URL</label>
                    <input type="url" name="twitter" className="form-input" defaultValue={contact.twitter || ''} placeholder="https://x.com/intellectcircle" />
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* TAB: SEO SETTINGS */}
          {activeTab === 'seo' && (
            <form onSubmit={handleSEOSave}>
              <div className="admin-panel-header">
                <h2>SEO & Page Metadata</h2>
                <button type="submit" className="btn btn-accent">Save SEO</button>
              </div>

              <div className="admin-section-grid">
                {['home', 'about', 'sessions', 'team', 'apply', 'contact'].map(page => (
                  <div className="admin-box" key={page}>
                    <div className="admin-box-title" style={{ textTransform: 'capitalize' }}>{page} Page SEO</div>
                    <div className="form-group">
                      <label className="form-label">Meta Title</label>
                      <input type="text" name={`seo_${page}_title`} className="form-input" defaultValue={seo[page]?.title} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Meta Description</label>
                      <textarea name={`seo_${page}_desc`} className="form-input" style={{ minHeight: '60px' }} defaultValue={seo[page]?.description} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Keywords (Comma separated)</label>
                      <input type="text" name={`seo_${page}_keywords`} className="form-input" defaultValue={seo[page]?.keywords} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Favicon Link</label>
                      <div className="media-input-group">
                        <input type="text" id={`seo_${page}_fav`} name={`seo_${page}_fav`} className="form-input" defaultValue={seo[page]?.favicon} />
                        <button type="button" onClick={() => triggerMediaPicker(url => { document.getElementById(`seo_${page}_fav`).value = url; })} className="btn-select-media">Library</button>
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">OpenGraph (OG) Image URL</label>
                      <div className="media-input-group">
                        <input type="text" id={`seo_${page}_og`} name={`seo_${page}_og`} className="form-input" defaultValue={seo[page]?.ogImage} />
                        <button type="button" onClick={() => triggerMediaPicker(url => { document.getElementById(`seo_${page}_og`).value = url; })} className="btn-select-media">Library</button>
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Canonical URL</label>
                      <input type="text" name={`seo_${page}_canon`} className="form-input" defaultValue={seo[page]?.canonicalUrl} />
                    </div>
                  </div>
                ))}
              </div>
            </form>
          )}

          {/* TAB: GLOBAL LOGS */}
          {activeTab === 'logs' && (
            <div>
              <div className="admin-panel-header">
                <h2>Administrative Activity Logs</h2>
              </div>
              
              <div className="admin-box" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Admin Email</th>
                      <th>Action</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activityLogs.map(log => (
                      <tr key={log.id}>
                        <td>{new Date(log.created_at).toLocaleString()}</td>
                        <td><strong>{log.user_email}</strong></td>
                        <td><span className="log-action-badge">{log.action}</span></td>
                        <td>{log.details}</td>
                      </tr>
                    ))}
                    {activityLogs.length === 0 && (
                      <tr>
                        <td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No audit history found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB: SYSTEM & KEYS */}
          {activeTab === 'system' && (
            <form onSubmit={handleSystemSave}>
              <div className="admin-panel-header">
                <h2>System Configurations</h2>
                <button type="submit" className="btn btn-accent">Save Configurations</button>
              </div>

              {/* Launch Promotion Notice Configuration */}
              <div className="admin-box" style={{ marginBottom: '24px' }}>
                <div className="admin-box-title">Launch Promotion Notice</div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '15px' }}>
                  Enable and edit the notification box displayed on the homepage to announce free digital certificates.
                </p>
                <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
                  <input
                    type="checkbox"
                    id="promotionNoticeEnabled"
                    value="true"
                    defaultChecked={admin.promotionNoticeEnabled !== false}
                    name="promotionNoticeEnabled"
                    style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                  />
                  <label htmlFor="promotionNoticeEnabled" className="form-label" style={{ margin: 0, cursor: 'pointer' }}>
                    Display Launch Promotion Notice on Homepage
                  </label>
                </div>
                <div className="form-group">
                  <label className="form-label">Notice Message Text</label>
                  <textarea
                    name="promotionNotice"
                    className="form-input"
                    defaultValue={admin.promotionNotice || 'Verified Intellect Circle digital certificates are provided free of charge for this session as part of our launch promotion.'}
                    rows="2"
                    style={{ minHeight: '60px' }}
                  />
                </div>
              </div>

              {/* President Signature Profile */}
              <div className="admin-section-grid" style={{ marginBottom: '24px' }}>
                <div className="admin-box">
                  <div className="admin-box-title">President Signature Settings</div>
                  <div className="form-group">
                    <label className="form-label">President Name</label>
                    <input
                      type="text"
                      name="presidentName"
                      className="form-input"
                      defaultValue={admin.presidentName || 'Ahmad Yasin'}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">President Title</label>
                    <input
                      type="text"
                      name="presidentTitle"
                      className="form-input"
                      defaultValue={admin.presidentTitle || 'President, Intellect Circle'}
                      required
                    />
                  </div>
                  {admin.presidentSignatureUrl && (
                    <div style={{ marginBottom: '15px', padding: '10px', border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-sm)', textAlign: 'center', background: '#fafafa' }}>
                      <img src={admin.presidentSignatureUrl} alt="President Signature" style={{ maxWidth: '100%', maxHeight: '60px', objectFit: 'contain' }} />
                    </div>
                  )}
                  <div className="form-group">
                    <label className="form-label">Upload President Signature</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePresidentSignatureUpload}
                      className="form-input"
                      style={{ padding: '5px' }}
                    />
                  </div>
                  <input type="hidden" name="presidentSignatureUrl" defaultValue={admin.presidentSignatureUrl || ''} />
                </div>

                {/* Vice President Signature Profile */}
                <div className="admin-box">
                  <div className="admin-box-title">Vice President Signature Settings</div>
                  <div className="form-group">
                    <label className="form-label">Vice President Name</label>
                    <input
                      type="text"
                      name="vicePresidentName"
                      className="form-input"
                      defaultValue={admin.vicePresidentName || 'Zainab Shah'}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Vice President Title</label>
                    <input
                      type="text"
                      name="vicePresidentTitle"
                      className="form-input"
                      defaultValue={admin.vicePresidentTitle || 'Vice President, Intellect Circle'}
                      required
                    />
                  </div>
                  {admin.vicePresidentSignatureUrl && (
                    <div style={{ marginBottom: '15px', padding: '10px', border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-sm)', textAlign: 'center', background: '#fafafa' }}>
                      <img src={admin.vicePresidentSignatureUrl} alt="Vice President Signature" style={{ maxWidth: '100%', maxHeight: '60px', objectFit: 'contain' }} />
                    </div>
                  )}
                  <div className="form-group">
                    <label className="form-label">Upload Vice President Signature</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleVicePresidentSignatureUpload}
                      className="form-input"
                      style={{ padding: '5px' }}
                    />
                  </div>
                  <input type="hidden" name="vicePresidentSignatureUrl" defaultValue={admin.vicePresidentSignatureUrl || ''} />
                </div>
              </div>

              {/* Web3Forms settings */}
              <div className="admin-box" style={{ maxWidth: '540px' }}>
                <div className="admin-box-title">Web3Forms Email Relay</div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '15px' }}>
                  Access Key obtained from web3forms.com.
                </p>
                <div className="form-group">
                  <label className="form-label">Web3Forms Access Key</label>
                  <input
                    type="text"
                    name="web3formsKey"
                    className="form-input"
                    defaultValue={admin.web3formsKey}
                    placeholder="e.g. xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  />
                </div>
              </div>
            </form>
          )}

          {/* TAB: CERTIFICATES */}
          {activeTab === 'certificates' && (
            <div>
              <div className="admin-panel-header">
                <h2>Certificate System</h2>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button className="btn btn-outline" onClick={() => setShowCertForm(!showCertForm)}>
                    {showCertForm ? 'Cancel Form' : 'Generate Single Certificate'}
                  </button>
                </div>
              </div>

              {/* Database Schema Status Warning / Setup */}
              {dbStatus !== 'configured' && (
                <div className="admin-box" style={{ marginBottom: '24px', border: '1px solid #f87171', background: '#fef2f2', color: '#991b1b' }}>
                  <div className="admin-box-title" style={{ color: '#991b1b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    ⚠️ Supabase Schema Setup Required
                  </div>
                  <p style={{ fontSize: '0.88rem', margin: '8px 0 15px 0' }}>
                    The <code>public.certificates</code> table was not detected in your Supabase database schema cache. You can attempt automatic initialization if database credentials are set, or view and copy the SQL schema script to run manually in your Supabase SQL Editor.
                  </p>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button type="button" className="btn" style={{ background: '#991b1b', color: '#fff' }} onClick={handleRunAutoSetup}>
                      Attempt Auto-Setup
                    </button>
                    <button type="button" className="btn btn-outline" style={{ border: '1px solid #991b1b', color: '#991b1b' }} onClick={() => setShowSqlModal(true)}>
                      View SQL Setup Script
                    </button>
                  </div>
                </div>
              )}

              {/* Certificate Settings Toggle */}
              <div style={{ marginBottom: '20px' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ width: '100%', textAlign: 'left', padding: '12px 16px', fontSize: '0.95rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                  onClick={() => setShowCertSettings(!showCertSettings)}
                >
                  <span>⚙️ Certificate Settings & Layout</span>
                  <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>{showCertSettings ? '▲ Collapse' : '▼ Expand'}</span>
                </button>
              </div>

              {showCertSettings && (
                <>
                  {/* Signature Management */}
                  <div className="admin-box" style={{ marginBottom: '24px', border: '1px solid var(--accent-color)' }}>
                    <div className="admin-box-title" style={{ color: 'var(--accent-color)' }}>Certificate Signature Settings</div>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '15px' }}>
                      Upload signature images for the President and Vice President. These will be overlaid on generated certificates.
                    </p>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                      {/* President Signature */}
                      <div style={{ padding: '15px', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', background: 'var(--card-bg)' }}>
                        <label className="form-label" style={{ fontWeight: 'bold', marginBottom: '10px', display: 'block' }}>President Signature</label>
                        {admin.presidentSignatureUrl ? (
                          <div style={{ textAlign: 'center', marginBottom: '10px' }}>
                            <div style={{ padding: '10px', border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-sm)', background: '#fafafa', marginBottom: '8px' }}>
                              <img src={admin.presidentSignatureUrl} alt="President Signature" style={{ maxWidth: '100%', maxHeight: '60px', objectFit: 'contain' }} />
                            </div>
                            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                              <label className="btn btn-outline" style={{ padding: '4px 10px', fontSize: '0.8rem', cursor: 'pointer' }}>
                                Replace
                                <input type="file" accept="image/*" onChange={handlePresidentSignatureUpload} style={{ display: 'none' }} />
                              </label>
                              <button type="button" className="btn btn-outline" style={{ padding: '4px 10px', fontSize: '0.8rem', color: '#ef4444', borderColor: '#ef4444' }}
                                onClick={async () => {
                                  await saveDatabase({ admin: { ...admin, presidentSignatureUrl: '' } });
                                  triggerNotification('President signature removed.', 'success');
                                  if (refreshData) refreshData();
                                }}>Delete</button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div style={{ padding: '20px', border: '2px dashed var(--border-color)', borderRadius: 'var(--radius-sm)', textAlign: 'center', marginBottom: '8px', color: 'var(--text-muted)' }}>
                              No signature uploaded
                            </div>
                            <input type="file" accept="image/*" onChange={handlePresidentSignatureUpload} className="form-input" style={{ padding: '5px' }} />
                          </div>
                        )}
                      </div>

                      {/* Vice President Signature */}
                      <div style={{ padding: '15px', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', background: 'var(--card-bg)' }}>
                        <label className="form-label" style={{ fontWeight: 'bold', marginBottom: '10px', display: 'block' }}>Vice President Signature</label>
                        {admin.vicePresidentSignatureUrl ? (
                          <div style={{ textAlign: 'center', marginBottom: '10px' }}>
                            <div style={{ padding: '10px', border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-sm)', background: '#fafafa', marginBottom: '8px' }}>
                              <img src={admin.vicePresidentSignatureUrl} alt="VP Signature" style={{ maxWidth: '100%', maxHeight: '60px', objectFit: 'contain' }} />
                            </div>
                            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                              <label className="btn btn-outline" style={{ padding: '4px 10px', fontSize: '0.8rem', cursor: 'pointer' }}>
                                Replace
                                <input type="file" accept="image/*" onChange={handleVicePresidentSignatureUpload} style={{ display: 'none' }} />
                              </label>
                              <button type="button" className="btn btn-outline" style={{ padding: '4px 10px', fontSize: '0.8rem', color: '#ef4444', borderColor: '#ef4444' }}
                                onClick={async () => {
                                  await saveDatabase({ admin: { ...admin, vicePresidentSignatureUrl: '' } });
                                  triggerNotification('VP signature removed.', 'success');
                                  if (refreshData) refreshData();
                                }}>Delete</button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div style={{ padding: '20px', border: '2px dashed var(--border-color)', borderRadius: 'var(--radius-sm)', textAlign: 'center', marginBottom: '8px', color: 'var(--text-muted)' }}>
                              No signature uploaded
                            </div>
                            <input type="file" accept="image/*" onChange={handleVicePresidentSignatureUpload} className="form-input" style={{ padding: '5px' }} />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Adjust Certificate Layout */}
                  <div className="admin-box" style={{ marginBottom: '24px', border: '1px solid #64748B' }}>
                    <div className="admin-box-title" style={{ color: '#94A3B8' }}>Adjust Certificate Layout</div>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '15px' }}>
                      Fine-tune the X, Y coordinates and sizes of each dynamic field on the certificate template (3509 × 2480 pixel space). Changes apply to all future certificate PDFs.
                    </p>

                    {/* Layout input groups */}
                    {[
                      { label: 'Recipient Name', keys: ['cert_name_x', 'cert_name_y', 'cert_name_size'], labels: ['X', 'Y', 'Font Size'] },
                      { label: 'Program Name', keys: ['cert_program_x', 'cert_program_y', 'cert_program_size'], labels: ['X', 'Y', 'Font Size'] },
                      { label: 'Completion Date', keys: ['cert_date_x', 'cert_date_y', 'cert_date_size'], labels: ['X', 'Y', 'Font Size'] },
                      { label: 'President Signature', keys: ['cert_pres_x', 'cert_pres_y', 'cert_pres_w', 'cert_pres_h'], labels: ['X', 'Y', 'Width', 'Height'] },
                      { label: 'VP Signature', keys: ['cert_vp_x', 'cert_vp_y', 'cert_vp_w', 'cert_vp_h'], labels: ['X', 'Y', 'Width', 'Height'] },
                      { label: 'QR Code', keys: ['cert_qr_x', 'cert_qr_y', 'cert_qr_size'], labels: ['X', 'Y', 'Size'] },
                      { label: 'Certificate ID', keys: ['cert_id_x', 'cert_id_y', 'cert_id_size'], labels: ['X', 'Y', 'Font Size'] },
                    ].map(group => (
                      <div key={group.label} style={{ marginBottom: '12px', padding: '10px 14px', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', background: 'var(--card-bg)' }}>
                        <label style={{ fontWeight: '600', fontSize: '0.85rem', display: 'block', marginBottom: '8px', color: 'var(--accent-color)' }}>{group.label}</label>
                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                          {group.keys.map((key, i) => (
                            <div key={key} style={{ flex: '1', minWidth: '80px' }}>
                              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>{group.labels[i]}</label>
                              <input
                                type="number"
                                value={certLayout[key]}
                                onChange={e => setCertLayout(prev => ({ ...prev, [key]: Number(e.target.value) }))}
                                className="form-input"
                                style={{ padding: '5px 8px', fontSize: '0.82rem', width: '100%' }}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}

                    <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
                      <button type="button" className="btn" onClick={saveCertLayout} disabled={certLayoutSaving} style={{ padding: '8px 20px' }}>
                        {certLayoutSaving ? 'Saving...' : '💾 Save Layout Settings'}
                      </button>
                      <button type="button" className="btn btn-outline" onClick={handleResetLayout} style={{ padding: '8px 20px', color: '#f59e0b', borderColor: '#f59e0b' }}>
                        🔄 Reset Layout Defaults
                      </button>
                      <button type="button" className="btn btn-outline" onClick={() => {
                        setPreviewCert({
                          _temp: true,
                          id: 'IC-PREVIEW',
                          recipient_name: certForm.recipient_name || 'Sample Recipient',
                          program_name: certForm.program_name || 'Sample Program Name',
                          completion_date: certForm.completion_date || new Date().toISOString().split('T')[0]
                        });
                      }} style={{ padding: '8px 20px' }}>
                        👁 Preview Certificate
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* Attendance Import — CSV / Excel / PDF / Paste */}
              <div className="admin-box" style={{ marginBottom: '30px', border: '1px solid var(--accent-color)' }}>
                <div className="admin-box-title" style={{ color: 'var(--accent-color)' }}>Attendance-Based Automation — Collective Certificate Generator</div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '15px' }}>
                  Upload an attendance list (<strong>CSV, Excel .xlsx/.xls, or PDF</strong>) or paste data directly. The system intelligently extracts attendee names &amp; emails, removes duplicates, and lets you batch-issue digital certificates.
                </p>

                {/* Import mode tabs */}
                <div style={{ display: 'flex', gap: '8px', marginBottom: '18px' }}>
                  {[
                    { key: 'file',  label: '📁 Upload File' },
                    { key: 'paste', label: '📋 Paste Text'  }
                  ].map(tab => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setImportTab(tab.key)}
                      style={{
                        padding: '6px 16px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1.5px solid ' + (importTab === tab.key ? 'var(--accent-color)' : 'var(--border-color)'),
                        background: importTab === tab.key ? 'var(--accent-color)' : 'transparent',
                        color: importTab === tab.key ? '#fff' : 'var(--text-muted)',
                        fontWeight: 600,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                        transition: 'all 0.2s'
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {importTab === 'file' ? (
                  <div className="form-group" style={{ marginBottom: '20px' }}>
                    <label className="form-label">Upload Attendance File</label>
                    <input
                      type="file"
                      accept=".csv,.xlsx,.xls,.pdf"
                      onChange={handleAttendanceImport}
                      className="form-input"
                      style={{ padding: '8px' }}
                    />
                    <div style={{ marginTop: '6px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Supports <strong>.csv</strong>, <strong>.xlsx</strong> / <strong>.xls</strong> (Excel), and <strong>.pdf</strong> (text-based) files.
                    </div>
                  </div>
                ) : (
                  <div className="form-group" style={{ marginBottom: '20px' }}>
                    <label className="form-label">Paste Attendee Data</label>
                    <textarea
                      className="form-input"
                      rows={7}
                      value={pasteText}
                      onChange={e => setPasteText(e.target.value)}
                      placeholder={'Paste anything — emails, a list of names + emails, a copied spreadsheet, an email thread, etc.\n\nExamples:\n  John Doe <john@example.com>\n  jane@example.com, Jane Smith\n  Name\t\tEmail\n  Ali Hassan\tali@gmail.com'}
                      style={{ fontFamily: 'monospace', fontSize: '0.82rem', resize: 'vertical' }}
                    />
                    <button
                      type="button"
                      className="btn btn-accent"
                      style={{ marginTop: '10px' }}
                      onClick={handlePasteImport}
                    >
                      ✨ Extract Names &amp; Emails
                    </button>
                  </div>
                )}

                {parsedAttendees.length > 0 && (
                  <div style={{ marginTop: '20px' }}>
                    <div style={{ background: '#f8fafc', padding: '15px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', marginBottom: '20px' }}>
                      <h4 style={{ color: 'var(--primary-dark)', marginBottom: '12px' }}>Automation Settings</h4>
                      <div className="admin-section-grid" style={{ gap: '15px' }}>
                        <div className="form-group">
                          <label className="form-label">Assign Session / Program *</label>
                          <select 
                            className="form-input" 
                            value={sessionForAttendance}
                            onChange={(e) => setSessionForAttendance(e.target.value)}
                            required
                          >
                            <option value="">-- Choose Session --</option>
                            {sessions.map(s => (
                              <option key={s.id} value={s.title}>{s.title} (by {s.presenter})</option>
                            ))}
                          </select>
                        </div>
                        <div className="form-group">
                          <label className="form-label">Certificate Type *</label>
                          <select
                            className="form-input"
                            value={certTypeForAttendance}
                            onChange={(e) => setCertTypeForAttendance(e.target.value)}
                            required
                          >
                            <option value="">-- Select Certificate Type --</option>
                            <option value="Intellect Circle Certificate">Intellect Circle Certificate</option>
                            <option value="Collaboration Certificate">Collaboration Certificate</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label className="form-label">Completion Date *</label>
                          <input
                            type="date"
                            className="form-input"
                            value={dateForAttendance}
                            onChange={(e) => setDateForAttendance(e.target.value)}
                            required
                          />
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                      <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--primary-dark)' }}>
                        Parsed Attendees ({parsedAttendees.length} unique)
                        {attendanceDuplicates.length > 0 && (
                          <span style={{ color: '#b45309', marginLeft: '10px' }}>({attendanceDuplicates.length} duplicates filtered out)</span>
                        )}
                      </span>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button 
                          className="btn btn-outline" 
                          style={{ fontSize: '0.75rem', padding: '4px 10px' }}
                          onClick={() => {
                            const sel = {};
                            parsedAttendees.forEach(a => { sel[a.id] = true; });
                            setSelectedAttendees(sel);
                          }}
                        >
                          Select All
                        </button>
                        <button 
                          className="btn btn-outline" 
                          style={{ fontSize: '0.75rem', padding: '4px 10px' }}
                          onClick={() => setSelectedAttendees({})}
                        >
                          Deselect All
                        </button>
                      </div>
                    </div>

                    {/* Parsed Attendees Table */}
                    <div style={{ maxHeight: '250px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', marginBottom: '20px' }}>
                      <table className="admin-table" style={{ width: '100%', margin: 0 }}>
                        <thead>
                          <tr>
                            <th style={{ width: '40px' }}>Select</th>
                            <th>Attendee Name</th>
                            <th>Email Address</th>
                            <th>Status</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {parsedAttendees.map(a => (
                            <tr key={a.id}>
                              <td>
                                <input
                                  type="checkbox"
                                  checked={!!selectedAttendees[a.id]}
                                  onChange={(e) => setSelectedAttendees({ ...selectedAttendees, [a.id]: e.target.checked })}
                                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                                />
                              </td>
                              <td>
                                <input
                                  type="text"
                                  className="form-input"
                                  value={a.name}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setParsedAttendees(prev => prev.map(item => item.id === a.id ? { ...item, name: val } : item));
                                  }}
                                  style={{ padding: '4px 8px', fontSize: '0.85rem' }}
                                />
                              </td>
                              <td>
                                <input
                                  type="email"
                                  className="form-input"
                                  value={a.email}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setParsedAttendees(prev => prev.map(item => item.id === a.id ? { ...item, email: val } : item));
                                  }}
                                  style={{ padding: '4px 8px', fontSize: '0.85rem' }}
                                />
                              </td>
                              <td>
                                <span style={{
                                  fontSize: '0.75rem',
                                  padding: '2px 8px',
                                  borderRadius: '10px',
                                  fontWeight: 600,
                                  background: a.status === 'success' ? '#ECFDF5' : a.status === 'failed' ? '#FEF2F2' : a.status === 'processing' ? '#EFF6FF' : '#F1F5F9',
                                  color: a.status === 'success' ? '#065F46' : a.status === 'failed' ? '#991B1B' : a.status === 'processing' ? '#1D4ED8' : '#475569'
                                }}>
                                  {a.status === 'success' ? 'Ready & Emailed ✓' : a.status === 'failed' ? 'Failed' : a.status === 'processing' ? 'Issuing...' : 'Pending'}
                                </span>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-outline"
                                  style={{ fontSize: '0.7rem', padding: '2px 8px' }}
                                  onClick={() => {
                                    if (!sessionForAttendance) {
                                      triggerNotification('Please select a session first to preview.', 'error');
                                      return;
                                    }
                                    if (!certTypeForAttendance) {
                                      triggerNotification('Please select a certificate type first to preview.', 'error');
                                      return;
                                    }
                                    setPreviewCert({
                                      _temp: true,
                                      id: 'IC-PREVIEW',
                                      recipient_name: a.name,
                                      recipient_email: a.email,
                                      program_name: sessionForAttendance,
                                      completion_date: dateForAttendance,
                                      certificate_type: certTypeForAttendance
                                    });
                                  }}
                                >
                                  Preview
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Batch Output Logs */}
                    {automationLogs.length > 0 && (
                      <div style={{ background: '#0F172A', padding: '15px', color: '#10B981', borderRadius: 'var(--radius-sm)', fontFamily: 'monospace', fontSize: '0.8rem', maxHeight: '120px', overflowY: 'auto', marginBottom: '20px' }}>
                        {automationLogs.map((log, i) => <div key={i}>{log}</div>)}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button
                        type="button"
                        className="btn btn-accent"
                        onClick={handleBatchIssue}
                        disabled={isProcessingBatch}
                      >
                        {isProcessingBatch ? 'Processing Batch...' : `Issue & Email Certificates to Selected (${Object.keys(selectedAttendees).filter(id => selectedAttendees[id]).length})`}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => {
                          setParsedAttendees([]);
                          setAttendanceDuplicates([]);
                          setAutomationLogs([]);
                        }}
                      >
                        Clear Import
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Generate Certificate Form */}
              {showCertForm && (
                <div className="admin-box" style={{ marginBottom: '30px' }}>
                  <div className="admin-box-title">New Single Certificate</div>
                  <form onSubmit={handleCertCreate}>
                    <div className="admin-section-grid">
                      <div className="form-group">
                        <label className="form-label">Recipient Full Name</label>
                        <input
                          type="text"
                          className="form-input"
                          value={certForm.recipient_name}
                          onChange={(e) => setCertForm({...certForm, recipient_name: e.target.value})}
                          placeholder="e.g. Muhammad Ali Khan (Optional)"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Recipient Email</label>
                        <input
                          type="email"
                          className="form-input"
                          value={certForm.recipient_email}
                          onChange={(e) => setCertForm({...certForm, recipient_email: e.target.value})}
                          placeholder="e.g. recipient@email.com (Optional)"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Program / Workshop Name *</label>
                        <input
                          type="text"
                          className="form-input"
                          value={certForm.program_name}
                          onChange={(e) => setCertForm({...certForm, program_name: e.target.value})}
                          placeholder="e.g. Foundations of Peer Learning"
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Certificate Type *</label>
                        <select
                          className="form-input"
                          value={certForm.certificate_type}
                          onChange={(e) => setCertForm({...certForm, certificate_type: e.target.value})}
                          required
                        >
                          <option value="">-- Select Certificate Type --</option>
                          <option value="Intellect Circle Certificate">Intellect Circle Certificate</option>
                          <option value="Collaboration Certificate">Collaboration Certificate</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Completion Date *</label>
                        <input
                          type="date"
                          className="form-input"
                          value={certForm.completion_date}
                          onChange={(e) => setCertForm({...certForm, completion_date: e.target.value})}
                          required
                        />
                      </div>
                    </div>
                    <div style={{ marginTop: '20px', display: 'flex', gap: '10px' }}>
                      <button type="submit" className="btn btn-accent" disabled={loading}>
                        {loading ? 'Generating...' : 'Generate Certificate'}
                      </button>
                      <button type="button" className="btn btn-outline" onClick={() => setShowCertForm(false)}>Cancel</button>
                    </div>
                  </form>
                </div>
              )}

              {/* Certificates List Search bar */}
              <div className="filter-controls-row" style={{ marginBottom: '20px' }}>
                <input
                  type="text"
                  placeholder="Search certificates by recipient name, email, session..."
                  value={certSearch}
                  onChange={(e) => setCertSearch(e.target.value)}
                  className="form-input"
                  style={{ maxWidth: '400px' }}
                />
              </div>

              {/* Certificates List */}
              {certsLoading ? (
                <p style={{ color: 'var(--text-muted)' }}>Loading certificates...</p>
              ) : certificates.length === 0 ? (
                <div className="admin-box" style={{ textAlign: 'center', padding: '60px 20px' }}>
                  <CertificateIcon style={{ width: '48px', height: '48px', color: 'var(--accent-color)', marginBottom: '15px' }} />
                  <h3 style={{ color: 'var(--primary-dark)', marginBottom: '8px' }}>No Certificates Yet</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Generate or import certificates to view records.</p>
                </div>
              ) : (
                <div className="admin-box" style={{ padding: 0, overflow: 'hidden' }}>
                  <div className="admin-table-container">
                  <table className="admin-table" style={{ width: '100%' }}>
                    <thead>
                      <tr>
                        <th>Certificate ID</th>
                        <th>Recipient</th>
                        <th>Program</th>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {certificates
                        .filter(c => {
                          const query = certSearch.toLowerCase();
                          return (
                            (c.id || '').toLowerCase().includes(query) ||
                            (c.recipient_name || '').toLowerCase().includes(query) ||
                            (c.recipient_email || '').toLowerCase().includes(query) ||
                            (c.program_name || '').toLowerCase().includes(query)
                          );
                        })
                        .map(cert => (
                        <tr key={cert.id}>
                          <td><code style={{ fontSize: '0.8rem', background: '#f1f5f9', padding: '3px 8px', borderRadius: '4px' }}>{cert.id}</code></td>
                          <td>
                            <div style={{ fontWeight: 500 }}>{cert.recipient_name || <em style={{ color: 'var(--text-muted)' }}>N/A</em>}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{cert.recipient_email || 'No email provided'}</div>
                          </td>
                          <td>
                            {cert.program_name}
                            {cert.payment_status && cert.payment_status !== 'free' && (
                              <span style={{ marginLeft: '6px', fontSize: '0.65rem', background: '#FEF3C7', color: '#D97706', padding: '2px 6px', borderRadius: '6px', fontWeight: 'bold' }}>
                                PAID
                              </span>
                            )}
                          </td>
                          <td>{new Date(cert.completion_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                          <td>
                            <span style={{
                              display: 'inline-block',
                              padding: '3px 10px',
                              borderRadius: '12px',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              background: cert.status === 'valid' ? '#ECFDF5' : '#FEF2F2',
                              color: cert.status === 'valid' ? '#065F46' : '#991B1B'
                            }}>
                              {cert.status === 'valid' ? '✓ Valid' : '✗ Revoked'}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="btn btn-outline"
                                style={{ fontSize: '0.75rem', padding: '4px 10px', display: 'flex', alignItems: 'center', gap: '4px' }}
                                onClick={() => handleCertStartEdit(cert)}
                                title="Edit certificate details"
                              >
                                <EditIcon style={{ width: '12px', height: '12px' }} /> Edit
                              </button>
                              <button
                                className="btn btn-outline"
                                style={{ fontSize: '0.75rem', padding: '4px 10px' }}
                                onClick={() => setPreviewCert({
                                  id: cert.id,
                                  recipient_name: cert.recipient_name,
                                  recipient_email: cert.recipient_email,
                                  program_name: cert.program_name,
                                  completion_date: cert.completion_date
                                })}
                              >
                                Preview
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline"
                                style={{ fontSize: '0.75rem', padding: '4px 10px' }}
                                title="Download PDF"
                                onClick={() => handleCertDownload(cert)}
                              >
                                <DownloadIcon style={{ width: '14px', height: '14px' }} /> PDF
                              </button>
                              <button
                                className="btn btn-outline"
                                style={{ fontSize: '0.75rem', padding: '4px 10px' }}
                                onClick={() => {
                                  navigator.clipboard.writeText(`${window.location.origin}/verify/${cert.id}`);
                                  triggerNotification('Verification link copied to clipboard.');
                                }}
                                title="Copy verification URL"
                              >
                                Copy Link
                              </button>
                              <button
                                className="btn btn-outline"
                                style={{ fontSize: '0.75rem', padding: '4px 10px' }}
                                onClick={() => handleCertResend(cert.id)}
                              >
                                Resend Email
                              </button>
                              {cert.status === 'valid' ? (
                                <button
                                  className="btn"
                                  style={{ fontSize: '0.75rem', padding: '4px 10px', background: '#FEF2F2', color: '#991B1B', border: '1px solid #FCA5A5' }}
                                  onClick={() => handleCertStatusChange(cert.id, 'revoked')}
                                >
                                  Revoke
                                </button>
                              ) : (
                                <button
                                  className="btn"
                                  style={{ fontSize: '0.75rem', padding: '4px 10px', background: '#ECFDF5', color: '#065F46', border: '1px solid #A7F3D0' }}
                                  onClick={() => handleCertStatusChange(cert.id, 'valid')}
                                >
                                  Reinstate
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                </div>
                )}
              </div>
            )}

          {/* TAB: ACCESS CONTROL */}
          {activeTab === 'access' && (
            <div>
              <div className="admin-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h2>Access Control &amp; User Management</h2>
                  <p style={{ color: '#64748b', margin: '4px 0 0 0', fontSize: '0.88rem' }}>
                    Create restricted accounts with custom credentials and page-level access permissions.
                  </p>
                </div>
                <button className="btn btn-accent" onClick={() => setEditingUser({ isNew: true, email: '', password: '', name: '', allowedPages: ['blog'] })}>
                  + Add Restricted User
                </button>
              </div>

              {/* Existing Custom Users */}
              <div className="admin-box" style={{ marginBottom: '24px' }}>
                <div className="admin-box-title">Restricted User Accounts ({customUsers.length})</div>
                {customUsers.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
                    <LockIcon style={{ width: '40px', height: '40px', margin: '0 auto 12px auto', display: 'block', opacity: 0.3 }} />
                    <p>No restricted users created yet. Click &quot;Add Restricted User&quot; to create one.</p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {customUsers.map(u => (
                      <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '14px 16px', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#f8fafc' }}>
                        <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#0f172a', color: '#c9a84c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '1rem', flexShrink: 0 }}>
                          {(u.name || u.email).charAt(0).toUpperCase()}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: '600', color: '#0f172a', fontSize: '0.9rem' }}>{u.name || 'Unnamed User'}</div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{u.email}</div>
                          <div style={{ marginTop: '6px', display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                            {(u.allowedPages || []).map(pg => (
                              <span key={pg} style={{ fontSize: '0.68rem', padding: '2px 8px', borderRadius: '12px', background: '#dbeafe', color: '#1d4ed8', fontWeight: '600' }}>{pg}</span>
                            ))}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                          <button
                            className="btn btn-outline"
                            style={{ fontSize: '0.78rem', padding: '5px 12px' }}
                            onClick={() => setEditingUser({ ...u, isNew: false })}
                          >
                            Edit
                          </button>
                          <button
                            className="btn"
                            style={{ fontSize: '0.78rem', padding: '5px 12px', background: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5' }}
                            onClick={async () => {
                              if (window.confirm(`Remove user ${u.email}?`)) {
                                const nextUsers = customUsers.filter(c => c.id !== u.id);
                                const ok = await saveCustomUsers(nextUsers);
                                if (ok !== false) {
                                  triggerNotification('User removed successfully.', 'success');
                                }
                              }
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Page Lock Reference Guide */}
              <div className="admin-box">
                <div className="admin-box-title">Available Pages &amp; Their Keys</div>
                <p style={{ fontSize: '0.84rem', color: '#64748b', marginBottom: '14px' }}>
                  These are the page keys you can grant access to when creating a restricted user. The user will only see pages listed in their allowed pages.
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '8px' }}>
                  {[
                    ['overview', 'Overview Dashboard'],
                    ['content_website', 'Website Content Editor'],
                    ['media', 'Media Library'],
                    ['subs', 'Submissions & Applications'],
                    ['sessions', 'Sessions Manager'],
                    ['blog', 'Blogs & Articles'],
                    ['team', 'Hierarchy & Team'],
                    ['certificates', 'Certificate System'],
                    ['stats', 'Analytics & Statistics'],
                    ['contact', 'Contact Information'],
                    ['seo', 'SEO Settings'],
                    ['logs', 'Activity Logs'],
                    ['system', 'System Config'],
                  ].map(([key, label]) => (
                    <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: '6px', background: '#fff' }}>
                      <code style={{ fontSize: '0.72rem', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', color: '#0f172a', fontFamily: 'monospace', flexShrink: 0 }}>{key}</code>
                      <span style={{ fontSize: '0.78rem', color: '#64748b' }}>{label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          </React.Fragment>
        )}
      </main>
      </div>

      {/* EDIT CERTIFICATE MODAL */}
      {editingCert && (
        <div className="modal-overlay" onClick={() => setEditingCert(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px' }}>
            <div className="modal-header">
              <h3>Edit Certificate ({editingCert.id})</h3>
              <button className="modal-close" onClick={() => setEditingCert(null)}>&times;</button>
            </div>
            <form onSubmit={handleCertSaveEdit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Certificate ID (Read Only)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editingCert.id}
                    disabled
                    style={{ opacity: 0.7, background: 'var(--bg-muted, #f8fafc)' }}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Recipient Full Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editCertForm.recipient_name}
                    onChange={(e) => setEditCertForm({ ...editCertForm, recipient_name: e.target.value })}
                    placeholder="e.g. Muhammad Ali Khan (Optional)"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Recipient Email</label>
                  <input
                    type="email"
                    className="form-input"
                    value={editCertForm.recipient_email}
                    onChange={(e) => setEditCertForm({ ...editCertForm, recipient_email: e.target.value })}
                    placeholder="e.g. recipient@email.com (Optional)"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Program / Workshop Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editCertForm.program_name}
                    onChange={(e) => setEditCertForm({ ...editCertForm, program_name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Certificate Type *</label>
                  <select
                    className="form-input"
                    value={editCertForm.certificate_type}
                    onChange={(e) => setEditCertForm({ ...editCertForm, certificate_type: e.target.value })}
                    required
                  >
                    <option value="">-- Select Certificate Type --</option>
                    <option value="Intellect Circle Certificate">Intellect Circle Certificate</option>
                    <option value="Collaboration Certificate">Collaboration Certificate</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Completion Date *</label>
                  <input
                    type="date"
                    className="form-input"
                    value={editCertForm.completion_date}
                    onChange={(e) => setEditCertForm({ ...editCertForm, completion_date: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="modal-footer" style={{ marginTop: '20px', display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setEditingCert(null)}>Cancel</button>
                <button type="submit" className="btn btn-accent" disabled={loading}>
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT / ADD RESTRICTED USER MODAL */}
      {editingUser && (
        <div className="modal-overlay" onClick={() => setEditingUser(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '560px' }}>
            <div className="modal-header">
              <h3>{editingUser.isNew ? 'Add Restricted User' : 'Edit Restricted User'}</h3>
              <button className="modal-close" onClick={() => setEditingUser(null)}>&times;</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Display Name</label>
                <input
                  type="text"
                  className="form-input"
                  value={editingUser.name || ''}
                  onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
                  placeholder="e.g. Blog Editor, Content Team"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Login Email *</label>
                <input
                  type="email"
                  className="form-input"
                  value={editingUser.email || ''}
                  onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                  required
                  placeholder="e.g. editor@example.com"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Login Password *</label>
                <input
                  type="text"
                  className="form-input"
                  value={editingUser.password || ''}
                  onChange={(e) => setEditingUser({ ...editingUser, password: e.target.value })}
                  required
                  placeholder="Set a strong password"
                />
                <p style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '4px' }}>
                  This user will enter this email and password on the admin login page to access only their assigned sections.
                </p>
              </div>
              <div className="form-group">
                <label className="form-label" style={{ marginBottom: '10px', display: 'block' }}>Page Access Permissions</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  {[
                    ['overview', 'Overview Dashboard'],
                    ['content_website', 'Website Content'],
                    ['media', 'Media Library'],
                    ['subs', 'Submissions'],
                    ['sessions', 'Sessions'],
                    ['blog', 'Blogs & Articles'],
                    ['team', 'Hierarchy & Team'],
                    ['certificates', 'Certificates'],
                    ['stats', 'Analytics'],
                    ['contact', 'Contact Info'],
                    ['seo', 'SEO Settings'],
                    ['logs', 'Activity Logs'],
                    ['system', 'System Config'],
                  ].map(([key, label]) => {
                    const isChecked = (editingUser.allowedPages || []).includes(key);
                    return (
                      <label key={key} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', padding: '7px 10px', border: `1px solid ${isChecked ? '#3b82f6' : '#e2e8f0'}`, borderRadius: '6px', background: isChecked ? '#eff6ff' : '#fff', fontSize: '0.82rem' }}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {
                            const cur = editingUser.allowedPages || [];
                            setEditingUser({
                              ...editingUser,
                              allowedPages: isChecked ? cur.filter(p => p !== key) : [...cur, key]
                            });
                          }}
                          style={{ width: '14px', height: '14px' }}
                        />
                        {label}
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="modal-footer" style={{ marginTop: '20px', display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button className="btn btn-outline" onClick={() => setEditingUser(null)}>Cancel</button>
              <button
                className="btn btn-accent"
                onClick={async () => {
                  if (!editingUser.email || !editingUser.password) {
                    triggerNotification('Email and password are required.', 'error');
                    return;
                  }
                  if (editingUser.isNew) {
                    const newUser = {
                      id: `usr-${Date.now()}`,
                      email: editingUser.email.trim(),
                      password: editingUser.password.trim(),
                      name: editingUser.name || '',
                      allowedPages: editingUser.allowedPages || []
                    };
                    const ok = await saveCustomUsers([...customUsers, newUser]);
                    if (ok !== false) {
                      triggerNotification(`Restricted user "${newUser.name || newUser.email}" created.`, 'success');
                    }
                  } else {
                    const updated = customUsers.map(u => u.id === editingUser.id
                      ? { ...u, email: editingUser.email.trim(), password: editingUser.password.trim(), name: editingUser.name || '', allowedPages: editingUser.allowedPages || [] }
                      : u
                    );
                    const ok = await saveCustomUsers(updated);
                    if (ok !== false) {
                      triggerNotification('User updated successfully.', 'success');
                    }
                  }
                  setEditingUser(null);
                }}
              >
                {editingUser.isNew ? 'Create User' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MEDIA LIBRARY OVERLAY MODAL */}
      {showMediaLibrary && (
        <MediaLibrary
          token={token}
          onClose={() => setShowMediaLibrary(false)}
          onSelectImage={handleMediaSelect}
        />
      )}

      {/* CERTIFICATE PREVIEW MODAL — renders actual PDF via blob URL (no auto-download) */}
      {previewCert && (
        <div className="modal-overlay" style={{ zIndex: 9999 }} onClick={() => setPreviewCert(null)}>
          <div className="modal-content" style={{ maxWidth: '900px', width: '95%', padding: '20px', background: '#0F172A', border: '2px solid #C9A84C', borderRadius: '8px', color: '#fff', boxShadow: '0 20px 40px rgba(0,0,0,0.5)' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', borderBottom: '1px solid #1E293B', paddingBottom: '10px' }}>
              <h3 style={{ color: '#C9A84C', margin: 0, fontFamily: 'serif' }}>Certificate Preview</h3>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '4px 14px', fontSize: '0.85rem' }}
                  onClick={() => handleCertDownload(previewCert)}
                >
                  ⬇ Download PDF
                </button>
                <button type="button" className="btn btn-outline" style={{ padding: '4px 12px', fontSize: '0.85rem' }} onClick={() => setPreviewCert(null)}>Close</button>
              </div>
            </div>
            {previewLoading && (
              <div style={{ textAlign: 'center', padding: '40px', color: '#94A3B8' }}>Generating preview...</div>
            )}
            {previewError && (
              <div style={{ textAlign: 'center', padding: '40px', color: '#FCA5A5' }}>{previewError}</div>
            )}
            {previewPdfUrl && !previewLoading && (
              <iframe
                src={previewPdfUrl}
                style={{ width: '100%', height: '560px', border: '1px solid #1E293B', borderRadius: '4px', background: '#fff' }}
                title="Certificate Preview"
              />
            )}
          </div>
        </div>
      )}

      {/* SQL MANUAL SETUP INSTRUCTIONS MODAL */}
      {showSqlModal && (
        <div className="modal-overlay" style={{ zIndex: 9999 }}>
          <div className="modal-content" style={{ maxWidth: '650px', width: '90%', padding: '25px', background: 'var(--white)', borderRadius: '8px', color: 'var(--text-color)' }}>
            <div className="modal-header" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '10px', marginBottom: '15px' }}>
              <h3 style={{ margin: 0, color: 'var(--primary-dark)' }}>Supabase SQL Schema Installation</h3>
              <button type="button" className="modal-close" onClick={() => setShowSqlModal(false)} style={{ fontSize: '1.5rem', cursor: 'pointer', background: 'none', border: 'none' }}>&times;</button>
            </div>
            <div className="modal-body" style={{ fontSize: '0.9rem', lineHeight: '1.6' }}>
              <p>Please copy the SQL schema script below and execute it in your Supabase SQL editor to create the <code>certificates</code> table and settings columns.</p>
              <textarea
                readOnly
                value={dbSqlSchema}
                style={{ width: '100%', height: '220px', fontFamily: 'monospace', fontSize: '0.8rem', padding: '10px', border: '1px solid var(--border-color)', borderRadius: '4px', background: '#f8fafc', marginBottom: '15px', resize: 'vertical' }}
              />
              <button
                type="button"
                className="btn btn-accent"
                onClick={() => {
                  navigator.clipboard.writeText(dbSqlSchema);
                  triggerNotification('SQL schema script copied to clipboard!');
                }}
                style={{ width: '100%' }}
              >
                Copy SQL Script
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default Admin;
