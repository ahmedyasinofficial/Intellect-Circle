import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { getServiceClient } from './_auth-middleware.js';
import { readingCircleContent } from './reading-circle.js';
import { pageMetadata, pagePaths, siteOrigin } from './site-seo.js';

const escapeHtml = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])
);

function applyMetadata(shell, metadata, robots) {
  const { title, description, canonical, image, imageAlt, favicon, type, structuredData } = metadata;
  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    `<link rel="icon" href="${escapeHtml(favicon)}">`,
    `<link rel="canonical" href="${escapeHtml(canonical)}">`,
    `<meta name="description" content="${escapeHtml(description)}">`,
    ...(imageAlt ? [`<meta property="og:image:alt" content="${escapeHtml(imageAlt)}">`, `<meta name="twitter:image:alt" content="${escapeHtml(imageAlt)}">`] : []),
    ...(structuredData ? [`<script type="application/ld+json" id="page-structured-data">${JSON.stringify(structuredData).replace(/</g, '\\u003c')}</script>`] : []),
    ...(robots ? [`<meta name="robots" content="${robots}">`] : []),
    ...Object.entries({ 'og:type': type, 'og:site_name': 'Intellect Circle', 'og:title': title,
      'og:description': description, 'og:url': canonical, 'og:image': image })
      .map(([key, value]) => `<meta property="${key}" content="${escapeHtml(value)}">`),
    ...Object.entries({ 'twitter:card': 'summary_large_image', 'twitter:title': title,
      'twitter:description': description, 'twitter:image': image })
      .map(([key, value]) => `<meta name="${key}" content="${escapeHtml(value)}">`)
  ];
  return shell.replace('<!-- route metadata -->', tags.join('\n    '));
}

function renderReadingCircleSummary(html, reading) {
  const section = (tag, value) => value ? `<${tag}>${escapeHtml(value)}</${tag}>` : '';
  const questions = reading.questions.map(question => section('li', question)).join('');
  const archive = reading.archive.map(book => `
    ${section('h3', book.bookTitle)}
    ${section('p', book.bookAuthor && `by ${book.bookAuthor}`)}
    ${section('p', book.bookDescription)}
    ${section('p', book.sessionWriteUp)}`).join('');
  return html.replace('<div id="root"></div>', `<div id="root"><main class="container section">
    ${section('h1', reading.pageTitle)}
    ${section('p', reading.introduction)}
    ${section('h2', reading.bookTitle)}
    ${section('p', reading.bookAuthor && `by ${reading.bookAuthor}`)}
    ${section('p', reading.bookDescription)}
    ${section('h3', reading.sessionTitle)}
    ${section('p', reading.sessionWriteUp)}
    ${questions ? section('h2', reading.discussionTitle || 'Discussion questions') + `<ol>${questions}</ol>` : ''}
    ${archive ? section('h2', reading.archiveTitle || 'Previous books') + section('p', reading.archiveIntroduction) + archive : ''}
  </main></div>`);
}

export function buildSiteSeo() {
  let root;
  let output;
  return {
    name: 'build-site-seo',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      output = resolve(root, config.build.outDir);
    },
    async closeBundle() {
      const shell = await readFile(resolve(output, 'index.html'), 'utf8');
      const seed = JSON.parse(await readFile(resolve(root, 'src/data.json'), 'utf8'));
      let seo = seed.seo;
      let posts = seed.blog;
      let reading = readingCircleContent(seed.readingCircle);
      const supabase = getServiceClient();
      if (supabase) {
        const [settings, articles, circle] = await Promise.all([
          supabase.from('seo_settings').select('page_key,title,description,og_image,favicon,canonical_url'),
          supabase.from('blog').select('id,title,excerpt,cover_image'),
          supabase.from('site_settings').select('reading_circle_content').eq('id', 1).maybeSingle()
        ]);
        if (settings.error || articles.error || circle.error) {
          this.warn('Could not load all live SEO settings. Using public seed data where needed.');
        }
        if (!settings.error) {
          seo = { ...seo, ...Object.fromEntries(settings.data.map(row => [row.page_key, {
            title: row.title, description: row.description, ogImage: row.og_image,
            favicon: row.favicon, canonicalUrl: row.canonical_url
          }])) };
        }
        if (!articles.error) posts = articles.data;
        if (!circle.error && circle.data) reading = readingCircleContent(circle.data.reading_circle_content);
      }

      await mkdir(resolve(output, 'seo'), { recursive: true });
      const canonicalUrls = new Set();
      for (const [page, path] of Object.entries(pagePaths)) {
        const metadata = pageMetadata(page, seo, null, reading);
        const html = applyMetadata(page === 'reading-circle' ? renderReadingCircleSummary(shell, reading) : shell, metadata);
        if (new URL(metadata.canonical).pathname === path) canonicalUrls.add(metadata.canonical);
        const target = page === 'home' ? 'index.html' : `seo/${path.slice(1)}.html`;
        await writeFile(resolve(output, target), html);
      }
      for (const post of posts || []) {
        if (!/^[\w-]+$/.test(post.id || '')) continue;
        const metadata = pageMetadata('blog', seo, post);
        canonicalUrls.add(metadata.canonical);
        const articlePath = resolve(output, 'blog', post.id);
        await mkdir(articlePath, { recursive: true });
        await writeFile(resolve(articlePath, 'index.html'), applyMetadata(shell, metadata));
      }
      await writeFile(resolve(output, 'seo/admin.html'), applyMetadata(shell, {
        ...pageMetadata('home', seo), title: 'Admin | Intellect Circle', canonical: `${siteOrigin}/admin`
      }, 'noindex'));
      const urls = [...canonicalUrls].map(url => `  <url><loc>${escapeHtml(url)}</loc></url>`);
      await writeFile(resolve(output, 'sitemap.xml'), [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls, '</urlset>', ''
      ].join('\n'));
    }
  };
}
