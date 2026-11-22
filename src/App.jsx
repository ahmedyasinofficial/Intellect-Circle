import React, { useState, useEffect } from 'react'
import Header from './components/Header'
import Footer from './components/Footer'
import WebsiteChatbot from './components/WebsiteChatbot'
import Home from './pages/Home'
import About from './pages/About'
import Sessions from './pages/Sessions'
import Team from './pages/Team'
import Apply from './pages/Apply'
import Contact from './pages/Contact'
import Admin from './pages/Admin'
import Verify from './pages/Verify'
import Blog from './pages/Blog'
import Assistant from './pages/Assistant'
import defaultData from './data.json'
import { supabase, isSupabaseConfigured } from './supabase'

function App() {
  // 1. Data State (CMS Database)
  const DATA_VERSION = 'v3'; // Increment this to bust stale/corrupt localStorage cache
  const [data, setData] = useState(() => {
    const local = localStorage.getItem('ic_website_data');
    const cachedVersion = localStorage.getItem('ic_data_version');
    if (local && cachedVersion === DATA_VERSION) {
      try {
        const parsed = JSON.parse(local);
        // Don't load submissions from localStorage - always fetch fresh from API
        delete parsed.submissions;
        return parsed;
      } catch (e) {
        console.error('Failed to parse cached local data, resetting to defaults.', e);
      }
    }
    // Clear stale/corrupt cache and reset to clean defaults
    localStorage.removeItem('ic_website_data');
    localStorage.setItem('ic_data_version', DATA_VERSION);
    return defaultData;
  });

  // 2. On mount: fetch latest data from database via API
  useEffect(() => {
    const fetchLatestData = async () => {
      try {
        const response = await fetch('/api/get-data');
        if (response.ok) {
          const cloudData = await response.json();
          if (cloudData) {
            setData(cloudData);
            localStorage.setItem('ic_website_data', JSON.stringify(cloudData));
          }
        }
      } catch (error) {
        console.warn('Failed to load fresh database content, using local fallback:', error);
      }
    };
    fetchLatestData();
  }, []);

  // Helper to support both HTML5 pathname and hash routing
  const getEffectivePath = () => {
    const hash = window.location.hash;
    if (hash && hash.startsWith('#/')) {
      return hash.substring(1);
    }
    return window.location.pathname;
  };

  // 3. Routing State (HTML5 History API + Hash support)
  const [currentPage, setCurrentPage] = useState(() => {
    const path = getEffectivePath();
    if (path === '/about') return 'about';
    if (path === '/sessions') return 'sessions';
    if (path === '/team' || path === '/hierarchy') return 'team';
    if (path === '/apply') return 'apply';
    if (path === '/contact') return 'contact';
    if (path === '/assistant' || path === '/ai') return 'assistant';
    if (path === '/admin') return 'admin';
    if (path === '/verify' || path.startsWith('/verify/')) return 'verify';
    if (path === '/blog' || path.startsWith('/blog/')) return 'blog';
    return 'home';
  });

  const [verifyCertId, setVerifyCertId] = useState(() => {
    const path = getEffectivePath();
    if (path.startsWith('/verify/')) return path.substring(8);
    if (path === '/verify') {
      const searchParams = new URLSearchParams(window.location.search);
      return searchParams.get('id') || '';
    }
    return '';
  });

  const [blogPostId, setBlogPostId] = useState(() => {
    const path = getEffectivePath();
    if (path.startsWith('/blog/')) return path.substring(6);
    return '';
  });

  // 2b. Global scroll-reveal observer (UI/UX Pro Max: Subtle fade-up on section entry)
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return; // skip — CSS already handles this via @media

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('revealed');
            observer.unobserve(entry.target); // fire once
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -20px 0px' }
    );

    // Observe all current .ic-reveal elements, and re-observe on page change / data load
    const observeAll = () => {
      document.querySelectorAll('.ic-reveal, .ic-reveal-scale, .ic-reveal-slide').forEach((el) => {
        if (!el.classList.contains('revealed')) observer.observe(el);
      });
    };

    observeAll();
    // Re-run after React renders new page content or async cloud data
    const timer1 = setTimeout(observeAll, 60);
    const timer2 = setTimeout(observeAll, 250);
    const timer3 = setTimeout(observeAll, 600);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      observer.disconnect();
    };
  }, [currentPage, data]);
  // Scroll to top on every route/page/article navigation change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [currentPage, blogPostId, verifyCertId]);

  // Listen for history popstate and hashchange events (back/forward navigation)
  useEffect(() => {
    const handleNavigationChange = () => {
      const path = getEffectivePath();
      if (path === '/about') setCurrentPage('about');
      else if (path === '/sessions') setCurrentPage('sessions');
      else if (path === '/team' || path === '/hierarchy') setCurrentPage('team');
      else if (path === '/apply') setCurrentPage('apply');
      else if (path === '/contact') setCurrentPage('contact');
      else if (path === '/assistant' || path === '/ai') setCurrentPage('assistant');
      else if (path === '/admin') setCurrentPage('admin');
      else if (path === '/verify' || path.startsWith('/verify/')) {
        setCurrentPage('verify');
        if (path.startsWith('/verify/')) {
          setVerifyCertId(path.substring(8));
        } else {
          const searchParams = new URLSearchParams(window.location.search);
          setVerifyCertId(searchParams.get('id') || '');
        }
      } else if (path === '/blog' || path.startsWith('/blog/')) {
        setCurrentPage('blog');
        if (path.startsWith('/blog/')) {
          setBlogPostId(path.substring(6));
        } else {
          setBlogPostId('');
        }
      } else setCurrentPage('home');
      window.scrollTo(0, 0);
    };

    window.addEventListener('popstate', handleNavigationChange);
    window.addEventListener('hashchange', handleNavigationChange);
    return () => {
      window.removeEventListener('popstate', handleNavigationChange);
      window.removeEventListener('hashchange', handleNavigationChange);
    };
  }, []);

  // Ensure invalid paths redirect to home in history
  useEffect(() => {
    const path = getEffectivePath();
    const validPaths = ['/', '/about', '/sessions', '/team', '/hierarchy', '/apply', '/contact', '/assistant', '/ai', '/admin', '/verify', '/blog'];
    if (!validPaths.includes(path) && !path.startsWith('/verify/') && !path.startsWith('/blog/')) {
      if (window.location.hash && window.location.hash.startsWith('#/')) {
        window.location.hash = '#/';
      } else {
        window.history.replaceState(null, '', '/');
      }
    }
  }, []);

  // Log page views to analytics API
  useEffect(() => {
    const logPageView = async () => {
      try {
        await fetch('/api/analytics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path: window.location.pathname,
            referrer: document.referrer || ''
          })
        });
      } catch (err) {
        console.warn('[Analytics] Failed to log page view:', err);
      }
    };
    logPageView();
  }, [currentPage]);

  // Inject Vercel Web Analytics script in production
  useEffect(() => {
    if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      const script = document.createElement('script');
      script.src = '/_vercel/insights/script.js';
      script.defer = true;
      document.head.appendChild(script);
    }
  }, []);

  // 4. SEO Dynamic Update
  useEffect(() => {
    if (!data || !data.seo) return;
    const pageSeo = data.seo[currentPage] || data.seo.home;
    if (pageSeo) {
      document.title = pageSeo.title;
      
      let metaDesc = document.querySelector('meta[name="description"]');
      if (!metaDesc) {
        metaDesc = document.createElement('meta');
        metaDesc.setAttribute('name', 'description');
        document.head.appendChild(metaDesc);
      }
      metaDesc.setAttribute('content', pageSeo.description);

      // Dynamic Canonical URL
      let canonical = document.querySelector('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.setAttribute('rel', 'canonical');
        document.head.appendChild(canonical);
      }
      const cleanPath = currentPage === 'home' ? '' : currentPage === 'team' ? 'hierarchy' : currentPage;
      canonical.setAttribute('href', `https://intellectcircle.dpdns.org/${cleanPath}`);
    }
  }, [currentPage, data]);

  // 5. Save Configuration Database
  const saveDatabase = async (updatedData) => {
    setData(updatedData);
    // Cache config only (not submissions) in localStorage
    const toCache = { ...updatedData };
    delete toCache.submissions;
    localStorage.setItem('ic_website_data', JSON.stringify(toCache));
    localStorage.setItem('ic_data_version', DATA_VERSION);

    // Get auth token if available (Supabase session or custom user)
    let authToken = null;
    try {
      if (supabase) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) authToken = session.access_token;
      }
      if (!authToken) {
        const stored = localStorage.getItem('ic_admin_active_user_perms');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.userEmail) {
            authToken = 'custom-token-' + (parsed.userEmail || 'restricted');
          }
        }
      }
    } catch {}

    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken && { 'Authorization': `Bearer ${authToken}` })
        },
        body: JSON.stringify(updatedData),
      });
      const resJson = await response.json();
      if (!resJson.success) {
        console.error('Failed to write changes to cloud database:', resJson.error);
      } else {
        console.log('CMS changes successfully saved to cloud database.');
      }
    } catch (err) {
      console.error('API connection failed during cloud database save:', err);
    }
  };

  // 5b. Refresh data from backend (used by Admin to get fresh submissions)
  const refreshData = (freshData) => {
    if (freshData) {
      setData(freshData);
      try {
        localStorage.setItem('ic_website_data', JSON.stringify(freshData));
      } catch {}
    }
  };

  // 6. Submissions Handlers
  const submitApplication = async (newApplication) => {
    setData(prev => {
      const updated = { ...prev };
      if (!updated.submissions) updated.submissions = { applications: [], contacts: [] };
      if (!updated.submissions.applications) updated.submissions.applications = [];
      updated.submissions.applications.unshift(newApplication);
      localStorage.setItem('ic_website_data', JSON.stringify(updated));
      return updated;
    });

    try {
      const response = await fetch('/api/submissions?action=submit-application', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newApplication)
      });
      const resJson = await response.json();
      if (!resJson.success) {
        console.error('Failed to save application to cloud database:', resJson.error);
      }
    } catch (err) {
      console.error('API connection failed during application submit:', err);
    }
  };

  const submitContact = async (newContact) => {
    setData(prev => {
      const updated = { ...prev };
      if (!updated.submissions) updated.submissions = { applications: [], contacts: [] };
      if (!updated.submissions.contacts) updated.submissions.contacts = [];
      updated.submissions.contacts.unshift(newContact);
      localStorage.setItem('ic_website_data', JSON.stringify(updated));
      return updated;
    });

    try {
      const response = await fetch('/api/submissions?action=submit-contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newContact)
      });
      const resJson = await response.json();
      if (!resJson.success) {
        console.error('Failed to save contact inquiry to cloud database:', resJson.error);
      }
    } catch (err) {
      console.error('API connection failed during contact submit:', err);
    }
  };

  const deleteSubmission = async (type, id) => {
    setData(prev => {
      const updated = { ...prev };
      if (updated.submissions && updated.submissions[type]) {
        updated.submissions[type] = updated.submissions[type].filter(s => s.id !== id);
        localStorage.setItem('ic_website_data', JSON.stringify(updated));
      }
      return updated;
    });

    try {
      const response = await fetch('/api/submissions?action=delete-submission', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const resJson = await response.json();
      if (!resJson.success) {
        console.error('Failed to delete submission from cloud database:', resJson.error);
      }
    } catch (err) {
      console.error('API connection failed during submission delete:', err);
    }
  };

  // 7. Admin Authentication State
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(() => {
    const isSessionActive = sessionStorage.getItem('ic_admin_logged_in') === 'true';
    const hasCustomPerms = !!localStorage.getItem('ic_admin_active_user_perms');
    return isSessionActive || hasCustomPerms;
  });

  useEffect(() => {
    const checkSession = async () => {
      if (isSupabaseConfigured()) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          setIsAdminLoggedIn(true);
          sessionStorage.setItem('ic_admin_logged_in', 'true');
        }
      }
    };
    checkSession();
  }, []);

  const handleAdminLogin = () => {
    setIsAdminLoggedIn(true);
    sessionStorage.setItem('ic_admin_logged_in', 'true');
  };

  const handleAdminLogout = () => {
    setIsAdminLoggedIn(false);
    sessionStorage.removeItem('ic_admin_logged_in');
    try {
      localStorage.removeItem('ic_admin_active_user_perms');
    } catch {}
    if (window.location.pathname !== '/') {
      window.history.pushState(null, '', '/');
    }
    setCurrentPage('home');
    window.scrollTo(0, 0);
  };

  // 8. Navigation helper
  const navigateTo = (page, param = '') => {
    let path = '/';
    if (page === 'team') {
      path = '/hierarchy';
    } else if (page === 'verify') {
      path = `/verify/${param}`;
      setVerifyCertId(param);
    } else if (page === 'blog') {
      path = param ? `/blog/${param}` : '/blog';
      setBlogPostId(param || '');
    } else if (page !== 'home') {
      path = `/${page}`;
    }
    
    if (window.location.hash && window.location.hash.startsWith('#/')) {
      window.location.hash = `#${path}`;
    } else if (window.location.pathname !== path) {
      window.history.pushState(null, '', path);
    }
    
    setCurrentPage(page);
    window.scrollTo(0, 0);
  };

  // Render current page component
  const renderPage = () => {
    switch (currentPage) {
      case 'about':
        return <About data={data} navigateTo={navigateTo} />;
      case 'sessions':
        return <Sessions data={data} navigateTo={navigateTo} />;
      case 'team':
        return <Team data={data} saveDatabase={saveDatabase} />;
      case 'apply':
        return <Apply data={data} submitApplication={submitApplication} />;
      case 'contact':
        return <Contact data={data} submitContact={submitContact} />;
      case 'assistant':
        return <Assistant data={data} navigateTo={navigateTo} />;
      case 'admin':
        return (
          <Admin
            data={data}
            saveDatabase={saveDatabase}
            deleteSubmission={deleteSubmission}
            isLoggedIn={isAdminLoggedIn}
            onLogin={handleAdminLogin}
            onLogout={handleAdminLogout}
            refreshData={refreshData}
            navigateTo={navigateTo}
          />
        );
      case 'verify':
        return <Verify certId={verifyCertId} navigateTo={navigateTo} />;
      case 'blog':
        return <Blog blogPostId={blogPostId} data={data} navigateTo={navigateTo} />;
      case 'home':
      default:
        return <Home data={data} navigateTo={navigateTo} />;
    }
  };

  return (
    <div className="app-layout">
      {currentPage !== 'admin' && <Header currentPage={currentPage} navigateTo={navigateTo} />}
      <main className="main-content-area" style={{ paddingTop: currentPage === 'admin' ? 0 : 'var(--header-height)' }}>
        {renderPage()}
      </main>
      {currentPage !== 'admin' && <Footer data={data} navigateTo={navigateTo} />}
      {currentPage !== 'admin' && <WebsiteChatbot />}
    </div>
  )
}

export default App;
