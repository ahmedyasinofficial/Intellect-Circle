import React, { useState, useEffect, useRef, useCallback } from 'react';
import './RichTextEditor.css';

// ─── Format date for live preview ─────────────────────────────────────────────

const RteIcons = {
  Text: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7V4h16v3M9 20h6M12 4v16"/></svg>,
  Media: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>,
  Blocks: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>,
  Templates: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="18" height="7" x="3" y="3" rx="1"/><rect width="9" height="7" x="3" y="14" rx="1"/><rect width="5" height="7" x="16" y="14" rx="1"/></svg>,
  Tools: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>,
  Plus: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14"/></svg>,
  Folder: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>,
  Video: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.934a.5.5 0 0 0-.777-.416L16 11Z"/><rect width="14" height="14" x="2" y="5" rx="2"/></svg>,
  Link: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>,
  Code: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>,
  Table: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>,
  Tag: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/></svg>,
  Callout: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>,
  Accordion: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6"/></svg>,
  Quote: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/></svg>,
  Stats: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/></svg>,
  Comparison: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/></svg>,
  Steps: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="10" x2="21" y1="6" y2="6"/><line x1="10" x2="21" y1="12" y2="12"/><line x1="10" x2="21" y1="18" y2="18"/><path d="M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/></svg>,
  Banner: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>,
  Author: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
  Search: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/></svg>,
  Copy: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>,
  File: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg>,
  Keyboard: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/></svg>,
  Trash: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>,
  Upload: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>,
  Save: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>,
  Paper: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,
  Monitor: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>,
  Moon: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>,
  Smartphone: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="14" height="20" x="5" y="2" rx="2"/><line x1="12" x2="12.01" y1="18" y2="18"/></svg>,
  Expand: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/></svg>,
  Check: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>,
  Pencil: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>,
  Info: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>,
  Alert: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  Target: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>,
  Pin: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-2l-2-2V5a1 1 0 0 0-1-1h-8a1 1 0 0 0-1 1v8l-2 2v2z"/></svg>,
  Message: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>,
  Sparkles: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z"/></svg>,
  Book: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"/><path d="M6 6h10M6 10h10"/></svg>,
  Cpu: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2"/></svg>
};

function formatPreviewDate(dateVal) {
  if (!dateVal) {
    return new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  }
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return String(dateVal);
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  } catch {
    return String(dateVal);
  }
}

// ─── Convert Legacy Markdown to Clean HTML for visual editor ──────────────────
function convertLegacyMarkdownToHtml(text) {
  if (!text) return '';
  if (/<(p|h[1-6]|div|ul|ol|table|blockquote|pre|code|strong|em|img|a|figure|iframe|hr|details|video|audio)\b/i.test(text)) {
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

// ─── Smart Video / Media Snippet Generator ────────────────────────────────────
function getEmbedSnippet(rawInput) {
  if (!rawInput) return '';
  const trimmed = rawInput.trim();

  // 1. If user pasted a full <iframe> snippet
  if (trimmed.startsWith('<iframe')) {
    const srcMatch = trimmed.match(/src=["']([^"']+)["']/i);
    const src = srcMatch ? srcMatch[1] : '';
    if (src) {
      return `
        <div class="blog-video-wrapper">
          <iframe src="${src}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
        </div>
        <p><br></p>
      `;
    }
    return `
      <div class="blog-video-wrapper">
        ${trimmed}
      </div>
      <p><br></p>
    `;
  }

  // 2. Direct Video Files (.mp4, .webm, .mov)
  if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(trimmed)) {
    return `
      <div class="blog-video-wrapper" style="padding-bottom:0;height:auto;background:#000;">
        <video controls style="width:100%;border-radius:12px;display:block;">
          <source src="${trimmed}" type="video/mp4" />
          Your browser does not support HTML5 video.
        </video>
      </div>
      <p><br></p>
    `;
  }

  // 3. YouTube (Standard, Shorts, Embed, youtu.be)
  const ytMatch = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/))([\w-]{11})/i);
  if (ytMatch) {
    const videoId = ytMatch[1];
    return `
      <div class="blog-video-wrapper">
        <iframe src="https://www.youtube.com/embed/${videoId}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
      </div>
      <p><br></p>
    `;
  }

  // 4. Vimeo
  const vimeoMatch = trimmed.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch) {
    const vimeoId = vimeoMatch[1];
    return `
      <div class="blog-video-wrapper">
        <iframe src="https://player.vimeo.com/video/${vimeoId}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>
      </div>
      <p><br></p>
    `;
  }

  // Fallback: If it's a URL, wrap in iframe
  return `
    <div class="blog-video-wrapper">
      <iframe src="${trimmed}" allowfullscreen></iframe>
    </div>
    <p><br></p>
  `;
}

export default function RichTextEditor({
  value = '',
  onChange,
  triggerMediaPicker,
  placeholder = 'Write your article here with rich headings, styling, code blocks, lists, and images...',
  articleMetadata = {}
}) {
  const editorRef = useRef(null);
  const lastSyncedValue = useRef(null);

  // View States
  const [activeTab, setActiveTab] = useState('visual'); // 'visual' | 'source' | 'preview'
  const [ribbonTab, setRibbonTab] = useState('text'); // 'text' | 'media' | 'blocks' | 'templates' | 'tools'
  const [canvasTheme, setCanvasTheme] = useState('paper'); // 'paper' | 'clean' | 'dark'
  const [previewDevice, setPreviewDevice] = useState('desktop'); // 'desktop' | 'mobile' | 'full'
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sourceCode, setSourceCode] = useState('');
  const [lastSavedTime, setLastSavedTime] = useState('');
  const [quickBlockModal, setQuickBlockModal] = useState(false);
  const [customTemplates, setCustomTemplates] = useState(() => {
    try {
      const saved = localStorage.getItem('ic_custom_blog_templates');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [saveTemplateModal, setSaveTemplateModal] = useState({ open: false, title: '', category: 'General', description: '' });
  const uploadTemplateRef = useRef(null);
  const [toastMessage, setToastMessage] = useState(null);
  const [showCasePopover, setShowCasePopover] = useState(false);

  // Dropdowns & Popovers
  const [showColorPopover, setShowColorPopover] = useState(false);
  const [showHighlightPopover, setShowHighlightPopover] = useState(false);
  const [showSpacingPopover, setShowSpacingPopover] = useState(false);
  const [showTableMenu, setShowTableMenu] = useState(false);
  const [showBadgeMenu, setShowBadgeMenu] = useState(false);

  // Spacing & Typography Preferences
  const [lineHeight, setLineHeight] = useState('standard');
  const [paragraphSpacing, setParagraphSpacing] = useState('standard');

  // Modals
  const [linkModal, setLinkModal] = useState({ open: false, url: '', text: '', newTab: true });
  const [imageModal, setImageModal] = useState({ open: false, url: '', alt: '', caption: '', width: '100%' });
  const [codeModal, setCodeModal] = useState({ open: false, language: 'javascript', code: '' });
  const [videoModal, setVideoModal] = useState({ open: false, url: '' });
  const [calloutModal, setCalloutModal] = useState({ open: false, type: 'tip', title: 'Key Insight', text: '' });
  const [accordionModal, setAccordionModal] = useState({ open: false, title: 'Frequently Asked Question / Key Detail', content: '' });
  const [quoteModal, setQuoteModal] = useState({ open: false, text: '', author: '' });
  const [specialCharsModal, setSpecialCharsModal] = useState(false);
  const [shortcutsModal, setShortcutsModal] = useState(false);
  const [findBar, setFindBar] = useState({ open: false, find: '', replace: '' });
  const [savedSelection, setSavedSelection] = useState(null);

  // Statistics
  const [stats, setStats] = useState({ words: 0, characters: 0, readTime: '1 min read' });

  // ─── Find & Replace ───────────────────────────────────────────────────────────
  const executeFindReplace = () => {
    if (!editorRef.current || !findBar.find) return;
    const html = editorRef.current.innerHTML;
    const escaped = findBar.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    const replaced = html.replace(regex, findBar.replace);
    editorRef.current.innerHTML = replaced;
    lastSyncedValue.current = replaced;
    setSourceCode(replaced);
    if (onChange) onChange(replaced);
    setFindBar(prev => ({ ...prev, open: false }));
  };

  // ─── Special Character Insert ─────────────────────────────────────────────────
  const insertSpecialChar = (char) => {
    if (editorRef.current) {
      editorRef.current.focus();
    }
    document.execCommand('insertText', false, char);
    handleContentInput();
  };

  const specialChars = [
    '©','®','™','°','±','×','÷','≈','≠','≤','≥','∞','√','∑','∏','∫',
    '→','←','↑','↓','↔','⇒','⇐','⇔','⇑','⇓','∈','∉','⊂','⊃','∪','∩',
    '€','£','¥','¢','¤','α','β','γ','δ','ε','λ','μ','π','σ','τ','φ',
    'Ω','∀','∃','∄','∂','∇','⊕','⊗','•','‣','⁂','†','‡','§','¶','※',
    '"','"','\'','\'','«','»','—','–','…','‐','⟨','⟩','⌘','⌥','⇧','⌃'
  ];

  // ─── Calculate Stats ──────────────────────────────────────────────────────────
  const calculateStats = useCallback((html) => {
    if (!html) {
      setStats({ words: 0, characters: 0, readTime: '0 min read' });
      return;
    }
    const temp = document.createElement('div');
    temp.innerHTML = html;
    const text = temp.textContent || temp.innerText || '';
    const cleanText = text.trim();
    const words = cleanText ? cleanText.split(/\s+/).length : 0;
    const characters = cleanText.length;
    const minutes = Math.max(1, Math.ceil(words / 200));
    setStats({
      words,
      characters,
      readTime: `~${minutes} min read`
    });
  }, []);

  // ─── Initialize Content & Synchronize with Parent ────────────────────────────
  useEffect(() => {
    if (value !== lastSyncedValue.current) {
      const cleanHtml = convertLegacyMarkdownToHtml(value || '');
      lastSyncedValue.current = value || '';
      setSourceCode(cleanHtml);
      calculateStats(cleanHtml);

      if (editorRef.current && editorRef.current.innerHTML !== cleanHtml) {
        editorRef.current.innerHTML = cleanHtml;
      }
    }
  }, [value, calculateStats]);

  // ─── Switch Tab without Any Content Loss ──────────────────────────────────────
  const handleTabSwitch = (newTab) => {
    if (activeTab === newTab) return;

    if (activeTab === 'visual') {
      const liveHtml = editorRef.current ? editorRef.current.innerHTML : '';
      lastSyncedValue.current = liveHtml;
      setSourceCode(liveHtml);
      calculateStats(liveHtml);
      if (onChange) onChange(liveHtml);
    } else if (activeTab === 'source') {
      lastSyncedValue.current = sourceCode;
      if (editorRef.current && editorRef.current.innerHTML !== sourceCode) {
        editorRef.current.innerHTML = sourceCode;
      }
      calculateStats(sourceCode);
      if (onChange) onChange(sourceCode);
    }

    if (newTab === 'visual') {
      if (editorRef.current && editorRef.current.innerHTML !== sourceCode) {
        editorRef.current.innerHTML = sourceCode;
      }
    }

    setActiveTab(newTab);
  };

  // ─── Toast Feedback Helper ──────────────────────────────────────────────────
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // ─── Local Auto-Save Draft ──────────────────────────────────────────────────
  useEffect(() => {
    if (!sourceCode || sourceCode.length < 10) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem('ic_blog_editor_draft', sourceCode);
        const now = new Date();
        setLastSavedTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      } catch {}
    }, 1500);
    return () => clearTimeout(timer);
  }, [sourceCode]);

  // Restore Draft
  const restoreDraft = () => {
    try {
      const draft = localStorage.getItem('ic_blog_editor_draft');
      if (draft && window.confirm('Restore your previously auto-saved draft?')) {
        if (editorRef.current) editorRef.current.innerHTML = draft;
        lastSyncedValue.current = draft;
        setSourceCode(draft);
        calculateStats(draft);
        if (onChange) onChange(draft);
        showToast('✓ Restored draft successfully!');
      } else if (!draft) {
        showToast('No auto-saved draft found.');
      }
    } catch {}
  };

  // ─── Text Case Converter ─────────────────────────────────────────────────────
  const transformCase = (type) => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const selectedText = sel.toString();
    if (!selectedText) {
      alert('Please highlight some text first to convert its case.');
      return;
    }

    let transformed = selectedText;
    if (type === 'upper') transformed = selectedText.toUpperCase();
    else if (type === 'lower') transformed = selectedText.toLowerCase();
    else if (type === 'title') {
      transformed = selectedText.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
    }

    document.execCommand('insertText', false, transformed);
    handleContentInput();
    setShowCasePopover(false);
    showToast(`✓ Converted to ${type.toUpperCase()}`);
  };

  // ─── Smart UI Component Inserters ───────────────────────────────────────────
  const insertStatsBlock = () => {
    const snippet = `
      <div class="blog-stats-grid">
        <div class="blog-stat-card">
          <div class="blog-stat-number">98%</div>
          <div class="blog-stat-label">Retention Rate</div>
        </div>
        <div class="blog-stat-card">
          <div class="blog-stat-number">3.5x</div>
          <div class="blog-stat-label">Faster Execution</div>
        </div>
        <div class="blog-stat-card">
          <div class="blog-stat-number">1,200+</div>
          <div class="blog-stat-label">Active Leaders</div>
        </div>
      </div>
      <p><br></p>
    `;
    insertCustomHtml(snippet);
    setQuickBlockModal(false);
    showToast('✓ Inserted Metrics Showcase Block');
  };

  const insertProsConsBlock = () => {
    const snippet = `
      <div class="blog-pros-cons">
        <div class="blog-pros-col">
          <h4>✓ Strategic Advantages</h4>
          <ul>
            <li>High leverage focus on high-yield analytical tasks</li>
            <li>Elimination of siloed coordination overhead</li>
            <li>Compounding knowledge network across cohorts</li>
          </ul>
        </div>
        <div class="blog-cons-col">
          <h4>⚠ Potential Bottlenecks</h4>
          <ul>
            <li>Requires rigorous baseline preparation</li>
            <li>Steeper initial cognitive onboarding curve</li>
          </ul>
        </div>
      </div>
      <p><br></p>
    `;
    insertCustomHtml(snippet);
    setQuickBlockModal(false);
    showToast('✓ Inserted Pros & Cons Matrix');
  };

  const insertStepsBlock = () => {
    const snippet = `
      <div class="blog-steps-grid">
        <div class="blog-step-item">
          <div class="blog-step-number">1</div>
          <div class="blog-step-body">
            <strong>Phase 1: Hypothesis Formulation</strong>
            <p>Deconstruct the problem down to indisputable first principles before constructing solutions.</p>
          </div>
        </div>
        <div class="blog-step-item">
          <div class="blog-step-number">2</div>
          <div class="blog-step-body">
            <strong>Phase 2: Adversarial Stress Testing</strong>
            <p>Subject each model to real-world edge cases, counterarguments, and simulation limits.</p>
          </div>
        </div>
        <div class="blog-step-item">
          <div class="blog-step-number">3</div>
          <div class="blog-step-body">
            <strong>Phase 3: Synthesis &amp; Framework Rollout</strong>
            <p>Publish documented takeaways, playbooks, and standardized execution playbooks.</p>
          </div>
        </div>
      </div>
      <p><br></p>
    `;
    insertCustomHtml(snippet);
    setQuickBlockModal(false);
    showToast('✓ Inserted Step-by-Step Flow');
  };

  const insertActionBannerBlock = () => {
    const snippet = `
      <div class="blog-action-banner">
        <div class="blog-action-banner-text">
          <h4>Join the Upcoming Discussion Circle</h4>
          <p>Explore these frameworks live with cohort members and lead contributors in our next session.</p>
        </div>
        <a href="#/sessions" class="blog-action-banner-btn">Explore Next Session →</a>
      </div>
      <p><br></p>
    `;
    insertCustomHtml(snippet);
    setQuickBlockModal(false);
    showToast('✓ Inserted Action Banner');
  };

  const insertAuthorBioBlock = () => {
    const snippet = `
      <div style="margin: 2.5rem 0; padding: 20px 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #f8fafc; display: flex; gap: 16px; align-items: center;">
        <div style="width: 56px; height: 56px; border-radius: 50%; background: var(--accent-color, #c9a84c); color: #0f172a; display: flex; align-items: center; justify-content: center; font-size: 1.5rem; flex-shrink: 0; font-weight: bold;">IC</div>
        <div>
          <strong style="display: block; font-size: 1rem; color: #0f172a; margin-bottom: 2px;">Written by ${articleMetadata.author || 'Intellect Circle Member'}</strong>
          <p style="margin: 0; font-size: 0.85rem; color: #64748b; line-height: 1.4;">Active contributor to Intellect Circle cohort sessions, researching systemic technology, economics, and interdisciplinary problem solving.</p>
        </div>
      </div>
      <p><br></p>
    `;
    insertCustomHtml(snippet);
    setQuickBlockModal(false);
    showToast('✓ Inserted Author Card');
  };

  // Copy Clean HTML
  const copyCleanHtml = () => {
    const content = editorRef.current ? editorRef.current.innerHTML : sourceCode;
    navigator.clipboard.writeText(content);
    showToast('✓ Copied Clean HTML to Clipboard!');
  };

  // Copy Plain Text
  const copyPlainText = () => {
    const content = editorRef.current ? (editorRef.current.innerText || editorRef.current.textContent) : sourceCode;
    navigator.clipboard.writeText(content);
    showToast('✓ Copied Plain Text to Clipboard!');
  };

  // Clear Canvas
  const clearEditorContent = () => {
    if (window.confirm('Clear all content from the editor canvas?')) {
      if (editorRef.current) editorRef.current.innerHTML = '<p><br></p>';
      lastSyncedValue.current = '<p><br></p>';
      setSourceCode('<p><br></p>');
      calculateStats('<p><br></p>');
      if (onChange) onChange('<p><br></p>');
      showToast('Canvas cleared');
    }
  };

  // Save current text selection before opening modals
  const saveCurrentSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      setSavedSelection(sel.getRangeAt(0));
    }
  };

  const restoreSelection = () => {
    if (!savedSelection) return;
    try {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(savedSelection);
    } catch {}
  };

  // ─── Handle Content Change in Visual Mode ────────────────────────────────────
  const handleContentInput = () => {
    if (!editorRef.current) return;
    const html = editorRef.current.innerHTML;
    lastSyncedValue.current = html;
    setSourceCode(html);
    calculateStats(html);
    if (onChange) {
      onChange(html);
    }
  };

  // ─── Handle Content Change in HTML Source Mode ───────────────────────────────
  const handleSourceChange = (e) => {
    const newHtml = e.target.value;
    lastSyncedValue.current = newHtml;
    setSourceCode(newHtml);
    calculateStats(newHtml);
    if (editorRef.current) {
      editorRef.current.innerHTML = newHtml;
    }
    if (onChange) {
      onChange(newHtml);
    }
  };

  // ─── ExecCommand Helper ───────────────────────────────────────────────────────
  const execCmd = (command, val = null) => {
    if (activeTab !== 'visual') return;
    if (editorRef.current) {
      editorRef.current.focus();
    }
    document.execCommand(command, false, val);
    handleContentInput();
  };

  // ─── Custom HTML Insertion (Never Fails) ──────────────────────────────────────
  const insertCustomHtml = (htmlSnippet) => {
    if (activeTab !== 'visual') {
      const newSource = sourceCode + '\n' + htmlSnippet;
      lastSyncedValue.current = newSource;
      setSourceCode(newSource);
      if (onChange) onChange(newSource);
      return;
    }

    if (editorRef.current) {
      editorRef.current.focus();
    }

    if (savedSelection) {
      restoreSelection();
    }

    const sel = window.getSelection();
    let inserted = false;

    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      if (editorRef.current && editorRef.current.contains(range.commonAncestorContainer)) {
        range.deleteContents();
        const el = document.createElement('div');
        el.innerHTML = htmlSnippet;
        const frag = document.createDocumentFragment();
        let node;
        while ((node = el.firstChild)) {
          frag.appendChild(node);
        }
        range.insertNode(frag);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
        inserted = true;
      }
    }

    if (!inserted && editorRef.current) {
      editorRef.current.innerHTML += htmlSnippet;
    }

    handleContentInput();
  };

  // ─── Direct Media Library Insert ─────────────────────────────────────────────
  const handleDirectMediaLibraryClick = () => {
    saveCurrentSelection();
    if (triggerMediaPicker) {
      triggerMediaPicker((url) => {
        if (!url) return;
        const snippet = `
          <figure style="margin: 24px 0; text-align: center;">
            <img src="${url}" alt="Article visual" style="width: 100%; max-width: 100%; border-radius: 12px; box-shadow: 0 4px 18px rgba(0,0,0,0.08);" />
          </figure>
          <p><br></p>
        `;
        insertCustomHtml(snippet);
      });
    }
  };

  // ─── Code Block Insertion ─────────────────────────────────────────────────────
  const insertCodeBlock = () => {
    const lang = codeModal.language || 'javascript';
    const langTitle = lang.toUpperCase();
    const rawCode = codeModal.code || '// Paste or write code here...';
    const escapedCode = rawCode
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const snippet = `
      <div class="blog-code-container">
        <div class="blog-code-header">
          <div class="blog-code-header-dots">
            <span></span><span></span><span></span>
          </div>
          <span class="blog-code-lang">${langTitle}</span>
          <button class="blog-code-copy-btn" type="button" onclick="navigator.clipboard.writeText(this.closest('.blog-code-container').querySelector('code').innerText);this.innerText='✓ Copied!';setTimeout(()=>this.innerText='Copy',2000)">Copy</button>
        </div>
        <pre><code class="language-${lang}">${escapedCode}</code></pre>
      </div>
      <p><br></p>
    `;

    insertCustomHtml(snippet);
    setCodeModal({ open: false, language: 'javascript', code: '' });
  };

  // ─── Callout Box Insertion ────────────────────────────────────────────────────
  const insertCalloutBox = () => {
    const iconMap = {
      tip: '💡',
      info: 'ℹ️',
      warning: '⚠️',
      takeaway: '📌',
      action: '🎯',
      quote: '💬'
    };
    const icon = iconMap[calloutModal.type] || '💡';
    const snippet = `
      <div class="blog-callout ${calloutModal.type}">
        <div class="blog-callout-icon">${icon}</div>
        <div class="blog-callout-content">
          <strong style="display:block;margin-bottom:4px;font-size:1rem;">${calloutModal.title || 'Note'}</strong>
          <p>${calloutModal.text || 'Write callout description here...'}</p>
        </div>
      </div>
      <p><br></p>
    `;

    insertCustomHtml(snippet);
    setCalloutModal({ open: false, type: 'tip', title: 'Key Insight', text: '' });
  };

  // ─── Accordion / FAQ Section ──────────────────────────────────────────────────
  const insertAccordion = () => {
    const snippet = `
      <details>
        <summary>${accordionModal.title || 'Click to expand details'}</summary>
        <div class="details-content">
          <p>${accordionModal.content || 'Additional breakdown, arguments, or reference notes go here...'}</p>
        </div>
      </details>
      <p><br></p>
    `;
    insertCustomHtml(snippet);
    setAccordionModal({ open: false, title: 'Frequently Asked Question / Key Detail', content: '' });
  };

  // ─── Tag Badge Insertion ──────────────────────────────────────────────────────
  const insertBadge = (color, text) => {
    const snippet = `<span class="blog-badge ${color}">${text}</span>&nbsp;`;
    insertCustomHtml(snippet);
    setShowBadgeMenu(false);
  };

  // ─── Table Insertion ──────────────────────────────────────────────────────────
  const insertTable = (rows = 3, cols = 3) => {
    let tableHtml = '<div class="table-responsive"><table><thead><tr>';
    for (let c = 1; c <= cols; c++) {
      tableHtml += `<th>Header ${c}</th>`;
    }
    tableHtml += '</tr></thead><tbody>';

    for (let r = 1; r <= rows; r++) {
      tableHtml += '<tr>';
      for (let c = 1; c <= cols; c++) {
        tableHtml += `<td>Row ${r}, Col ${c}</td>`;
      }
      tableHtml += '</tr>';
    }
    tableHtml += '</tbody></table></div><p><br></p>';

    insertCustomHtml(tableHtml);
    setShowTableMenu(false);
  };

  // ─── Image Insertion ──────────────────────────────────────────────────────────
  const insertImage = () => {
    if (!imageModal.url) return;
    const captionHtml = imageModal.caption ? `<figcaption>${imageModal.caption}</figcaption>` : '';
    const snippet = `
      <figure style="margin: 24px 0; text-align: center;">
        <img src="${imageModal.url}" alt="${imageModal.alt || 'Article visual'}" style="width: ${imageModal.width}; max-width: 100%; border-radius: 12px; box-shadow: 0 4px 18px rgba(0,0,0,0.08);" />
        ${captionHtml}
      </figure>
      <p><br></p>
    `;
    insertCustomHtml(snippet);
    setImageModal({ open: false, url: '', alt: '', caption: '', width: '100%' });
  };

  // ─── Video Insertion (Bulletproof) ────────────────────────────────────────────
  const insertVideo = () => {
    if (!videoModal.url) return;
    const snippet = getEmbedSnippet(videoModal.url);
    insertCustomHtml(snippet);
    setVideoModal({ open: false, url: '' });
  };

  // ─── Link Insertion ───────────────────────────────────────────────────────────
  const insertLink = () => {
    if (!linkModal.url) return;
    const target = linkModal.newTab ? ' target="_blank" rel="noopener noreferrer"' : '';
    const text = linkModal.text || linkModal.url;
    const snippet = `<a href="${linkModal.url}"${target}>${text}</a>`;
    insertCustomHtml(snippet);
    setLinkModal({ open: false, url: '', text: '', newTab: true });
  };

  // ─── Pull Quote ───────────────────────────────────────────────────────────────
  const handleSaveCurrentAsTemplate = () => {
    const html = editorRef.current ? editorRef.current.innerHTML : value;
    if (!html || !html.trim()) {
      showToast('Canvas is empty. Add content before saving as template.');
      return;
    }
    setSaveTemplateModal({ open: true, title: '', category: 'General', description: '' });
  };

  const submitSaveTemplate = (e) => {
    e.preventDefault();
    const title = saveTemplateModal.title.trim();
    if (!title) {
      alert('Please enter a title for your template.');
      return;
    }
    const content = editorRef.current ? editorRef.current.innerHTML : value;
    const newTpl = {
      id: 'tpl_' + Date.now(),
      title,
      category: saveTemplateModal.category.trim() || 'Custom',
      description: saveTemplateModal.description.trim() || 'Custom saved template',
      content,
      created_at: new Date().toISOString()
    };
    const updated = [newTpl, ...customTemplates];
    setCustomTemplates(updated);
    try {
      localStorage.setItem('ic_custom_blog_templates', JSON.stringify(updated));
    } catch (err) {
      console.warn('Storage error', err);
    }
    setSaveTemplateModal({ open: false, title: '', category: 'General', description: '' });
    showToast('Template saved successfully!');
  };

  const handleUploadTemplateFile = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const fileText = event.target.result;
        let newItems = [];

        if (file.name.endsWith('.json')) {
          const parsed = JSON.parse(fileText);
          if (Array.isArray(parsed)) {
            newItems = parsed.map((item, idx) => ({
              id: 'tpl_upload_' + Date.now() + '_' + idx,
              title: item.title || ('Uploaded Template ' + (idx + 1)),
              category: item.category || 'Uploaded',
              description: item.description || '',
              content: item.content || item.html || '',
              created_at: new Date().toISOString()
            })).filter(t => t.content);
          } else if (parsed && typeof parsed === 'object') {
            newItems = [{
              id: 'tpl_upload_' + Date.now(),
              title: parsed.title || file.name.replace(/\.json$/i, ''),
              category: parsed.category || 'Uploaded',
              description: parsed.description || '',
              content: parsed.content || parsed.html || fileText,
              created_at: new Date().toISOString()
            }];
          }
        } else {
          const nameClean = file.name.replace(/\.(html|htm)$/i, '');
          newItems = [{
            id: 'tpl_upload_' + Date.now(),
            title: nameClean,
            category: 'Uploaded HTML',
            description: 'Imported from ' + file.name,
            content: fileText,
            created_at: new Date().toISOString()
          }];
        }

        if (newItems.length === 0) {
          showToast('No valid template content found.');
          return;
        }

        const updated = [...newItems, ...customTemplates];
        setCustomTemplates(updated);
        try {
          localStorage.setItem('ic_custom_blog_templates', JSON.stringify(updated));
        } catch (err) {
          console.warn(err);
        }
        showToast('Successfully imported ' + newItems.length + ' template(s)!');
      } catch (err) {
        alert('Could not parse template file: ' + err.message);
      } finally {
        if (uploadTemplateRef.current) {
          uploadTemplateRef.current.value = '';
        }
      }
    };
    reader.readAsText(file);
  };

  const deleteCustomTemplate = (id, e) => {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to delete this custom template?')) {
      const filtered = customTemplates.filter(t => t.id !== id);
      setCustomTemplates(filtered);
      try {
        localStorage.setItem('ic_custom_blog_templates', JSON.stringify(filtered));
      } catch (err) {
        console.warn(err);
      }
      showToast('Template removed');
    }
  };

  const applyCustomTemplate = (tpl) => {
    if (editorRef.current && editorRef.current.innerText.trim().length > 0) {
      if (!window.confirm('Insert template "' + tpl.title + '" into your article?')) {
        return;
      }
    }
    insertCustomHtml(tpl.content);
    showToast('Inserted template: ' + tpl.title);
  };

  const insertQuote = () => {
    const text = quoteModal.text.trim();
    if (!text) return;
    const author = quoteModal.author.trim() || 'Intellect Circle Speaker';
    const snippet = `
      <blockquote class="editorial-quote">
        <p>"${text}"</p>
        <cite>— ${author}</cite>
      </blockquote>
      <p><br></p>
    `;
    insertCustomHtml(snippet);
    setQuoteModal({ open: false, text: '', author: '' });
  };

  // ─── 5 Professional Ready-Made Templates ──────────────────────────────────────
  const applyTemplate = (type) => {
    if (editorRef.current && editorRef.current.innerText.trim().length > 0) {
      if (!window.confirm('Applying this template will append structured sections to your article. Proceed?')) {
        return;
      }
    }

    let templateHtml = '';

    if (type === 'recap') {
      // 1. Session Highlights & Recap
      templateHtml = `
        <span class="blog-badge gold">Session Recap</span>
        <span class="blog-badge emerald">Cohort Discussion</span>
        
        <h2>1. Session Overview &amp; Context</h2>
        <p>Introduce the background of the topic, the central problem statement, and why it was chosen for this session's structured intellectual exploration.</p>
        
        <div class="blog-callout takeaway">
          <div class="blog-callout-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-2l-2-2V5a1 1 0 0 0-1-1h-8a1 1 0 0 0-1 1v8l-2 2v2z"/></svg></div>
          <div class="blog-callout-content">
            <strong>Core Takeaway</strong>
            <p>The single most powerful insight that shaped the debate and challenged consensus among attendees.</p>
          </div>
        </div>

        <h2>2. Key Discussion Pillars</h2>
        <p>Break down the session into structured analytical themes:</p>
        <ul>
          <li><strong>First Principle Thinking:</strong> Deconstructing the core assumptions of the problem.</li>
          <li><strong>Empirical Case Study:</strong> How this model was tested in practical, high-stakes environments.</li>
          <li><strong>Strategic Outlook:</strong> What this means for leaders, engineers, and researchers over the next decade.</li>
        </ul>

        <blockquote class="editorial-quote">
          <p>"The highest form of understanding is not merely recalling facts, but synthesizing opposing perspectives into a coherent framework."</p>
          <cite>— Guest Speaker / Session Lead</cite>
        </blockquote>

        <h2>3. Technical &amp; Practical Perspectives</h2>
        <p>Summarize the quantitative models, code snippets, or workflows examined:</p>
        <div class="blog-code-container">
          <div class="blog-code-header">
            <div class="blog-code-header-dots"><span></span><span></span><span></span></div>
            <span class="blog-code-lang">PYTHON</span>
            <button class="blog-code-copy-btn" type="button" onclick="navigator.clipboard.writeText(this.closest('.blog-code-container').querySelector('code').innerText);this.innerText='✓ Copied!';setTimeout(()=>this.innerText='Copy',2000)">Copy</button>
          </div>
          <pre><code class="language-python"># Example analytical model discussed in the session
def evaluate_cohort_growth(members, baseline):
    return {m.name: (m.score - baseline) / baseline for m in members}
</code></pre>
        </div>

        <h2>4. Action Items &amp; Reflection Checklist</h2>
        <p>Concrete steps members can take immediately:</p>
        <ul class="task-list">
          <li><input type="checkbox" /> Review recommended reading material from the session syllabus.</li>
          <li><input type="checkbox" /> Apply the framework to your current research or work project.</li>
          <li><input type="checkbox" /> Submit questions for the follow-up Q&amp;A circle.</li>
        </ul>
        <div class="blog-divider-stars">✦ ✦ ✦</div>
      `;
    } else if (type === 'essay') {
      // 2. Thought Leadership / Executive Essay
      templateHtml = `
        <span class="blog-badge gold">Thought Leadership</span>
        <span class="blog-badge purple">Perspective</span>

        <h2>The Thesis: Reframing Modern Complexities</h2>
        <p>Open with a strong, counter-intuitive premise that immediately hooks the reader. Avoid generic introductions; dive straight into the crux of the friction.</p>

        <div class="blog-callout tip">
          <div class="blog-callout-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg></div>
          <div class="blog-callout-content">
            <strong>Guiding Principle</strong>
            <p>Complex systems rarely fail from a single catastrophic mistake; they erode through small, neglected compromises.</p>
          </div>
        </div>

        <h2>The Architecture of the Problem</h2>
        <p>Trace the historical roots of why the status quo exists and why conventional solutions continually fall short.</p>

        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Conventional Approach</th>
                <th>Underlying Flaw</th>
                <th>Intellect Circle Proposed Model</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Linear Extrapolation</td>
                <td>Ignores second-order feedback loops</td>
                <td>Dynamic Systems Modeling</td>
              </tr>
              <tr>
                <td>Siloed Specialization</td>
                <td>Misses cross-domain convergence</td>
                <td>Polymathic Synthesis</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>The Strategic Path Forward</h2>
        <p>Outline concrete philosophical and actionable shifts required to navigate this landscape effectively.</p>
        <div class="blog-divider-stars">✦ ✦ ✦</div>
      `;
    } else if (type === 'technical') {
      // 3. Technical & Architecture Guide
      templateHtml = `
        <span class="blog-badge emerald">Technical Guide</span>
        <span class="blog-badge blue">Architecture</span>

        <h2>Abstract</h2>
        <p>A concise, high-signal abstract summarizing the architectural patterns, trade-offs, and benchmarks discussed.</p>

        <h2>System Design &amp; Data Flow</h2>
        <p>Detail how the components interact across the pipeline:</p>
        <ol>
          <li><strong>Ingestion Layer:</strong> High-throughput event streaming with zero loss.</li>
          <li><strong>Transformation Engine:</strong> Distributed processing with schema validation.</li>
          <li><strong>Serving &amp; Analytics:</strong> Sub-second query latency with caching.</li>
        </ol>

        <div class="blog-code-container">
          <div class="blog-code-header">
            <div class="blog-code-header-dots"><span></span><span></span><span></span></div>
            <span class="blog-code-lang">JAVASCRIPT</span>
            <button class="blog-code-copy-btn" type="button" onclick="navigator.clipboard.writeText(this.closest('.blog-code-container').querySelector('code').innerText);this.innerText='✓ Copied!';setTimeout(()=>this.innerText='Copy',2000)">Copy</button>
          </div>
          <pre><code class="language-javascript">// Resilient execution pattern
async function executeWithRetry(fn, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === maxRetries) throw err;
      await new Promise(r => setTimeout(r, 2 ** attempt * 100));
    }
  }
}
</code></pre>
        </div>

        <details>
          <summary>Deep Dive: Edge Case Handling &amp; Security</summary>
          <div class="details-content">
            <p>Ensure that all secrets are rotated using automated KMS policies and that cross-origin requests are strictly validated against token signatures.</p>
          </div>
        </details>
        <hr/>
      `;
    } else if (type === 'spotlight') {
      // 4. Member Spotlight & Interview
      templateHtml = `
        <span class="blog-badge purple">Member Spotlight</span>
        <span class="blog-badge gold">Community</span>

        <h2>Meet the Member</h2>
        <p>Introduce the featured member, their background, their academic or professional domain, and their contributions to Intellect Circle.</p>

        <div class="blog-callout quote">
          <div class="blog-callout-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></div>
          <div class="blog-callout-content">
            <strong>In Their Own Words</strong>
            <p>"Intellect Circle showed me that intense curiosity is a collaborative superpower, not an isolated habit."</p>
          </div>
        </div>

        <h2>Q&amp;A Conversation</h2>
        <p><strong>Q: What sparked your passion for your current field of study?</strong></p>
        <p><em>A:</em> Describe the turning point or curiosity that led to their journey.</p>

        <p><strong>Q: What was the most memorable debate you participated in during our sessions?</strong></p>
        <p><em>A:</em> Detail the arguments, conflicting views, and the synthesis achieved.</p>

        <p><strong>Q: What advice do you have for prospective applicants?</strong></p>
        <p><em>A:</em> Actionable guidance on critical thinking and presentation rigor.</p>
        <div class="blog-divider-stars">✦ ✦ ✦</div>
      `;
    } else if (type === 'casestudy') {
      // 5. Case Study & Strategic Framework
      templateHtml = `
        <span class="blog-badge crimson">Case Study</span>
        <span class="blog-badge gold">Analysis</span>

        <h2>Executive Summary</h2>
        <p>High-level brief summarizing the problem, key interventions, and quantitative results achieved.</p>

        <div class="blog-callout warning">
          <div class="blog-callout-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></div>
          <div class="blog-callout-content">
            <strong>The Core Risk</strong>
            <p>Highlight the primary bottleneck or vulnerability that needed immediate resolution.</p>
          </div>
        </div>

        <h2>Methodology &amp; Comparative Analysis</h2>
        <p>Compare the evaluated scenarios across critical dimensions:</p>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Phase</th>
                <th>Strategic Focus</th>
                <th>Key Metric</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Phase 1</td>
                <td>Diagnostics &amp; Audit</td>
                <td>Time to identify leaks</td>
                <td>-42%</td>
              </tr>
              <tr>
                <td>Phase 2</td>
                <td>Operational Redesign</td>
                <td>Throughput per member</td>
                <td>+185%</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>Recommendations &amp; Key Lessons</h2>
        <p>Synthesize the lasting takeaways that can be adapted to other domains and organizations.</p>
        <hr/>
      `;
    }

    insertCustomHtml(templateHtml);
    setShowTemplateMenu(false);
  };

  // ─── Keydown Shortcuts ────────────────────────────────────────────────────────
  const handleKeyDown = (e) => {
    // Tab for indentation
    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        execCmd('outdent');
      } else {
        execCmd('indent');
      }
    }
    // Ctrl+K / Cmd+K for link
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      saveCurrentSelection();
      const sel = window.getSelection();
      const selectedText = sel ? sel.toString() : '';
      setLinkModal({ open: true, url: '', text: selectedText, newTab: true });
    }
  };

  // ─── Clean Word Paste ─────────────────────────────────────────────────────────
  const handlePaste = (e) => {
    const clipboardData = e.clipboardData;
    if (!clipboardData) return;

    const pastedHtml = clipboardData.getData('text/html');
    if (pastedHtml && /class="?Mso|style="[^"]*mso-/i.test(pastedHtml)) {
      e.preventDefault();
      const cleaned = pastedHtml
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<o:p>[\s\S]*?<\/o:p>/g, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/class="?Mso[a-zA-Z0-9]*"?/gi, '')
        .replace(/style="[^"]*mso-[^"]*"/gi, '');
      document.execCommand('insertHTML', false, cleaned);
      handleContentInput();
    }
  };

  // ─── Palette Colors ───────────────────────────────────────────────────────────
  const textColors = [
    { label: 'Slate', color: '#2D3748' },
    { label: 'Navy', color: '#0F172A' },
    { label: 'Gold', color: '#C9A84C' },
    { label: 'Emerald', color: '#059669' },
    { label: 'Ruby Red', color: '#DC2626' },
    { label: 'Sapphire', color: '#2563EB' },
    { label: 'Purple', color: '#7C3AED' },
    { label: 'Amber', color: '#D97706' },
    { label: 'Muted', color: '#64748B' },
    { label: 'Charcoal', color: '#18181B' }
  ];

  const highlightColors = [
    { label: 'None', color: 'transparent' },
    { label: 'Gold Glow', color: '#FEF3C7' },
    { label: 'Emerald Glow', color: '#D1FAE5' },
    { label: 'Sky Glow', color: '#E0F2FE' },
    { label: 'Coral Glow', color: '#FEE2E2' },
    { label: 'Lavender Glow', color: '#EDE9FE' },
    { label: 'Subtle Slate', color: '#F1F5F9' }
  ];

  // Metadata for exact article simulation
  const previewTitle = articleMetadata.title || 'Untitled Article';
  const previewAuthor = articleMetadata.author || 'Intellect Circle Member';
  const previewDateStr = formatPreviewDate(articleMetadata.published_at || articleMetadata.date);
  const previewCover = articleMetadata.cover_image || '';
  const previewExcerpt = articleMetadata.excerpt || '';

  return (
    <div className={`ic-rte-container ${isFullscreen ? 'fullscreen' : ''}`}>
      {/* ─── Top Utility Bar ─── */}
      <div className="ic-rte-topbar">
        <div className="ic-rte-tabs">
          <button
            type="button"
            className={`ic-rte-tab-btn ${activeTab === 'visual' ? 'active' : ''}`}
            onClick={() => handleTabSwitch('visual')}
            title="Visual Word-style editor"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
            Visual Editor
          </button>
          <button
            type="button"
            className={`ic-rte-tab-btn ${activeTab === 'source' ? 'active' : ''}`}
            onClick={() => handleTabSwitch('source')}
            title="Inspect or edit raw HTML source"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" />
            </svg>
            HTML Source
          </button>
          <button
            type="button"
            className={`ic-rte-tab-btn ${activeTab === 'preview' ? 'active' : ''}`}
            onClick={() => handleTabSwitch('preview')}
            title="Exact replica of the live public article page"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
            </svg>
            Live Reader Preview
          </button>
        </div>

        {/* Middle Auto-save / Restore status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {lastSavedTime && (
            <span className="ic-rte-autosave-badge" title="Automatically backed up to local browser storage">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><RteIcons.Check /> Auto-saved {lastSavedTime}</span>
            </span>
          )}
          <button
            type="button"
            className="ic-rte-zen-btn"
            style={{ fontSize: '0.72rem', padding: '3px 8px' }}
            onClick={restoreDraft}
            title="Restore previous auto-saved draft"
          >
            ↻ Restore Draft
          </button>
        </div>

        <div className="ic-rte-topbar-actions">
          {/* Quick Component Add Trigger */}
          <button
            type="button"
            className="ic-rte-quick-block-btn"
            onClick={() => setQuickBlockModal(true)}
            title="Add smart components, media, tables, and callouts"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Plus /> Add Component</span>
          </button>

          {/* Canvas Theme Switcher */}
          <div style={{ display: 'flex', alignItems: 'center', background: '#f1f5f9', borderRadius: '6px', padding: '2px' }}>
            <button
              type="button"
              className={`ic-rte-zen-btn ${canvasTheme === 'paper' ? 'active' : ''}`}
              style={{ fontSize: '0.72rem', padding: '3px 7px', border: 'none', background: canvasTheme === 'paper' ? '#fff' : 'transparent', borderRadius: '4px' }}
              onClick={() => setCanvasTheme('paper')}
              title="Paper Document Canvas (Word Style)"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><RteIcons.Paper /> Paper</span>
            </button>
            <button
              type="button"
              className={`ic-rte-zen-btn ${canvasTheme === 'clean' ? 'active' : ''}`}
              style={{ fontSize: '0.72rem', padding: '3px 7px', border: 'none', background: canvasTheme === 'clean' ? '#fff' : 'transparent', borderRadius: '4px' }}
              onClick={() => setCanvasTheme('clean')}
              title="Modern Flat Canvas"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><RteIcons.Monitor /> Clean</span>
            </button>
            <button
              type="button"
              className={`ic-rte-zen-btn ${canvasTheme === 'dark' ? 'active' : ''}`}
              style={{ fontSize: '0.72rem', padding: '3px 7px', border: 'none', background: canvasTheme === 'dark' ? '#0f172a' : 'transparent', color: canvasTheme === 'dark' ? '#fff' : '#64748b', borderRadius: '4px' }}
              onClick={() => setCanvasTheme('dark')}
              title="Night Focus Mode"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><RteIcons.Moon /> Dark</span>
            </button>
          </div>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            className="ic-rte-zen-btn"
            onClick={() => setIsFullscreen(!isFullscreen)}
            title={isFullscreen ? 'Exit Fullscreen Focus' : 'Fullscreen Distraction-Free Focus'}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><RteIcons.Expand /> {isFullscreen ? 'Exit Focus' : 'Fullscreen'}</span>
          </button>
        </div>
      </div>

      {/* ─── Ribbon Category Bar ─── */}
      {activeTab === 'visual' && (
        <div className="ic-rte-ribbon-bar">
          <div className="ic-rte-ribbon-tabs">
            <button
              type="button"
              className={`ic-rte-ribbon-tab ${ribbonTab === 'text' ? 'active' : ''}`}
              onClick={() => setRibbonTab('text')}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><RteIcons.Text /> Formatting</span>
            </button>
            <button
              type="button"
              className={`ic-rte-ribbon-tab ${ribbonTab === 'media' ? 'active' : ''}`}
              onClick={() => setRibbonTab('media')}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><RteIcons.Media /> Media &amp; Embeds</span>
            </button>
            <button
              type="button"
              className={`ic-rte-ribbon-tab ${ribbonTab === 'blocks' ? 'active' : ''}`}
              onClick={() => setRibbonTab('blocks')}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><RteIcons.Blocks /> Smart UI Blocks</span>
            </button>
            <button
              type="button"
              className={`ic-rte-ribbon-tab ${ribbonTab === 'templates' ? 'active' : ''}`}
              onClick={() => setRibbonTab('templates')}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><RteIcons.Templates /> Templates</span>
            </button>
            <button
              type="button"
              className={`ic-rte-ribbon-tab ${ribbonTab === 'tools' ? 'active' : ''}`}
              onClick={() => setRibbonTab('tools')}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><RteIcons.Tools /> Tools &amp; Export</span>
            </button>
          </div>
        </div>
      )}

      {/* ─── Ribbon Toolbar: Category 1 (Text & Typography) ─── */}
      <div className="ic-rte-toolbar" style={{ display: activeTab === 'visual' && ribbonTab === 'text' ? 'flex' : 'none' }}>
        {/* History */}
        <div className="ic-rte-toolgroup">
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('undo')} title="Undo (Ctrl+Z)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" /></svg>
          </button>
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('redo')} title="Redo (Ctrl+Y)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 7v6h-6" /><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13" /></svg>
          </button>
        </div>

        <div className="ic-rte-separator" />

        {/* Block Format */}
        <div className="ic-rte-toolgroup">
          <select
            className="ic-rte-select"
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'p') execCmd('formatBlock', '<p>');
              else if (val.startsWith('h')) execCmd('formatBlock', `<${val}>`);
              else if (val === 'blockquote') execCmd('formatBlock', '<blockquote>');
            }}
            defaultValue="p"
            title="Heading & Structure Format"
          >
            <option value="p">Paragraph (Normal)</option>
            <option value="h1">Heading 1 (Main Title)</option>
            <option value="h2">Heading 2 (Major Section)</option>
            <option value="h3">Heading 3 (Subsection)</option>
            <option value="h4">Heading 4 (Minor Subtitle)</option>
            <option value="blockquote">Blockquote (Quote)</option>
          </select>
        </div>

        {/* Font Family */}
        <div className="ic-rte-toolgroup">
          <select
            className="ic-rte-select"
            onChange={(e) => execCmd('fontName', e.target.value)}
            defaultValue="Inter, sans-serif"
            title="Font Typography"
          >
            <option value="Inter, sans-serif">Inter (Modern Clean)</option>
            <option value="'Playfair Display', Georgia, serif">Playfair Display (Luxury Serif)</option>
            <option value="Georgia, serif">Georgia (Classic Academic)</option>
            <option value="'Merriweather', Georgia, serif">Merriweather (Literary Serif)</option>
            <option value="'Cinzel', serif">Cinzel (Prestige Roman)</option>
            <option value="'Fira Code', monospace">Fira Code (Developer Code)</option>
            <option value="-apple-system, BlinkMacSystemFont, sans-serif">System UI (Apple / Native)</option>
          </select>
        </div>

        {/* Font Size */}
        <div className="ic-rte-toolgroup">
          <select
            className="ic-rte-select"
            onChange={(e) => execCmd('fontSize', e.target.value)}
            defaultValue="3"
            title="Font Size"
          >
            <option value="2">Small (13px)</option>
            <option value="3">Normal (16px)</option>
            <option value="4">Medium (18px)</option>
            <option value="5">Large (22px)</option>
            <option value="6">Huge (28px)</option>
          </select>
        </div>

        <div className="ic-rte-separator" />

        {/* Inline Formats */}
        <div className="ic-rte-toolgroup">
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('bold')} title="Bold (Ctrl+B)"><strong>B</strong></button>
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('italic')} title="Italic (Ctrl+I)"><em>I</em></button>
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('underline')} title="Underline (Ctrl+U)"><u>U</u></button>
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('strikeThrough')} title="Strikethrough"><s>S</s></button>
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('subscript')} title="Subscript (X₂)">X<sub>2</sub></button>
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('superscript')} title="Superscript (X²)">X<sup>2</sup></button>
        </div>

        <div className="ic-rte-separator" />

        {/* Colors & Clear */}
        <div className="ic-rte-toolgroup">
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="ic-rte-btn"
              onClick={() => { saveCurrentSelection(); setShowColorPopover(!showColorPopover); setShowHighlightPopover(false); }}
              title="Text Color"
            >
              <span style={{ fontWeight: 'bold', borderBottom: '3px solid #c9a84c', paddingBottom: '1px' }}>A</span>
            </button>
            {showColorPopover && (
              <div className="ic-rte-color-popover">
                {textColors.map(c => (
                  <div
                    key={c.color}
                    className="ic-rte-color-swatch"
                    style={{ background: c.color }}
                    title={c.label}
                    onClick={() => { restoreSelection(); execCmd('foreColor', c.color); setShowColorPopover(false); }}
                  />
                ))}
              </div>
            )}
          </div>

          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="ic-rte-btn"
              onClick={() => { saveCurrentSelection(); setShowHighlightPopover(!showHighlightPopover); setShowColorPopover(false); }}
              title="Highlight Background Color"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9" /><path d="m16.5 3.5 4 4L7 21l-4 1 1-4L16.5 3.5z" /></svg>
            </button>
            {showHighlightPopover && (
              <div className="ic-rte-color-popover">
                {highlightColors.map(c => (
                  <div
                    key={c.color}
                    className="ic-rte-color-swatch"
                    style={{ background: c.color, border: c.color === 'transparent' ? '1px dashed #94a3b8' : 'none' }}
                    title={c.label}
                    onClick={() => { restoreSelection(); execCmd('hiliteColor', c.color); setShowHighlightPopover(false); }}
                  >
                    {c.color === 'transparent' && <span style={{ fontSize: '10px', color: '#94a3b8' }}>Ø</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Case Convert Popover */}
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="ic-rte-btn"
              onClick={() => setShowCasePopover(!showCasePopover)}
              title="Convert Letter Case"
              style={{ fontSize: '0.78rem', fontWeight: 'bold' }}
            >
              aA▾
            </button>
            {showCasePopover && (
              <div className="ic-rte-color-popover" style={{ width: '150px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: '700', color: '#0f172a' }}>TRANSFORM CASE</div>
                <button type="button" className="ic-rte-tab-btn" onClick={() => transformCase('upper')}>UPPERCASE</button>
                <button type="button" className="ic-rte-tab-btn" onClick={() => transformCase('lower')}>lowercase</button>
                <button type="button" className="ic-rte-tab-btn" onClick={() => transformCase('title')}>Title Case</button>
              </div>
            )}
          </div>

          <button type="button" className="ic-rte-btn" onClick={() => execCmd('removeFormat')} title="Clear Formatting">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7V4h16v3" /><path d="M9 20h6" /><path d="M12 4v16" /><line x1="2" y1="2" x2="22" y2="22" /></svg>
          </button>
        </div>

        <div className="ic-rte-separator" />

        {/* Alignment */}
        <div className="ic-rte-toolgroup">
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('justifyLeft')} title="Align Left">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="17" y1="10" x2="3" y2="10" /><line x1="21" y1="6" x2="3" y2="6" /><line x1="21" y1="14" x2="3" y2="14" /><line x1="17" y1="18" x2="3" y2="18" /></svg>
          </button>
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('justifyCenter')} title="Align Center">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="10" x2="6" y2="10" /><line x1="21" y1="6" x2="3" y2="6" /><line x1="21" y1="14" x2="3" y2="14" /><line x1="18" y1="18" x2="6" y2="18" /></svg>
          </button>
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('justifyRight')} title="Align Right">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="21" y1="10" x2="7" y2="10" /><line x1="21" y1="6" x2="3" y2="6" /><line x1="21" y1="14" x2="3" y2="14" /><line x1="21" y1="18" x2="7" y2="18" /></svg>
          </button>
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('justifyFull')} title="Justify">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="21" y1="10" x2="3" y2="10" /><line x1="21" y1="6" x2="3" y2="6" /><line x1="21" y1="14" x2="3" y2="14" /><line x1="21" y1="18" x2="3" y2="18" /></svg>
          </button>
        </div>

        <div className="ic-rte-separator" />

        {/* Spacing */}
        <div className="ic-rte-toolgroup">
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="ic-rte-btn"
              style={{ width: 'auto', padding: '0 8px', gap: '4px', fontSize: '0.78rem' }}
              onClick={() => setShowSpacingPopover(!showSpacingPopover)}
              title="Adjust Paragraph Spacing & Line Height"
            >
              Spacing ▾
            </button>
            {showSpacingPopover && (
              <div className="ic-rte-color-popover" style={{ width: '230px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#0f172a' }}>PARAGRAPH SPACING</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                  <button type="button" className={`ic-rte-tab-btn ${paragraphSpacing === 'compact' ? 'active' : ''}`} onClick={() => { setParagraphSpacing('compact'); setShowSpacingPopover(false); }}>Compact (8px)</button>
                  <button type="button" className={`ic-rte-tab-btn ${paragraphSpacing === 'standard' ? 'active' : ''}`} onClick={() => { setParagraphSpacing('standard'); setShowSpacingPopover(false); }}>Standard (16px)</button>
                  <button type="button" className={`ic-rte-tab-btn ${paragraphSpacing === 'roomy' ? 'active' : ''}`} onClick={() => { setParagraphSpacing('roomy'); setShowSpacingPopover(false); }}>Roomy (24px)</button>
                  <button type="button" className={`ic-rte-tab-btn ${paragraphSpacing === 'spacious' ? 'active' : ''}`} onClick={() => { setParagraphSpacing('spacious'); setShowSpacingPopover(false); }}>Spacious (32px)</button>
                </div>
                <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#0f172a', marginTop: '6px' }}>LINE HEIGHT</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                  <button type="button" className={`ic-rte-tab-btn ${lineHeight === 'tight' ? 'active' : ''}`} onClick={() => { setLineHeight('tight'); setShowSpacingPopover(false); }}>Tight (1.45)</button>
                  <button type="button" className={`ic-rte-tab-btn ${lineHeight === 'standard' ? 'active' : ''}`} onClick={() => { setLineHeight('standard'); setShowSpacingPopover(false); }}>Standard (1.75)</button>
                  <button type="button" className={`ic-rte-tab-btn ${lineHeight === 'relaxed' ? 'active' : ''}`} onClick={() => { setLineHeight('relaxed'); setShowSpacingPopover(false); }}>Relaxed (1.95)</button>
                  <button type="button" className={`ic-rte-tab-btn ${lineHeight === 'double' ? 'active' : ''}`} onClick={() => { setLineHeight('double'); setShowSpacingPopover(false); }}>Double (2.25)</button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="ic-rte-separator" />

        {/* Lists & Indents */}
        <div className="ic-rte-toolgroup">
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('insertUnorderedList')} title="Bulleted List">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></svg>
          </button>
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('insertOrderedList')} title="Numbered List">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="10" y1="6" x2="21" y2="6" /><line x1="10" y1="12" x2="21" y2="12" /><line x1="10" y1="18" x2="21" y2="18" /><path d="M4 6h1v4" /><path d="M4 10h2" /><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" /></svg>
          </button>
          <button
            type="button"
            className="ic-rte-btn"
            onClick={() => insertCustomHtml('<ul class="task-list"><li><input type="checkbox" /> Task item 1</li><li><input type="checkbox" /> Task item 2</li></ul><p><br></p>')}
            title="Checklist / Task List"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 11 12 14 22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>
          </button>
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('outdent')} title="Decrease Indent (Shift+Tab)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="7 8 3 12 7 16" /><line x1="21" y1="12" x2="11" y2="12" /><line x1="21" y1="6" x2="11" y2="6" /><line x1="21" y1="18" x2="11" y2="18" /></svg>
          </button>
          <button type="button" className="ic-rte-btn" onClick={() => execCmd('indent')} title="Increase Indent (Tab)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="13 8 17 12 13 16" /><line x1="3" y1="12" x2="13" y2="12" /><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="18" x2="21" y2="18" /></svg>
          </button>
        </div>
      </div>

      {/* ─── Ribbon Toolbar: Category 2 (Media & Embeds) ─── */}
      <div className="ic-rte-toolbar" style={{ display: activeTab === 'visual' && ribbonTab === 'media' ? 'flex' : 'none' }}>
        <div className="ic-rte-toolgroup">
          {triggerMediaPicker && (
            <button
              type="button"
              className="ic-rte-btn"
              style={{ width: 'auto', padding: '0 10px', gap: '5px', fontSize: '0.78rem', fontWeight: '700', color: 'var(--accent-color, #c9a84c)' }}
              onClick={handleDirectMediaLibraryClick}
              title="Pick & Insert Image Directly from Media Library"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Folder /> Media Library</span>
            </button>
          )}

          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '0 8px', gap: '4px', fontSize: '0.78rem' }}
            onClick={() => { saveCurrentSelection(); setImageModal({ open: true, url: '', alt: '', caption: '', width: '100%' }); }}
            title="Insert Image (URL / Upload / Width Options)"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Media /> Image Link</span>
          </button>

          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '0 8px', gap: '4px', fontSize: '0.78rem' }}
            onClick={() => { saveCurrentSelection(); setVideoModal({ open: true, url: '' }); }}
            title="Embed Video (YouTube, Shorts, Vimeo, MP4, Iframe)"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Video /> Video</span>
          </button>

          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '0 8px', gap: '4px', fontSize: '0.78rem' }}
            onClick={() => {
              saveCurrentSelection();
              const sel = window.getSelection();
              const selectedText = sel ? sel.toString() : '';
              setLinkModal({ open: true, url: '', text: selectedText, newTab: true });
            }}
            title="Insert Link (Ctrl+K)"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Link /> Link</span>
          </button>

          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '0 8px', gap: '4px', fontSize: '0.78rem' }}
            onClick={() => { saveCurrentSelection(); setCodeModal({ open: true, language: 'javascript', code: '' }); }}
            title="Insert Developer Code Block"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Code /> Code</span>
          </button>
        </div>

        <div className="ic-rte-separator" />

        <div className="ic-rte-toolgroup">
          {/* Table */}
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="ic-rte-btn"
              style={{ width: 'auto', padding: '0 8px', gap: '4px', fontSize: '0.78rem' }}
              onClick={() => setShowTableMenu(!showTableMenu)}
              title="Insert Data Table"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Table /> Table ▾</span>
            </button>
            {showTableMenu && (
              <div className="ic-rte-color-popover" style={{ width: '180px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#0f172a' }}>INSERT TABLE</div>
                <button type="button" className="ic-rte-tab-btn" onClick={() => insertTable(2, 2)}>2 × 2 Grid</button>
                <button type="button" className="ic-rte-tab-btn" onClick={() => insertTable(3, 3)}>3 × 3 Grid</button>
                <button type="button" className="ic-rte-tab-btn" onClick={() => insertTable(4, 3)}>4 × 3 Grid</button>
                <button type="button" className="ic-rte-tab-btn" onClick={() => insertTable(5, 4)}>5 × 4 Grid</button>
              </div>
            )}
          </div>

          {/* Badges */}
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="ic-rte-btn"
              style={{ width: 'auto', padding: '0 8px', gap: '4px', fontSize: '0.78rem' }}
              onClick={() => setShowBadgeMenu(!showBadgeMenu)}
              title="Insert Tag Badge"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Tag /> Badges ▾</span>
            </button>
            {showBadgeMenu && (
              <div className="ic-rte-color-popover" style={{ width: '190px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#0f172a' }}>INSERT BADGE</div>
                <button type="button" className="ic-rte-tab-btn" onClick={() => insertBadge('gold', 'Featured')}>Gold Featured</button>
                <button type="button" className="ic-rte-tab-btn" onClick={() => insertBadge('emerald', 'Verified')}>Emerald Success</button>
                <button type="button" className="ic-rte-tab-btn" onClick={() => insertBadge('blue', 'Insight')}>Blue Info</button>
                <button type="button" className="ic-rte-tab-btn" onClick={() => insertBadge('purple', 'Cohort')}>Purple Cohort</button>
                <button type="button" className="ic-rte-tab-btn" onClick={() => insertBadge('crimson', 'Important')}>Crimson Important</button>
              </div>
            )}
          </div>

          {/* Callout Box */}
          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '0 8px', gap: '4px', fontSize: '0.78rem' }}
            onClick={() => { saveCurrentSelection(); setCalloutModal({ open: true, type: 'tip', title: 'Key Insight', text: '' }); }}
            title="Insert Callout / Alert Box"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Callout /> Callout</span>
          </button>

          {/* Accordion FAQ */}
          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '0 8px', gap: '4px', fontSize: '0.78rem' }}
            onClick={() => { saveCurrentSelection(); setAccordionModal({ open: true, title: 'Frequently Asked Question / Key Detail', content: '' }); }}
            title="Insert Collapsible Accordion (FAQ)"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Accordion /> Accordion FAQ</span>
          </button>

          {/* Pull Quote */}
          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '0 8px', gap: '4px', fontSize: '0.78rem' }}
            onClick={() => { saveCurrentSelection(); setQuoteModal({ open: true, text: '', author: '' }); }}
            title="Insert Editorial Pull-Quote"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Quote /> Pull Quote</span>
          </button>

          {/* Special Chars */}
          <button
            type="button"
            className="ic-rte-btn"
            onClick={() => setSpecialCharsModal(true)}
            title="Special Characters / Math Symbols"
          >
            Ω
          </button>

          {/* Dividers */}
          <button type="button" className="ic-rte-btn" onClick={() => insertCustomHtml('<hr/><p><br></p>')} title="Horizontal Divider">―</button>
          <button type="button" className="ic-rte-btn" onClick={() => insertCustomHtml('<div class="blog-divider-stars">✦ ✦ ✦</div><p><br></p>')} title="Asterism Divider">✦</button>
        </div>
      </div>

      {/* ─── Ribbon Toolbar: Category 3 (Smart UI Blocks) ─── */}
      <div className="ic-rte-toolbar" style={{ display: activeTab === 'visual' && ribbonTab === 'blocks' ? 'flex' : 'none' }}>
        <div className="ic-rte-toolgroup" style={{ flexWrap: 'wrap', gap: '8px' }}>
          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '6px 12px', gap: '6px', fontSize: '0.8rem', fontWeight: '600' }}
            onClick={insertStatsBlock}
            title="Insert 3-card quantitative metrics display"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Stats /> Metrics Showcase</span>
          </button>
          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '6px 12px', gap: '6px', fontSize: '0.8rem', fontWeight: '600' }}
            onClick={insertProsConsBlock}
            title="Insert 2-column comparative advantages vs bottlenecks"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Comparison /> Pros &amp; Cons</span>
          </button>
          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '6px 12px', gap: '6px', fontSize: '0.8rem', fontWeight: '600' }}
            onClick={insertStepsBlock}
            title="Insert 3-phase numbered execution guidance"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Steps /> Step-by-Step Flow</span>
          </button>
          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '6px 12px', gap: '6px', fontSize: '0.8rem', fontWeight: '600' }}
            onClick={insertActionBannerBlock}
            title="Insert CTA banner with session link"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Banner /> Action Banner</span>
          </button>
          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '6px 12px', gap: '6px', fontSize: '0.8rem', fontWeight: '600' }}
            onClick={insertAuthorBioBlock}
            title="Insert Author / Speaker profile card"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Author /> Author Card</span>
          </button>
        </div>
      </div>

      {/* ─── Ribbon Toolbar: Category 4 (Templates) ─── */}
      <div className="ic-rte-toolbar" style={{ display: activeTab === 'visual' && ribbonTab === 'templates' ? 'flex' : 'none', flexDirection: 'column', gap: '10px', alignItems: 'stretch' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', paddingBottom: '6px', borderBottom: '1px solid #334155' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ic-rte-btn"
              style={{ width: 'auto', padding: '6px 14px', fontSize: '0.8rem', fontWeight: 600, background: '#1e293b', border: '1px solid #d4af37', color: '#d4af37' }}
              onClick={handleSaveCurrentAsTemplate}
              title="Save what you have written as a reusable template"
            >
              <RteIcons.Save /> Save Current as Template
            </button>

            <button
              type="button"
              className="ic-rte-btn"
              style={{ width: 'auto', padding: '6px 14px', fontSize: '0.8rem', fontWeight: 600, background: '#1e293b', border: '1px solid #38bdf8', color: '#38bdf8' }}
              onClick={() => uploadTemplateRef.current?.click()}
              title="Upload HTML or JSON template file from your computer"
            >
              <RteIcons.Upload /> Upload Template File (.json / .html)
            </button>
            <input
              type="file"
              ref={uploadTemplateRef}
              accept=".json,.html,.htm"
              style={{ display: 'none' }}
              onChange={handleUploadTemplateFile}
            />
          </div>

          <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
            {customTemplates.length} Custom Template{customTemplates.length === 1 ? '' : 's'} saved
          </div>
        </div>

        {customTemplates.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#d4af37', fontWeight: 700 }}>
              Your Custom &amp; Uploaded Templates
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {customTemplates.map(tpl => (
                <div
                  key={tpl.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '5px 10px',
                    background: '#1e293b',
                    border: '1px solid #475569',
                    borderRadius: '6px',
                    fontSize: '0.8rem',
                    color: '#f8fafc'
                  }}
                >
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', color: '#f8fafc', fontWeight: 600, cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', gap: '6px' }}
                    onClick={() => applyCustomTemplate(tpl)}
                    title={"Insert template: " + (tpl.description || tpl.title)}
                  >
                    <RteIcons.Templates /> {tpl.title}
                  </button>
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '2px', display: 'flex', alignItems: 'center' }}
                    onClick={(e) => deleteCustomTemplate(tpl.id, e)}
                    title="Delete template"
                  >
                    <RteIcons.Trash />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#94a3b8', fontWeight: 700 }}>
            Executive Built-in Frameworks
          </div>
          <div className="ic-rte-toolgroup" style={{ flexWrap: 'wrap', gap: '8px' }}>
            <button type="button" className="ic-rte-btn" style={{ width: 'auto', padding: '6px 12px', fontSize: '0.8rem', fontWeight: '600' }} onClick={() => applyTemplate('recap')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><RteIcons.Book /> Session Recap &amp; Highlights</span>
            </button>
            <button type="button" className="ic-rte-btn" style={{ width: 'auto', padding: '6px 12px', fontSize: '0.8rem', fontWeight: '600' }} onClick={() => applyTemplate('essay')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><RteIcons.Sparkles /> Thought Leadership Essay</span>
            </button>
            <button type="button" className="ic-rte-btn" style={{ width: 'auto', padding: '6px 12px', fontSize: '0.8rem', fontWeight: '600' }} onClick={() => applyTemplate('technical')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><RteIcons.Cpu /> Technical Architecture &amp; Code</span>
            </button>
            <button type="button" className="ic-rte-btn" style={{ width: 'auto', padding: '6px 12px', fontSize: '0.8rem', fontWeight: '600' }} onClick={() => applyTemplate('spotlight')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><RteIcons.Author /> Member Spotlight &amp; Interview</span>
            </button>
            <button type="button" className="ic-rte-btn" style={{ width: 'auto', padding: '6px 12px', fontSize: '0.8rem', fontWeight: '600' }} onClick={() => applyTemplate('casestudy')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><RteIcons.Stats /> Case Study &amp; Framework</span>
            </button>
          </div>
        </div>
      </div>

      {/* ─── Ribbon Toolbar: Category 5 (Tools & Export) ─── */}
      <div className="ic-rte-toolbar" style={{ display: activeTab === 'visual' && ribbonTab === 'tools' ? 'flex' : 'none' }}>
        <div className="ic-rte-toolgroup" style={{ flexWrap: 'wrap', gap: '8px' }}>
          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '6px 12px', fontSize: '0.8rem', fontWeight: '600' }}
            onClick={() => setFindBar(prev => ({ ...prev, open: !prev.open }))}
            title="Find & Replace"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Search /> Find &amp; Replace</span>
          </button>
          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '6px 12px', fontSize: '0.8rem', fontWeight: '600' }}
            onClick={copyCleanHtml}
            title="Copy clean HTML code to clipboard"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Copy /> Copy Clean HTML</span>
          </button>
          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '6px 12px', fontSize: '0.8rem', fontWeight: '600' }}
            onClick={copyPlainText}
            title="Copy pure text without tags"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.File /> Copy Plain Text</span>
          </button>
          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '6px 12px', fontSize: '0.8rem', fontWeight: '600' }}
            onClick={() => setShortcutsModal(true)}
            title="Keyboard shortcuts cheat sheet"
          >
            ⌨️ Keyboard Shortcuts
          </button>
          <button
            type="button"
            className="ic-rte-btn"
            style={{ width: 'auto', padding: '6px 12px', fontSize: '0.8rem', fontWeight: '600', color: '#dc2626' }}
            onClick={clearEditorContent}
            title="Erase all text and start over"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Trash /> Clear Canvas</span>
          </button>
        </div>
      </div>

      {/* ─── Editor Body (Views permanently mounted in DOM to prevent any content loss) ─── */}
      {/* Find & Replace Bar */}
      {findBar.open && activeTab === 'visual' && (
        <div className="ic-rte-find-bar" onClick={e => e.stopPropagation()}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: '700', color: '#0f172a' }}>Find &amp; Replace</span>
            <button type="button" style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem', color: '#64748b' }} onClick={() => setFindBar(p => ({ ...p, open: false }))}>✕</button>
          </div>
          <div className="ic-rte-find-bar-row">
            <label>Find</label>
            <input
              type="text"
              placeholder="Search text..."
              value={findBar.find}
              onChange={e => setFindBar(p => ({ ...p, find: e.target.value }))}
              onKeyDown={e => { if (e.key === 'Enter') executeFindReplace(); }}
              autoFocus
            />
          </div>
          <div className="ic-rte-find-bar-row">
            <label>Replace</label>
            <input
              type="text"
              placeholder="Replace with..."
              value={findBar.replace}
              onChange={e => setFindBar(p => ({ ...p, replace: e.target.value }))}
              onKeyDown={e => { if (e.key === 'Enter') executeFindReplace(); }}
            />
          </div>
          <div className="ic-rte-find-bar-actions">
            <button type="button" className="btn btn-outline" style={{ padding: '4px 12px', fontSize: '0.78rem' }} onClick={() => setFindBar(p => ({ ...p, open: false }))}>Cancel</button>
            <button type="button" className="btn btn-accent" style={{ padding: '4px 12px', fontSize: '0.78rem' }} onClick={executeFindReplace} disabled={!findBar.find}>Replace All</button>
          </div>
        </div>
      )}
      <div className={`ic-rte-body canvas-${canvasTheme}`}>
        {/* VIEW 1: Visual WYSIWYG ContentEditable */}
        <div
          ref={editorRef}
          className={`ic-rte-content blog-rich-content spacing-${paragraphSpacing} lh-${lineHeight}`}
          contentEditable
          suppressContentEditableWarning
          onInput={handleContentInput}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          data-placeholder={placeholder}
          style={{ display: activeTab === 'visual' ? 'block' : 'none' }}
        />

        {/* VIEW 2: HTML Source Code View */}
        <textarea
          className="ic-rte-source-view"
          value={sourceCode}
          onChange={handleSourceChange}
          placeholder="Edit raw HTML content here..."
          spellCheck="false"
          style={{ display: activeTab === 'source' ? 'block' : 'none' }}
        />

        {/* VIEW 3: EXACT BLOG READER PREVIEW REPLICA */}
        <div
          className="ic-rte-preview-container"
          style={{ display: activeTab === 'preview' ? 'flex' : 'none' }}
        >
          {/* Viewport & Device Controls */}
          <div className="ic-rte-preview-topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span className="ic-rte-preview-pill">● LIVE READER VIEW</span>
              <div className="ic-rte-preview-devices">
                <button
                  type="button"
                  className={`ic-rte-preview-device-btn ${previewDevice === 'desktop' ? 'active' : ''}`}
                  onClick={() => setPreviewDevice('desktop')}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Monitor /> Desktop (760px)</span>
                </button>
                <button
                  type="button"
                  className={`ic-rte-preview-device-btn ${previewDevice === 'mobile' ? 'active' : ''}`}
                  onClick={() => setPreviewDevice('mobile')}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Smartphone /> Mobile (390px)</span>
                </button>
                <button
                  type="button"
                  className={`ic-rte-preview-device-btn ${previewDevice === 'full' ? 'active' : ''}`}
                  onClick={() => setPreviewDevice('full')}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Expand /> Full Width</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              className="ic-rte-return-writer-btn"
              onClick={() => handleTabSwitch('visual')}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Pencil /> Return to Writer</span>
            </button>
          </div>

          {/* Exact Simulation Frame */}
          <div className="ic-rte-preview-stage">
            <div className={`ic-rte-preview-viewport ${previewDevice}`}>
              {/* Exact Hero Banner matching Blog.jsx */}
              <div className="ic-rte-preview-hero">
                <div className="ic-rte-preview-hero-inner">
                  <div className="ic-rte-preview-back-btn">
                    &larr; Back to Articles
                  </div>
                  <div>
                    <span className="ic-rte-preview-cat-badge">Article</span>
                  </div>
                  <h1 className="ic-rte-preview-title">
                    {previewTitle}
                  </h1>
                  <div className="ic-rte-preview-meta">
                    <span className="ic-rte-preview-meta-author">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><RteIcons.Author /> By <strong>{previewAuthor}</strong></span>
                    </span>
                    <span className="ic-rte-preview-meta-date">
                      {previewDateStr}
                    </span>
                  </div>
                </div>
              </div>

              {/* Exact Article Body matching Blog.jsx */}
              <div className="ic-rte-preview-body-container">
                {previewCover && (
                  <div className="ic-rte-preview-cover">
                    <img src={previewCover} alt={previewTitle} />
                  </div>
                )}

                {previewExcerpt && (
                  <p className="ic-rte-preview-excerpt">
                    {previewExcerpt}
                  </p>
                )}

                {/* Formatted Content */}
                <div
                  className={`blog-rich-content spacing-${paragraphSpacing} lh-${lineHeight}`}
                  dangerouslySetInnerHTML={{
                    __html: sourceCode || '<p style="color:#94a3b8;font-style:italic;">Start typing in the Visual Editor to see your article formatted here.</p>'
                  }}
                />

                {/* Simulated AI Assistant Box */}
                <div style={{
                  marginTop: '3rem',
                  border: '1px solid rgba(201,168,76,0.35)',
                  borderRadius: '16px',
                  background: 'linear-gradient(135deg, #fffdf5 0%, #fff 100%)',
                  overflow: 'hidden',
                  boxShadow: '0 4px 24px rgba(0,0,0,0.06)'
                }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '14px 18px',
                    background: 'linear-gradient(90deg, #0f172a 0%, #1a2840 100%)'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: 'rgba(212, 175, 55, 0.2)', color: '#d4af37', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><RteIcons.Sparkles /></div>
                      <div>
                        <p style={{ margin: 0, color: 'white', fontWeight: '600', fontSize: '0.88rem' }}>Intellect Circle AI Assistant</p>
                        <p style={{ margin: 0, color: 'rgba(255,255,255,0.6)', fontSize: '0.74rem' }}>Ask anything about this article</p>
                      </div>
                    </div>
                    <span style={{ fontSize: '0.68rem', color: 'var(--accent-color, #c9a84c)', fontWeight: '700', letterSpacing: '0.5px' }}>
                      POWERED BY VENDLLY
                    </span>
                  </div>
                  <div style={{ padding: '16px', color: '#64748b', fontSize: '0.85rem', textAlign: 'center' }}>
                    <em>Reader interaction box enabled on public article page.</em>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Statusbar ─── */}
      <div className="ic-rte-statusbar">
        <div className="ic-rte-statusbar-left">
          <span className="ic-rte-stat-pill">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 6.1H3M21 12.1H3M15.1 18H3"/></svg>
            <strong>{stats.words}</strong>&nbsp;words
          </span>
          <span className="ic-rte-stat-pill">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>
            <strong>{stats.characters}</strong>&nbsp;chars
          </span>
          <span className="ic-rte-stat-pill" style={{ color: 'var(--accent-color, #c9a84c)' }}>
            ⏱ {stats.readTime}
          </span>
        </div>
        <div className="ic-rte-statusbar-right" style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
          <span>Ctrl+B Bold</span>
          <span>·</span>
          <span>Ctrl+I Italic</span>
          <span>·</span>
          <span>Ctrl+K Link</span>
          <span>·</span>
          <span>Tab Indent</span>
          <span>·</span>
          <span style={{ cursor: 'pointer', color: 'var(--accent-color,#c9a84c)', fontWeight: '600' }} onClick={() => setShortcutsModal(true)}>All shortcuts ⌘</span>
        </div>
      </div>

      {/* ─── MODAL: CODE BLOCK ─── */}
      {codeModal.open && (
        <div className="ic-rte-modal-overlay" onClick={() => setCodeModal({ ...codeModal, open: false })}>
          <div className="ic-rte-modal" onClick={e => e.stopPropagation()}>
            <div className="ic-rte-modal-header">
              <h3>Insert Developer Code Block</h3>
              <button type="button" className="ic-rte-modal-close" onClick={() => setCodeModal({ ...codeModal, open: false })}>✕</button>
            </div>
            <div className="ic-rte-modal-body">
              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Language</label>
                <select
                  className="ic-rte-select"
                  style={{ width: '100%', height: '36px' }}
                  value={codeModal.language}
                  onChange={e => setCodeModal({ ...codeModal, language: e.target.value })}
                >
                  <option value="javascript">JavaScript</option>
                  <option value="typescript">TypeScript</option>
                  <option value="python">Python</option>
                  <option value="html">HTML</option>
                  <option value="css">CSS</option>
                  <option value="sql">SQL</option>
                  <option value="json">JSON</option>
                  <option value="bash">Bash / Shell</option>
                  <option value="cpp">C++</option>
                  <option value="java">Java</option>
                  <option value="rust">Rust</option>
                  <option value="text">Plain Text</option>
                </select>
              </div>
              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Code Content</label>
                <textarea
                  className="form-input"
                  rows="7"
                  style={{ width: '100%', fontFamily: 'monospace', fontSize: '0.88rem' }}
                  placeholder="Paste or write code here..."
                  value={codeModal.code}
                  onChange={e => setCodeModal({ ...codeModal, code: e.target.value })}
                />
              </div>
            </div>
            <div className="ic-rte-modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setCodeModal({ ...codeModal, open: false })}>Cancel</button>
              <button type="button" className="btn btn-accent" onClick={insertCodeBlock}>Insert Code Block</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: CALLOUT / ALERT BOX ─── */}
      {calloutModal.open && (
        <div className="ic-rte-modal-overlay" onClick={() => setCalloutModal({ ...calloutModal, open: false })}>
          <div className="ic-rte-modal" onClick={e => e.stopPropagation()}>
            <div className="ic-rte-modal-header">
              <h3>Insert Callout / Highlight Box</h3>
              <button type="button" className="ic-rte-modal-close" onClick={() => setCalloutModal({ ...calloutModal, open: false })}>✕</button>
            </div>
            <div className="ic-rte-modal-body">
              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Callout Style</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                  <button
                    type="button"
                    className={`ic-rte-tab-btn ${calloutModal.type === 'tip' ? 'active' : ''}`}
                    onClick={() => setCalloutModal({ ...calloutModal, type: 'tip', title: 'Best Practice' })}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><RteIcons.Info /> Tip</span>
                  </button>
                  <button
                    type="button"
                    className={`ic-rte-tab-btn ${calloutModal.type === 'info' ? 'active' : ''}`}
                    onClick={() => setCalloutModal({ ...calloutModal, type: 'info', title: 'Information' })}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><RteIcons.Info /> Info</span>
                  </button>
                  <button
                    type="button"
                    className={`ic-rte-tab-btn ${calloutModal.type === 'warning' ? 'active' : ''}`}
                    onClick={() => setCalloutModal({ ...calloutModal, type: 'warning', title: 'Important Warning' })}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><RteIcons.Alert /> Warning</span>
                  </button>
                  <button
                    type="button"
                    className={`ic-rte-tab-btn ${calloutModal.type === 'takeaway' ? 'active' : ''}`}
                    onClick={() => setCalloutModal({ ...calloutModal, type: 'takeaway', title: 'Key Takeaway' })}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><RteIcons.Pin /> Takeaway</span>
                  </button>
                  <button
                    type="button"
                    className={`ic-rte-tab-btn ${calloutModal.type === 'action' ? 'active' : ''}`}
                    onClick={() => setCalloutModal({ ...calloutModal, type: 'action', title: 'Action Item' })}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><RteIcons.Target /> Action</span>
                  </button>
                  <button
                    type="button"
                    className={`ic-rte-tab-btn ${calloutModal.type === 'quote' ? 'active' : ''}`}
                    onClick={() => setCalloutModal({ ...calloutModal, type: 'quote', title: 'Speaker Voice' })}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><RteIcons.Message /> Quote</span>
                  </button>
                </div>
              </div>
              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Title</label>
                <input
                  type="text"
                  className="form-input"
                  style={{ width: '100%' }}
                  value={calloutModal.title}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); insertCalloutBox(); } }}
                  onChange={e => setCalloutModal({ ...calloutModal, title: e.target.value })}
                />
              </div>
              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Description</label>
                <textarea
                  className="form-input"
                  rows="3"
                  style={{ width: '100%' }}
                  placeholder="Explain the takeaway, insight, or advice..."
                  value={calloutModal.text}
                  onChange={e => setCalloutModal({ ...calloutModal, text: e.target.value })}
                />
              </div>
            </div>
            <div className="ic-rte-modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setCalloutModal({ ...calloutModal, open: false })}>Cancel</button>
              <button type="button" className="btn btn-accent" onClick={insertCalloutBox}>Insert Box</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: ACCORDION / FAQ ─── */}
      {accordionModal.open && (
        <div className="ic-rte-modal-overlay" onClick={() => setAccordionModal({ ...accordionModal, open: false })}>
          <div className="ic-rte-modal" onClick={e => e.stopPropagation()}>
            <div className="ic-rte-modal-header">
              <h3>Insert Collapsible Section (FAQ / Deep-Dive)</h3>
              <button type="button" className="ic-rte-modal-close" onClick={() => setAccordionModal({ ...accordionModal, open: false })}>✕</button>
            </div>
            <div className="ic-rte-modal-body">
              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Header / Summary Title</label>
                <input
                  type="text"
                  className="form-input"
                  style={{ width: '100%' }}
                  placeholder="e.g. FAQ: Who is eligible for this program?"
                  value={accordionModal.title}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); insertAccordion(); } }}
                  onChange={e => setAccordionModal({ ...accordionModal, title: e.target.value })}
                />
              </div>
              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Expandable Details Content</label>
                <textarea
                  className="form-input"
                  rows="4"
                  style={{ width: '100%' }}
                  placeholder="The hidden details, explanations, or citations revealed on click..."
                  value={accordionModal.content}
                  onChange={e => setAccordionModal({ ...accordionModal, content: e.target.value })}
                />
              </div>
            </div>
            <div className="ic-rte-modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setAccordionModal({ ...accordionModal, open: false })}>Cancel</button>
              <button type="button" className="btn btn-accent" onClick={insertAccordion}>Insert Collapsible</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: INSERT IMAGE ─── */}
      {imageModal.open && (
        <div className="ic-rte-modal-overlay" onClick={() => setImageModal({ ...imageModal, open: false })}>
          <div className="ic-rte-modal" onClick={e => e.stopPropagation()}>
            <div className="ic-rte-modal-header">
              <h3>Insert Article Image</h3>
              <button type="button" className="ic-rte-modal-close" onClick={() => setImageModal({ ...imageModal, open: false })}>✕</button>
            </div>
            <div className="ic-rte-modal-body">
              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Image URL</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    className="form-input"
                    style={{ flex: 1 }}
                    placeholder="https://... or /uploads/..."
                    value={imageModal.url}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); insertImage(); } }}
                    onChange={e => setImageModal({ ...imageModal, url: e.target.value })}
                  />
                  {triggerMediaPicker && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ padding: '0 12px', fontSize: '0.78rem', whiteSpace: 'nowrap' }}
                      onClick={() => {
                        triggerMediaPicker((url) => {
                          setImageModal(prev => ({ ...prev, url }));
                        });
                      }}
                    >
                      Media Library
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Caption (Optional)</label>
                <input
                  type="text"
                  className="form-input"
                  style={{ width: '100%' }}
                  placeholder="e.g. Session #4 group discussion at the main hall"
                  value={imageModal.caption}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); insertImage(); } }}
                  onChange={e => setImageModal({ ...imageModal, caption: e.target.value })}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Alt Text</label>
                  <input
                    type="text"
                    className="form-input"
                    style={{ width: '100%' }}
                    placeholder="Brief description"
                    value={imageModal.alt}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); insertImage(); } }}
                    onChange={e => setImageModal({ ...imageModal, alt: e.target.value })}
                  />
                </div>
                <div>
                  <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Display Width</label>
                  <select
                    className="ic-rte-select"
                    style={{ width: '100%', height: '36px' }}
                    value={imageModal.width}
                    onChange={e => setImageModal({ ...imageModal, width: e.target.value })}
                  >
                    <option value="100%">Full Width (100%)</option>
                    <option value="75%">Medium (75%)</option>
                    <option value="50%">Compact (50%)</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="ic-rte-modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setImageModal({ ...imageModal, open: false })}>Cancel</button>
              <button type="button" className="btn btn-accent" onClick={insertImage} disabled={!imageModal.url}>Insert Image</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: INSERT LINK ─── */}
      {linkModal.open && (
        <div className="ic-rte-modal-overlay" onClick={() => setLinkModal({ ...linkModal, open: false })}>
          <div className="ic-rte-modal" onClick={e => e.stopPropagation()}>
            <div className="ic-rte-modal-header">
              <h3>Insert Hyperlink</h3>
              <button type="button" className="ic-rte-modal-close" onClick={() => setLinkModal({ ...linkModal, open: false })}>✕</button>
            </div>
            <div className="ic-rte-modal-body">
              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Link URL *</label>
                <input
                  type="url"
                  className="form-input"
                  style={{ width: '100%' }}
                  placeholder="https://example.com"
                  value={linkModal.url}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); insertLink(); } }}
                  onChange={e => setLinkModal({ ...linkModal, url: e.target.value })}
                />
              </div>
              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Display Text</label>
                <input
                  type="text"
                  className="form-input"
                  style={{ width: '100%' }}
                  placeholder="Text to display"
                  value={linkModal.text}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); insertLink(); } }}
                  onChange={e => setLinkModal({ ...linkModal, text: e.target.value })}
                />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.84rem' }}>
                <input
                  type="checkbox"
                  checked={linkModal.newTab}
                  onChange={e => setLinkModal({ ...linkModal, newTab: e.target.checked })}
                />
                Open in new tab
              </label>
            </div>
            <div className="ic-rte-modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setLinkModal({ ...linkModal, open: false })}>Cancel</button>
              <button type="button" className="btn btn-accent" onClick={insertLink} disabled={!linkModal.url}>Insert Link</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: VIDEO & MEDIA EMBED ─── */}
      {videoModal.open && (
        <div className="ic-rte-modal-overlay" onClick={() => setVideoModal({ ...videoModal, open: false })}>
          <div className="ic-rte-modal" onClick={e => e.stopPropagation()}>
            <div className="ic-rte-modal-header">
              <h3>Embed Video or Media</h3>
              <button type="button" className="ic-rte-modal-close" onClick={() => setVideoModal({ ...videoModal, open: false })}>✕</button>
            </div>
            <div className="ic-rte-modal-body">
              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Video Link, Shorts, MP4 File, or Iframe *</label>
                <input
                  type="text"
                  className="form-input"
                  style={{ width: '100%' }}
                  placeholder="YouTube, Shorts, Vimeo, .mp4, or paste <iframe> code..."
                  value={videoModal.url}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.stopPropagation();
                      insertVideo();
                    }
                  }}
                  onChange={e => setVideoModal({ ...videoModal, url: e.target.value })}
                />
              </div>
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b', lineHeight: '1.4' }}>
                Supports standard YouTube videos, YouTube Shorts, Vimeo, direct MP4 video files, or raw YouTube embed code. Automatically generates a responsive 16:9 player.
              </p>
            </div>
            <div className="ic-rte-modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setVideoModal({ ...videoModal, open: false })}>Cancel</button>
              <button type="button" className="btn btn-accent" onClick={insertVideo} disabled={!videoModal.url}>Embed Video</button>
            </div>
          </div>
        </div>
      )}
      {/* ─── MODAL: QUOTE (Pull Quote / Editorial) ─── */}
      {quoteModal.open && (
        <div className="ic-rte-modal-overlay" onClick={() => setQuoteModal({ open: false, text: '', author: '' })}>
          <div className="ic-rte-modal" onClick={e => e.stopPropagation()}>
            <div className="ic-rte-modal-header">
              <h3>Insert Editorial Pull-Quote</h3>
              <button type="button" className="ic-rte-modal-close" onClick={() => setQuoteModal({ open: false, text: '', author: '' })}>✕</button>
            </div>
            <div className="ic-rte-modal-body">
              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Quote Text *</label>
                <textarea
                  className="ic-rte-quote-textarea"
                  rows="4"
                  placeholder="The highest form of understanding is not merely recalling facts, but synthesizing opposing perspectives..."
                  value={quoteModal.text}
                  onChange={e => setQuoteModal({ ...quoteModal, text: e.target.value })}
                  autoFocus
                />
              </div>
              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '600' }}>Attribution / Author</label>
                <input
                  type="text"
                  className="form-input"
                  style={{ width: '100%' }}
                  placeholder="e.g. Guest Speaker — Session #3"
                  value={quoteModal.author}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); insertQuote(); } }}
                  onChange={e => setQuoteModal({ ...quoteModal, author: e.target.value })}
                />
              </div>
            </div>
            <div className="ic-rte-modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setQuoteModal({ open: false, text: '', author: '' })}>Cancel</button>
              <button type="button" className="btn btn-accent" onClick={insertQuote} disabled={!quoteModal.text.trim()}>Insert Quote</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: SPECIAL CHARACTERS ─── */}
      {specialCharsModal && (
        <div className="ic-rte-modal-overlay" onClick={() => setSpecialCharsModal(false)}>
          <div className="ic-rte-modal" style={{ maxWidth: '480px' }} onClick={e => e.stopPropagation()}>
            <div className="ic-rte-modal-header">
              <h3>Ω Insert Special Character</h3>
              <button type="button" className="ic-rte-modal-close" onClick={() => setSpecialCharsModal(false)}>✕</button>
            </div>
            <div className="ic-rte-modal-body">
              <p style={{ margin: '0 0 12px', fontSize: '0.8rem', color: '#64748b' }}>Click any character to insert it at cursor position.</p>
              <div className="ic-rte-special-chars-grid">
                {specialChars.map((char, i) => (
                  <button
                    key={i}
                    type="button"
                    className="ic-rte-char-btn"
                    title={char}
                    onClick={() => { insertSpecialChar(char); setSpecialCharsModal(false); }}
                  >
                    {char}
                  </button>
                ))}
              </div>
            </div>
            <div className="ic-rte-modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setSpecialCharsModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: KEYBOARD SHORTCUTS REFERENCE ─── */}
      {shortcutsModal && (
        <div className="ic-rte-modal-overlay" onClick={() => setShortcutsModal(false)}>
          <div className="ic-rte-modal" style={{ maxWidth: '560px' }} onClick={e => e.stopPropagation()}>
            <div className="ic-rte-modal-header">
              <h3>⌨ Keyboard Shortcuts</h3>
              <button type="button" className="ic-rte-modal-close" onClick={() => setShortcutsModal(false)}>✕</button>
            </div>
            <div className="ic-rte-modal-body">
              <div className="ic-rte-shortcuts-grid">
                {[
                  ['Bold', 'Ctrl+B'], ['Italic', 'Ctrl+I'], ['Underline', 'Ctrl+U'],
                  ['Insert Link', 'Ctrl+K'], ['Undo', 'Ctrl+Z'], ['Redo', 'Ctrl+Y'],
                  ['Select All', 'Ctrl+A'], ['Copy', 'Ctrl+C'], ['Cut', 'Ctrl+X'],
                  ['Paste', 'Ctrl+V'], ['Indent', 'Tab'], ['Outdent', 'Shift+Tab'],
                  ['Heading 1', 'Block H1'], ['Heading 2', 'Block H2'], ['Heading 3', 'Block H3'],
                  ['Align Left', 'Ctrl+Shift+L'], ['Align Center', 'Ctrl+Shift+E'], ['Align Right', 'Ctrl+Shift+R'],
                  ['Subscript', 'X₂ Button'], ['Superscript', 'X² Button'], ['Strikethrough', 'S̶ Button'],
                  ['Clear Format', 'Clear Button'], ['Find & Replace', 'Find Button'], ['Fullscreen', 'Fullscreen Button'],
                ].map(([label, key]) => (
                  <div key={label} className="ic-rte-shortcut-row">
                    <span>{label}</span>
                    <kbd>{key}</kbd>
                  </div>
                ))}
              </div>
            </div>
            <div className="ic-rte-modal-footer">
              <button type="button" className="btn btn-accent" onClick={() => setShortcutsModal(false)}>Got it!</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: QUICK COMPONENT & BLOCK CATALOG ─── */}
      {quickBlockModal && (
        <div className="ic-rte-modal-overlay" onClick={() => setQuickBlockModal(false)}>
          <div className="ic-rte-modal" style={{ maxWidth: '720px' }} onClick={e => e.stopPropagation()}>
            <div className="ic-rte-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div className="ic-rte-block-card-icon-badge" style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(212, 175, 55, 0.15)', color: '#d4af37', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><RteIcons.Blocks /></div>
                <div>
                  <h3 style={{ margin: 0 }}>Add Smart Component / Block</h3>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>Click any component to insert it directly into your article</p>
                </div>
              </div>
              <button type="button" className="ic-rte-modal-close" onClick={() => setQuickBlockModal(false)}>✕</button>
            </div>
            <div className="ic-rte-modal-body">
              <div className="ic-rte-blocks-grid">
                <button type="button" className="ic-rte-block-card" onClick={insertStatsBlock}>
                  <div className="ic-rte-block-card-icon-badge"><RteIcons.Stats /></div>
                  <span className="ic-rte-block-card-title">Metrics Showcase</span>
                  <span className="ic-rte-block-card-desc">3 luxury KPI metric boxes with gold numbers</span>
                </button>

                <button type="button" className="ic-rte-block-card" onClick={insertProsConsBlock}>
                  <div className="ic-rte-block-card-icon-badge"><RteIcons.Comparison /></div>
                  <span className="ic-rte-block-card-title">Pros &amp; Cons Matrix</span>
                  <span className="ic-rte-block-card-desc">Two-column green &amp; red analysis comparison</span>
                </button>

                <button type="button" className="ic-rte-block-card" onClick={insertStepsBlock}>
                  <div className="ic-rte-block-card-icon-badge"><RteIcons.Steps /></div>
                  <span className="ic-rte-block-card-title">Step-by-Step Flow</span>
                  <span className="ic-rte-block-card-desc">Numbered sequential milestone guidance list</span>
                </button>

                <button type="button" className="ic-rte-block-card" onClick={insertActionBannerBlock}>
                  <div className="ic-rte-block-card-icon-badge"><RteIcons.Banner /></div>
                  <span className="ic-rte-block-card-title">Action / CTA Banner</span>
                  <span className="ic-rte-block-card-desc">Call-to-action bar with direct session link button</span>
                </button>

                <button type="button" className="ic-rte-block-card" onClick={insertAuthorBioBlock}>
                  <div className="ic-rte-block-card-icon-badge"><RteIcons.Author /></div>
                  <span className="ic-rte-block-card-title">Author Insight Card</span>
                  <span className="ic-rte-block-card-desc">Speaker or writer credibility card</span>
                </button>

                {triggerMediaPicker && (
                  <button type="button" className="ic-rte-block-card" onClick={() => { setQuickBlockModal(false); handleDirectMediaLibraryClick(); }}>
                    <div className="ic-rte-block-card-icon-badge"><RteIcons.Folder /></div>
                    <span className="ic-rte-block-card-title">Media Library Image</span>
                    <span className="ic-rte-block-card-desc">1-click insert from uploaded site images</span>
                  </button>
                )}

                <button type="button" className="ic-rte-block-card" onClick={() => { setQuickBlockModal(false); setVideoModal({ open: true, url: '' }); }}>
                  <div className="ic-rte-block-card-icon-badge"><RteIcons.Video /></div>
                  <span className="ic-rte-block-card-title">Video Embed</span>
                  <span className="ic-rte-block-card-desc">Responsive YouTube, Shorts, Vimeo, or MP4 player</span>
                </button>

                <button type="button" className="ic-rte-block-card" onClick={() => { setQuickBlockModal(false); setCalloutModal({ open: true, type: 'tip', title: 'Key Insight', text: '' }); }}>
                  <div className="ic-rte-block-card-icon-badge"><RteIcons.Callout /></div>
                  <span className="ic-rte-block-card-title">Callout Box</span>
                  <span className="ic-rte-block-card-desc">Tip, warning, takeaway, or action alert card</span>
                </button>

                <button type="button" className="ic-rte-block-card" onClick={() => { setQuickBlockModal(false); setAccordionModal({ open: true, title: 'Frequently Asked Question / Key Detail', content: '' }); }}>
                  <div className="ic-rte-block-card-icon-badge"><RteIcons.Accordion /></div>
                  <span className="ic-rte-block-card-title">Collapsible FAQ</span>
                  <span className="ic-rte-block-card-desc">Expandable accordion drawer for deep details</span>
                </button>

                <button type="button" className="ic-rte-block-card" onClick={() => { setQuickBlockModal(false); setQuoteModal({ open: true, text: '', author: '' }); }}>
                  <div className="ic-rte-block-card-icon-badge"><RteIcons.Quote /></div>
                  <span className="ic-rte-block-card-title">Editorial Pull Quote</span>
                  <span className="ic-rte-block-card-desc">Highlighted speaker quote with gold attribution</span>
                </button>

                <button type="button" className="ic-rte-block-card" onClick={() => { setQuickBlockModal(false); insertTable(3, 3); }}>
                  <div className="ic-rte-block-card-icon-badge"><RteIcons.Table /></div>
                  <span className="ic-rte-block-card-title">Data Table (3×3)</span>
                  <span className="ic-rte-block-card-desc">Structured tabular matrix with clean dark header</span>
                </button>

                <button type="button" className="ic-rte-block-card" onClick={() => { setQuickBlockModal(false); setCodeModal({ open: true, language: 'javascript', code: '' }); }}>
                  <div className="ic-rte-block-card-icon-badge"><RteIcons.Code /></div>
                  <span className="ic-rte-block-card-title">Developer Code</span>
                  <span className="ic-rte-block-card-desc">Dark syntax block with 1-click copy button</span>
                </button>
              </div>
            </div>
            <div className="ic-rte-modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setQuickBlockModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: SAVE AS TEMPLATE ─── */}
      {saveTemplateModal.open && (
        <div className="ic-rte-modal-overlay" onClick={() => setSaveTemplateModal({ ...saveTemplateModal, open: false })}>
          <div className="ic-rte-modal" style={{ maxWidth: '480px' }} onClick={e => e.stopPropagation()}>
            <div className="ic-rte-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div className="ic-rte-block-card-icon-badge" style={{ width: '32px', height: '32px', borderRadius: '6px', background: 'rgba(212,175,55,0.15)', color: '#d4af37', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <RteIcons.Save />
                </div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Save Current Article as Template</h3>
              </div>
              <button type="button" className="ic-rte-modal-close" onClick={() => setSaveTemplateModal({ ...saveTemplateModal, open: false })}>✕</button>
            </div>
            <form onSubmit={submitSaveTemplate}>
              <div className="ic-rte-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '4px' }}>Template Title *</label>
                  <input
                    type="text"
                    className="ic-rte-input"
                    placeholder="e.g. Executive Synthesis Framework"
                    value={saveTemplateModal.title}
                    onChange={e => setSaveTemplateModal({ ...saveTemplateModal, title: e.target.value })}
                    autoFocus
                    required
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '4px' }}>Category / Tag</label>
                  <input
                    type="text"
                    className="ic-rte-input"
                    placeholder="e.g. Synthesis, Research, Strategy"
                    value={saveTemplateModal.category}
                    onChange={e => setSaveTemplateModal({ ...saveTemplateModal, category: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '4px' }}>Short Description</label>
                  <textarea
                    className="ic-rte-input"
                    rows="2"
                    placeholder="Brief note on what this layout contains"
                    value={saveTemplateModal.description}
                    onChange={e => setSaveTemplateModal({ ...saveTemplateModal, description: e.target.value })}
                  />
                </div>
              </div>
              <div className="ic-rte-modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setSaveTemplateModal({ ...saveTemplateModal, open: false })}>Cancel</button>
                <button type="submit" className="btn btn-accent" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <RteIcons.Save /> Save Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── Toast Feedback Notification ─── */}
      {toastMessage && (
        <div className="ic-rte-toast">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
