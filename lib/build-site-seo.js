import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { getServiceClient } from './_auth-middleware.js';
import { pageMetadata, pagePaths, siteOrigin } from './site-seo.js';

const escapeHtml = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])
);

function applyMetadata(shell, metadata, robots) {
  const { title, description, canonical, image, favicon, type } = metadata;
  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    `<link rel="icon" href="${escapeHtml(favicon)}">`,
    `<link rel="canonical" href="${escapeHtml(canonical)}">`,
    `<meta name="description" content="${escapeHtml(description)}">`,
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
      const supabase = getServiceClient();
      if (supabase) {
        const [settings, articles] = await Promise.all([
          supabase.from('seo_settings').select('page_key,title,description,og_image,favicon,canonical_url'),
          supabase.from('blog').select('id,title,excerpt,cover_image')
        ]);
        if (settings.error || articles.error) {
          this.warn('Could not load all live SEO settings. Using public seed data where needed.');
        }
        if (!settings.error) {
          seo = { ...seo, ...Object.fromEntries(settings.data.map(row => [row.page_key, {
            title: row.title, description: row.description, ogImage: row.og_image,
            favicon: row.favicon, canonicalUrl: row.canonical_url
          }])) };
        }
        if (!articles.error) posts = articles.data;
      }

      await mkdir(resolve(output, 'seo'), { recursive: true });
      const canonicalUrls = new Set();
      for (const [page, path] of Object.entries(pagePaths)) {
        const metadata = pageMetadata(page, seo);
        const html = applyMetadata(shell, metadata);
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
