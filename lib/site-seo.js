export const siteOrigin = 'https://intellectcircle.dpdns.org';
export const pagePaths = {
  home: '/', about: '/about', sessions: '/sessions', 'reading-circle': '/reading-circle', team: '/hierarchy',
  apply: '/apply', contact: '/contact', blog: '/blog', assistant: '/assistant', verify: '/verify'
};

const defaultSeo = {
  home: ['Intellect Circle — Youth Learning Community', 'Join a peer-led learning community in Pakistan. Browse knowledge sessions, share expertise, and apply to become a member.'],
  about: ['About Intellect Circle', 'Learn about Intellect Circle’s mission, learning format, and community in Pakistan.'],
  sessions: ['Learning Sessions & Archives | Intellect Circle', 'Find upcoming Intellect Circle knowledge sessions and explore past talks, speakers, and takeaways.'],
  'reading-circle': ['Reading Circle | Intellect Circle', 'Explore Intellect Circle’s first Reading Circle session on Tuesdays with Morrie by Mitch Albom and find discussion questions.'],
  team: ['Team & Hierarchy | Intellect Circle', 'Meet the leadership and team behind Intellect Circle.'],
  apply: ['Apply for Membership | Intellect Circle', 'Apply to join Intellect Circle’s peer-led learning community in Pakistan.'],
  contact: ['Contact | Intellect Circle', 'Contact Intellect Circle about membership, sessions, or collaborations.'],
  blog: ['Articles & Session Recaps | Intellect Circle', 'Read articles and recaps from the Intellect Circle learning community.'],
  assistant: ['AI Learning Assistant | Intellect Circle', 'Explore the Intellect Circle AI learning assistant.'],
  verify: ['Verify a Certificate | Intellect Circle', 'Check the status of an Intellect Circle certificate using its certificate ID.']
};

function webUrl(value, origin, sameOrigin = false) {
  if (!value || typeof value !== 'string') return '';
  try {
    const url = new URL(value, origin);
    if (url.protocol !== 'https:' || (sameOrigin && url.origin !== origin)) return '';
    return url.href;
  } catch {
    return '';
  }
}

function plainText(value = '') {
  return String(value).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function pageMetadata(page, settings, post) {
  const path = page === 'admin' ? '/admin' : pagePaths[page] || '/';
  const configured = settings?.[page] || {};
  const [defaultTitle, defaultDescription] = defaultSeo[page] || defaultSeo.home;
  const postPath = post ? `/blog/${encodeURIComponent(post.id)}` : path;
  const canonical = (!post && webUrl(configured.canonicalUrl, siteOrigin, true)) || new URL(postPath, siteOrigin).href;
  return {
    title: post ? `${plainText(post.title)} | Intellect Circle` : (configured.title || defaultTitle),
    description: post ? (plainText(post.excerpt).slice(0, 180) || defaultDescription) : (configured.description || defaultDescription),
    canonical,
    image: webUrl(post?.cover_image || configured.ogImage, siteOrigin) || `${siteOrigin}/favicon.png`,
    favicon: (configured.favicon !== '/favicon.ico' && webUrl(configured.favicon, siteOrigin)) || `${siteOrigin}/favicon.png?v=2`,
    type: post ? 'article' : 'website'
  };
}
