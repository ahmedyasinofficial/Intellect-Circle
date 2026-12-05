import React, { useState, useEffect, useRef, useId } from 'react';
import '../components/RichTextEditor.css';
import '../components/BlogList.css';
import { BookOpenIcon } from '../components/Icons';
import DOMPurify from 'dompurify';

// ─── Safe Date Formatter ──────────────────────────────────────────────────────
function formatDate(dateVal) {
  if (!dateVal) return '';
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return String(dateVal);
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  } catch (e) {
    return String(dateVal);
  }
}

// ─── Strip HTML Tags for Gemini AI / Search ───────────────────────────────────
function stripHtml(html) {
  if (!html) return '';
  return String(html)
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

// ─── Legacy Markdown-to-HTML fallback converter ──────────────────────────────
function convertLegacyMarkdownToHtml(text) {
  if (!text) return '';
  // If it already contains HTML tags, return as-is
  if (/<(p|h[1-6]|div|ul|ol|table|blockquote|pre|code|strong|em|img|a|figure|iframe|hr)\b/i.test(text)) {
    return text;
  }

  const blocks = text.split(/\n\s*\n/);
  return blocks.map(block => {
    const trimmed = block.trim();
    if (!trimmed) return '';

    if (trimmed.startsWith('#### ')) return `<h4>${trimmed.slice(5)}</h4>`;
    if (trimmed.startsWith('### ')) return `<h3>${trimmed.slice(4)}</h3>`;
    if (trimmed.startsWith('## ')) return `<h2>${trimmed.slice(3)}</h2>`;
    if (trimmed.startsWith('# ')) return `<h1>${trimmed.slice(2)}</h1>`;
    if (trimmed.startsWith('> ')) return `<blockquote><p>${trimmed.slice(2)}</p></blockquote>`;
    if (/^(\d+\. |[*-] )/.test(trimmed)) {
      const isOrdered = /^\d+\. /.test(trimmed);
      const items = trimmed.split('\n').filter(Boolean);
      const tag = isOrdered ? 'ol' : 'ul';
      const lis = items.map(line => {
        const clean = line.replace(/^(\d+\. |[*-] )/, '');
        const formatted = clean.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                               .replace(/\*(.*?)\*/g, '<em>$1</em>')
                               .replace(/`([^`]+)`/g, '<code>$1</code>');
        return `<li>${formatted}</li>`;
      }).join('');
      return `<${tag}>${lis}</${tag}>`;
    }

    const formatted = trimmed.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                             .replace(/\*(.*?)\*/g, '<em>$1</em>')
                             .replace(/`([^`]+)`/g, '<code>$1</code>');
    return `<p>${formatted.replace(/\n/g, '<br/>')}</p>`;
  }).join('');
}

// ─── Rich Content Renderer ───────────────────────────────────────────────────
function renderContent(text) {
  if (!text) return null;
  const contentStr = typeof text === 'string' ? text : String(text);
  const clean = DOMPurify.sanitize(convertLegacyMarkdownToHtml(contentStr), {
    RETURN_DOM_FRAGMENT: true,
    ADD_TAGS: ['iframe'],
    FORBID_ATTR: ['srcdoc']
  });
  clean.querySelectorAll('iframe').forEach(frame => {
    let url;
    try { url = new URL(frame.getAttribute('src')); } catch {}
    if (url?.protocol === 'https:' &&
        ['www.youtube.com', 'www.youtube-nocookie.com', 'player.vimeo.com'].includes(url.hostname)) {
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
      frame.setAttribute('loading', 'lazy');
    } else {
      frame.remove();
    }
  });
  const container = document.createElement('div');
  container.appendChild(clean);
  const formattedHtml = container.innerHTML;

  return (
    <div
      className="blog-rich-content"
      dangerouslySetInnerHTML={{ __html: formattedHtml }}
    />
  );
}

// ─── Gemini Q&A Component ─────────────────────────────────────────────────────
function GeminiAssistant({ articleTitle, articleContent }) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const messagesListRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (messages.length > 0 && messagesListRef.current) {
      messagesListRef.current.scrollTo({
        top: messagesListRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages, loading]);

  const handleAsk = async (e) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || loading) return;
    setMessages(prev => [...prev, { role: 'user', text: q }]);
    setQuestion('');
    setLoading(true);
    if (inputRef.current) {
      inputRef.current.focus();
    }
    try {
      const res = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articleTitle, articleContent, question: q })
      });
      const json = await res.json();
      setMessages(prev => [...prev, { role: 'assistant', text: json.answer || 'No response received.' }]);
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', text: 'Could not reach the AI assistant. Please try again.' }]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  return (
    <div style={{
      marginTop: '3rem',
      border: '1px solid rgba(201,168,76,0.35)',
      borderRadius: '16px',
      background: 'linear-gradient(135deg, #fffdf5 0%, #fff 100%)',
      overflow: 'hidden',
      boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
      animation: 'blogAssistantSlideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) both'
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyBetween: 'space-between',
        gap: '10px',
        padding: '16px 20px',
        borderBottom: '1px solid rgba(201,168,76,0.2)',
        background: 'linear-gradient(90deg, var(--primary-dark) 0%, #1a2840 100%)',
        flexWrap: 'wrap'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 220px', minWidth: 0 }}>
          <div style={{
            width: '34px', height: '34px', borderRadius: '50%',
            background: 'linear-gradient(135deg, var(--accent-color), #e8c84a)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
          }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
              <path d="M12 2a10 10 0 0 1 10 10c0 5.52-4.48 10-10 10S2 17.52 2 12 6.48 2 12 2z" />
              <path d="M12 8v4l3 3" />
            </svg>
          </div>
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: 0, color: 'white', fontWeight: '600', fontSize: '0.92rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Intellect Circle AI Assistant</p>
            <p style={{ margin: 0, color: 'rgba(255,255,255,0.6)', fontSize: '0.76rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Ask anything about this article</p>
          </div>
        </div>
        <div style={{
          padding: '4px 10px', borderRadius: '20px',
          background: 'rgba(201,168,76,0.25)', border: '1px solid rgba(201,168,76,0.4)',
          flexShrink: 0
        }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--accent-color)', fontWeight: '700', letterSpacing: '0.5px' }}>
            POWERED BY VENDLLY
          </span>
        </div>
      </div>

      {/* Messages */}
      <div ref={messagesListRef} style={{ padding: '18px 20px', minHeight: '130px', maxHeight: '300px', overflowY: 'auto', overscrollBehavior: 'contain' }}>
        {messages.length === 0 && !loading && (
          <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)' }}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: '8px', opacity: 0.4 }}>
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <p style={{ fontSize: '0.86rem', margin: 0, lineHeight: '1.5' }}>
              Ask a question like <em>"What is the main takeaway?"</em> or <em>"Summarize this article."</em>
            </p>
          </div>
        )}
        {messages.map((msg, i) => (
          <div key={i} style={{
            display: 'flex', gap: '10px', marginBottom: '12px',
            justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start'
          }}>
            {msg.role === 'assistant' && (
              <div style={{
                width: '26px', height: '26px', borderRadius: '50%', flexShrink: 0,
                background: 'linear-gradient(135deg, var(--accent-color), #e8c84a)',
                display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z" />
                </svg>
              </div>
            )}
            <div style={{
              maxWidth: '82%', padding: '10px 14px', borderRadius: msg.role === 'user' ? '16px 4px 16px 16px' : '4px 16px 16px 16px',
              background: msg.role === 'user' ? 'var(--primary-dark)' : 'var(--primary-light)',
              color: msg.role === 'user' ? 'white' : 'var(--text-color)',
              fontSize: '0.88rem', lineHeight: '1.55',
              border: msg.role === 'assistant' ? '1px solid var(--border-color)' : 'none',
              wordBreak: 'break-word'
            }}>
              {msg.text}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display: 'flex', gap: '10px', marginBottom: '12px' }}>
            <div style={{
              width: '26px', height: '26px', borderRadius: '50%', flexShrink: 0,
              background: 'linear-gradient(135deg, var(--accent-color), #e8c84a)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z" />
              </svg>
            </div>
            <div style={{
              padding: '10px 16px', borderRadius: '4px 16px 16px 16px',
              background: 'var(--primary-light)', border: '1px solid var(--border-color)',
              display: 'flex', gap: '5px', alignItems: 'center'
            }}>
              {[0, 1, 2].map(d => (
                <span key={d} style={{
                  width: '6px', height: '6px', borderRadius: '50%',
                  background: 'var(--accent-color)', opacity: 0.7,
                  animation: `dotBounce 1.2s ${d * 0.2}s ease-in-out infinite`
                }} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Input Form */}
      <form onSubmit={handleAsk} style={{
        display: 'flex', gap: '8px', padding: '12px 16px',
        borderTop: '1px solid var(--border-color)',
        background: 'white'
      }}>
        <input
          ref={inputRef}
          type="text"
          placeholder="Ask about this article…"
          value={question}
          onChange={e => setQuestion(e.target.value)}
          disabled={loading}
          style={{
            flex: 1, minWidth: 0, padding: '10px 16px', borderRadius: '24px',
            border: '1px solid var(--border-color)',
            fontSize: '16px', outline: 'none',
            background: loading ? '#f9f9f9' : 'white',
            transition: 'border-color 0.2s'
          }}
          onFocus={e => e.target.style.borderColor = 'var(--accent-color)'}
          onBlur={e => e.target.style.borderColor = 'var(--border-color)'}
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          style={{
            padding: '10px 18px', borderRadius: '24px',
            background: loading || !question.trim() ? '#ccc' : 'var(--accent-color)',
            color: 'white', border: 'none', fontWeight: '600',
            fontSize: '0.86rem', cursor: loading || !question.trim() ? 'not-allowed' : 'pointer',
            transition: 'background 0.2s', whiteSpace: 'nowrap', flexShrink: 0
          }}
        >
          {loading ? 'Thinking…' : 'Ask AI'}
        </button>
      </form>

      <style>{`
        @keyframes blogAssistantSlideUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes dotBounce {
          0%, 80%, 100% { transform: scale(0.8); opacity: 0.5; }
          40% { transform: scale(1.2); opacity: 1; }
        }
      `}</style>
    </div>
  );
}

// ─── Article Detail View ──────────────────────────────────────────────────────
function ArticleView({ blog, navigateTo }) {
  // Handle Code Copy Buttons across all rendered code blocks
  useEffect(() => {
    const handleCopy = (e) => {
      const btn = e.target.closest('.blog-code-copy-btn');
      if (!btn) return;
      const container = btn.closest('.blog-code-container');
      if (!container) return;
      const codeEl = container.querySelector('code');
      if (!codeEl) return;

      navigator.clipboard.writeText(codeEl.innerText).then(() => {
        const oldText = btn.innerText;
        btn.innerText = '✓ Copied!';
        setTimeout(() => {
          btn.innerText = oldText;
        }, 2000);
      }).catch(() => {
        btn.innerText = 'Copied!';
        setTimeout(() => { btn.innerText = 'Copy'; }, 2000);
      });
    };

    document.addEventListener('click', handleCopy);
    return () => document.removeEventListener('click', handleCopy);
  }, []);

  if (!blog) return null;

  const title = blog.title || 'Untitled Article';
  const author = blog.author || 'Intellect Circle Member';
  const excerpt = blog.excerpt || '';
  const content = blog.content || excerpt || '';
  const dateStr = blog.date || formatDate(blog.publishedAt || blog.published_at);

  const coverImg = blog.cover_image || blog.coverImage || '';

  return (
    <div style={{ minHeight: '80vh', background: 'var(--primary-light)' }}>
      {/* Hero Banner */}
      <div style={{
        background: 'linear-gradient(135deg, var(--primary-dark) 0%, #1a2840 100%)',
        padding: 'clamp(36px, 6vw, 60px) 16px 40px',
        borderBottom: '3px solid var(--accent-color)'
      }}>
        <div className="container" style={{ maxWidth: '760px', paddingLeft: '14px', paddingRight: '14px' }}>
          <button
            onClick={() => navigateTo('blog')}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '6px',
              background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)',
              color: 'rgba(255,255,255,0.85)', padding: '6px 14px', borderRadius: '20px',
              fontSize: '0.8rem', cursor: 'pointer', marginBottom: '24px',
              transition: 'all 0.2s', fontWeight: '500'
            }}
            onMouseEnter={e => { e.target.style.background = 'rgba(255,255,255,0.2)'; }}
            onMouseLeave={e => { e.target.style.background = 'rgba(255,255,255,0.1)'; }}
          >
            &larr; Back to Articles
          </button>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
            <span style={{
              padding: '4px 12px', borderRadius: '20px', fontSize: '0.76rem', fontWeight: '600',
              background: 'rgba(201,168,76,0.2)', border: '1px solid rgba(201,168,76,0.4)', color: 'var(--accent-color)'
            }}>Article</span>
          </div>
          <h1 style={{
            fontSize: 'clamp(1.5rem, 4.5vw, 2.3rem)', color: 'white', margin: '0 0 16px',
            lineHeight: '1.3', fontFamily: 'var(--font-serif)'
          }}>{title}</h1>
          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.85rem' }}>
              ✍ By <strong style={{ color: 'white' }}>{author}</strong>
            </span>
            {dateStr && (
              <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem' }}>
                {dateStr}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Article Body */}
      <div className="container" style={{ maxWidth: '760px', padding: '36px 16px 60px' }}>
        {coverImg && (
          <div style={{ width: '100%', maxHeight: '420px', borderRadius: '16px', overflow: 'hidden', marginBottom: '28px', border: '1px solid var(--border-color)', boxShadow: '0 4px 20px rgba(0,0,0,0.08)' }}>
            <img src={coverImg} alt={title} style={{ width: '100%', height: '100%', maxHeight: '420px', objectFit: 'cover' }} />
          </div>
        )}
        {excerpt && (
          <p style={{
            fontSize: '1.05rem', color: 'var(--text-muted)', lineHeight: '1.8',
            marginBottom: '1.8rem', paddingBottom: '1.8rem',
            borderBottom: '1px solid var(--border-color)', fontStyle: 'italic'
          }}>{excerpt}</p>
        )}
        <div style={{ fontSize: '0.98rem', color: 'var(--text-color)', lineHeight: '1.85', wordBreak: 'break-word' }}>
          {renderContent(content)}
        </div>

        {/* Gemini AI Assistant */}
        <GeminiAssistant
          articleTitle={title}
          articleContent={`${excerpt}\n\n${stripHtml(content)}`}
        />
      </div>
    </div>
  );
}


// ─── Blog List / Search View ──────────────────────────────────────────────────
function BlogList({ blogs = [], navigateTo }) {
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const POSTS_PER_PAGE = 6;

  // Reset page when search query changes
  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const q = search.trim().toLowerCase();
  const filtered = blogs.filter(b => {
    if (!b) return false;
    return (
      (b.title || '').toLowerCase().includes(q) ||
      (b.author || '').toLowerCase().includes(q) ||
      (b.excerpt || '').toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / POSTS_PER_PAGE));
  const page = Math.min(currentPage, totalPages);
  const paginatedBlogs = filtered.slice((page - 1) * POSTS_PER_PAGE, page * POSTS_PER_PAGE);

  function goToPage(nextPage) {
    setCurrentPage(nextPage);
    document.querySelector('.article-library-heading')?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  return (
    <div className="article-library">
      <section className="article-library-hero">
        <div className="container">
          <h1>Articles &amp; Session Recaps</h1>
          <p>Explore ideas and takeaways from Intellect Circle sessions.</p>
          <div className="article-search" role="search">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" /><path d="m16 16 4 4" />
            </svg>
            <input
              type="search"
              aria-label="Search articles"
              placeholder="Search by title, author, or topic"
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
            {search && <button type="button" aria-label="Clear article search" onClick={() => setSearch('')}>×</button>}
          </div>
        </div>
      </section>

      <section className="article-library-content container" aria-label="Articles">
        <div className="article-library-heading">
          <h2>{q ? 'Search results' : 'Latest articles'}</h2>
          <p aria-live="polite">{filtered.length} {filtered.length === 1 ? 'article' : 'articles'}</p>
        </div>

        {paginatedBlogs.length > 0 ? (
          <div className="article-library-grid">
            {paginatedBlogs.map(blog => (
              <BlogCard key={blog.id} blog={blog} navigateTo={navigateTo} />
            ))}
          </div>
        ) : (
          <div className="article-library-empty">
            <h3>{q ? 'No matching articles' : 'No articles published yet'}</h3>
            {q && <button type="button" className="btn btn-outline" onClick={() => setSearch('')}>Clear search</button>}
          </div>
        )}

        {totalPages > 1 && (
          <nav className="article-library-pagination" aria-label="Article pages">
            <button
              type="button"
              disabled={page === 1}
              onClick={() => goToPage(page - 1)}
            >← Previous</button>
            <span aria-live="polite">Page {page} of {totalPages}</span>
            <button
              type="button"
              disabled={page === totalPages}
              onClick={() => goToPage(page + 1)}
            >Next →</button>
          </nav>
        )}
      </section>
    </div>
  );
}

function BlogCover({ src }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="article-tile-cover" aria-hidden="true">
      {src && !failed
        ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
        : <BookOpenIcon />}
    </div>
  );
}

function BlogCard({ blog, navigateTo }) {
  const titleId = useId();
  const publication = blog.publishedAt || blog.published_at;
  const date = blog.date || formatDate(publication);
  const author = blog.author || 'Intellect Circle';
  const excerpt = stripHtml(blog.excerpt || blog.summary);
  const cover = blog.cover_image || blog.coverImage || '';

  const openArticle = (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigateTo('blog', blog.id);
  };

  return (
    <article className="article-tile">
      <a href={`/blog/${encodeURIComponent(blog.id)}`} aria-labelledby={titleId} onClick={openArticle}>
        <BlogCover key={cover} src={cover} />
        <div className="article-tile-body">
          {date && <time dateTime={publication || undefined}>{date}</time>}
          <h3 id={titleId}>{blog.title || 'Untitled Article'}</h3>
          {excerpt && <p>{excerpt}</p>}
          <div className="article-tile-footer">
            <span>{author}</span>
            <span className="article-tile-action" aria-hidden="true">Read article <span>→</span></span>
          </div>
        </div>
      </a>
    </article>
  );
}

// ─── Main Blog Page Component ─────────────────────────────────────────────────
export default function Blog({ blogPostId, data, navigateTo }) {
  const rawBlogs = Array.isArray(data?.blog) ? data.blog : [];

  const blogs = [...rawBlogs].sort((a, b) => {
    const timeA = a ? new Date(a.date || a.published_at || a.publishedAt || 0).getTime() || 0 : 0;
    const timeB = b ? new Date(b.date || b.published_at || b.publishedAt || 0).getTime() || 0 : 0;
    return timeB - timeA;
  });

  // If there's a valid post ID in props/URL
  const targetId = blogPostId && blogPostId !== 'undefined' && blogPostId !== 'null' ? String(blogPostId).trim() : '';

  if (targetId) {
    const post = blogs.find(b => b && (String(b.id).trim() === targetId || (b.title && String(b.title).toLowerCase().trim() === targetId.toLowerCase())));
    if (post) return <ArticleView blog={post} navigateTo={navigateTo} />;

    return (
      <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '16px', padding: '40px 20px', textAlign: 'center' }}>
        <h2 style={{ color: 'var(--primary-dark)', fontFamily: 'var(--font-serif)' }}>Article Not Found</h2>
        <p style={{ color: 'var(--text-muted)', maxWidth: '400px' }}>We couldn't find the requested article. It may have been removed or updated.</p>
        <button onClick={() => navigateTo('blog')} className="btn btn-accent">&larr; Browse All Articles</button>
      </div>
    );
  }

  return <BlogList blogs={blogs} navigateTo={navigateTo} />;
}
