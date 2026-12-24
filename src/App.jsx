import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react'
import Header from './components/Header'
import Footer from './components/Footer'
import WebsiteChatbot from './components/WebsiteChatbot'
import Home from './pages/Home'
import defaultData from './data.json'
import { pageMetadata } from '../lib/site-seo.js'

const About = lazy(() => import('./pages/About'));
const Sessions = lazy(() => import('./pages/Sessions'));
const ReadingCircle = lazy(() => import('./pages/ReadingCircle'));
const Team = lazy(() => import('./pages/Team'));
const Apply = lazy(() => import('./pages/Apply'));
const Contact = lazy(() => import('./pages/Contact'));
const Admin = lazy(() => import('./pages/Admin'));
const Verify = lazy(() => import('./pages/Verify'));
const Blog = lazy(() => import('./pages/Blog'));
const Assistant = lazy(() => import('./pages/Assistant'));

async function submitForm(action, body, token) {
  const response = await fetch(`/api/submissions?action=${action}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` })
    },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.error || 'Unable to save the form.');
}

function App() {
  // 1. Data State (CMS Database)
  const DATA_VERSION = 'v4'; // Increment this to bust stale/corrupt localStorage cache
  const [data, setData] = useState(() => {
    try {
      localStorage.removeItem('ic_admin_custom_users');
      localStorage.removeItem('ic_admin_active_user_perms');
      sessionStorage.removeItem('ic_admin_logged_in');
      if (localStorage.getItem('ic_data_version') === DATA_VERSION) {
        const cached = JSON.parse(localStorage.getItem('ic_website_data'));
        if (cached) return cached;
      }
      localStorage.removeItem('ic_website_data');
      localStorage.setItem('ic_data_version', DATA_VERSION);
    } catch {}
    return defaultData;
  });
  const [adminData, setAdminData] = useState(null);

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
    if (path === '/reading-circle') return 'reading-circle';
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
    const content = document.querySelector('.main-content-area');
    const changes = new MutationObserver(observeAll);
    if (content) changes.observe(content, { childList: true, subtree: true });

    return () => {
      changes.disconnect();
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
      else if (path === '/reading-circle') setCurrentPage('reading-circle');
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
    const validPaths = ['/', '/about', '/sessions', '/reading-circle', '/team', '/hierarchy', '/apply', '/contact', '/assistant', '/ai', '/admin', '/verify', '/blog'];
    if (!validPaths.includes(path) && !path.startsWith('/verify/') && !path.startsWith('/blog/')) {
      if (window.location.hash && window.location.hash.startsWith('#/')) {
        window.location.hash = '#/';
      } else {
        window.history.replaceState(null, '', '/');
      }
    }
  }, []);

  const lastTrackedPage = useRef('');
  useEffect(() => {
    const path = currentPage === 'home' ? '/'
      : currentPage === 'team' ? '/hierarchy'
      : currentPage === 'blog' && blogPostId ? `/blog/${blogPostId}`
      : `/${currentPage}`;
    if (lastTrackedPage.current === path) return;
    lastTrackedPage.current = path;
    if (currentPage === 'admin') return;

    let visitorId;
    try {
      visitorId = localStorage.getItem('ic_analytics_visitor') || crypto.randomUUID();
      localStorage.setItem('ic_analytics_visitor', visitorId);
    } catch {}
    fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ path, visitorId })
    }).catch(() => {});
  }, [currentPage, blogPostId]);

  // Inject Vercel Web Analytics script in production
  useEffect(() => {
    if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      const script = document.createElement('script');
      script.src = '/_vercel/insights/script.js';
      script.defer = true;
      document.head.appendChild(script);
    }
  }, []);

  useEffect(() => {
    const article = currentPage === 'blog' ? data.blog?.find(post => String(post.id) === blogPostId) : null;
    const metadata = pageMetadata(currentPage, data.seo, article, data.readingCircle);
    document.title = currentPage === 'admin' ? 'Admin | Intellect Circle' : metadata.title;

    function updateTag(tag, key, name, field, value) {
      let element = document.head.querySelector(`${tag}[${key}="${name}"]`);
      if (!element) {
        element = document.createElement(tag);
        element.setAttribute(key, name);
        document.head.appendChild(element);
      }
      element.setAttribute(field, value);
    }

    updateTag('meta', 'name', 'description', 'content', metadata.description);
    updateTag('meta', 'name', 'robots', 'content', currentPage === 'admin' || (blogPostId && currentPage === 'blog' && !article) ? 'noindex' : 'index,follow');
    updateTag('link', 'rel', 'canonical', 'href', metadata.canonical);
    updateTag('link', 'rel', 'icon', 'href', metadata.favicon);
    const social = { title: metadata.title, description: metadata.description, image: metadata.image };
    Object.entries(social).forEach(([key, value]) => {
      updateTag('meta', 'property', `og:${key}`, 'content', value);
      updateTag('meta', 'name', `twitter:${key}`, 'content', value);
    });
    updateTag('meta', 'property', 'og:url', 'content', metadata.canonical);
    updateTag('meta', 'property', 'og:type', 'content', metadata.type);
    updateTag('meta', 'name', 'twitter:card', 'content', 'summary_large_image');
    const imageAltTags = [
      ['property', 'og:image:alt'],
      ['name', 'twitter:image:alt']
    ];
    imageAltTags.forEach(([key, value]) => {
      if (metadata.imageAlt) updateTag('meta', key, value, 'content', metadata.imageAlt);
      else document.head.querySelector(`meta[${key}="${value}"]`)?.remove();
    });
    const schema = document.getElementById('page-structured-data');
    if (metadata.structuredData) {
      const script = schema || document.createElement('script');
      script.id = 'page-structured-data';
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(metadata.structuredData);
      if (!schema) document.head.appendChild(script);
    } else {
      schema?.remove();
    }
  }, [currentPage, blogPostId, data.seo, data.blog, data.readingCircle]);

  const saveDatabase = async (patch, { persist = true } = {}) => {
    if (persist) {
      const { supabase } = await import('./supabase');
      const { data: { session } } = await supabase.auth.getSession();
      const result = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify(patch)
      });
      if (!result.ok) throw new Error((await result.json()).error || 'Could not save settings.');
    }
    setAdminData(previous => ({ ...(previous || data), ...patch }));
  };

  const submitApplication = (application) => submitForm('submit-application', application);
  const submitContact = (contact) => submitForm('submit-contact', contact);

  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const handleAdminLogin = useCallback(() => setIsAdminLoggedIn(true), []);
  const handleAdminLogout = useCallback(() => {
    setIsAdminLoggedIn(false);
    setAdminData(null);
    if (window.location.pathname !== '/') window.history.pushState(null, '', '/');
    setCurrentPage('home');
    window.scrollTo(0, 0);
  }, []);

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
      case 'reading-circle':
        return <ReadingCircle submitContact={submitContact} content={data.readingCircle} navigateTo={navigateTo} />;
      case 'team':
        return <Team data={data} submitContact={submitContact} />;
      case 'apply':
        return <Apply data={data} submitApplication={submitApplication} />;
      case 'contact':
        return <Contact data={data} submitContact={submitContact} />;
      case 'assistant':
        return <Assistant data={data} navigateTo={navigateTo} />;
      case 'admin':
        return (
          <Admin
            data={adminData || data}
            saveDatabase={saveDatabase}
            deleteSubmission={(_type, id, token) => submitForm('delete-submission', { id }, token)}
            isLoggedIn={isAdminLoggedIn}
            onLogin={handleAdminLogin}
            onLogout={handleAdminLogout}
            refreshData={setAdminData}
            onReadingCircleChange={(readingCircle, published) => {
              setData(previous => ({ ...previous, readingCircle: published }));
              setAdminData(previous => ({ ...(previous || data), readingCircle }));
            }}
            onFeaturedPosterChange={featuredPosterUrl => {
              const update = previous => ({ ...(previous || data), home: { ...(previous || data).home, featuredPosterUrl } });
              setData(update);
              setAdminData(update);
            }}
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
        <Suspense fallback={<div className="container section" role="status">Loading…</div>}>{renderPage()}</Suspense>
      </main>
      {currentPage !== 'admin' && <Footer data={data} navigateTo={navigateTo} />}
      {currentPage !== 'admin' && currentPage !== 'assistant' && <WebsiteChatbot />}
    </div>
  )
}

export default App;
