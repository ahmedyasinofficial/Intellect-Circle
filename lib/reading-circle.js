export const defaultReadingCircle = {
  pageTitle: 'Reading Circle',
  introduction: 'Read a book together. Bring a passage, a question, or a different way of seeing it.',
  joinLabel: 'Join the Reading Circle',
  joinUrl: 'https://chat.whatsapp.com/LbP2otibQOZ0EmjBFpp6Mc?mode=gi_t',
  membershipLabel: 'Apply for Intellect Circle membership',
  bookTitle: 'Tuesdays with Morrie',
  bookAuthor: 'Mitch Albom',
  coverUrl: 'https://images4.penguinrandomhouse.com/cover/9780767905923',
  coverAlt: 'Book cover of Tuesdays with Morrie by Mitch Albom',
  publisherUrl: 'https://www.penguinrandomhouse.com/books/1588/tuesdays-with-morrie-by-mitch-albom/',
  sessionTitle: 'First Reading Circle Session',
  sessionWriteUp: 'We opened the Reading Circle with Mitch Albom’s memoir about reconnecting with his former professor, Morrie Schwartz. Their Tuesday visits turn into conversations about relationships, mortality, and what matters most in a life.',
  discussionTitle: 'Discussion questions',
  questions: [
    'What makes the Tuesday visits meaningful to both Mitch and Morrie?',
    'How does Morrie’s view of a good life differ from what Mitch values at the start of the book?',
    'Which idea from their conversations would you bring into your own life?'
  ],
  galleryTitle: 'Photos from the Reading Circle',
  gallery: [],
  searchTitle: '',
  searchDescription: '',
  shareImageUrl: ''
};

export const readingCircleLimits = {
  pageTitle: 100, introduction: 1000, joinLabel: 70, joinUrl: 2048, membershipLabel: 90,
  bookTitle: 150, bookAuthor: 120, coverUrl: 2048, coverAlt: 160, publisherUrl: 2048,
  sessionTitle: 100, sessionWriteUp: 12000, discussionTitle: 100,
  galleryTitle: 100, searchTitle: 70, searchDescription: 165, shareImageUrl: 2048
};

export const maxReadingCircleImages = 12;

export function readingCircleContent(saved) {
  const values = { ...defaultReadingCircle };
  for (const key of Object.keys(readingCircleLimits)) {
    if (typeof saved?.[key] === 'string') values[key] = saved[key];
  }
  if (Array.isArray(saved?.questions)) values.questions = saved.questions.filter(value => typeof value === 'string');
  if (Array.isArray(saved?.gallery)) {
    values.gallery = saved.gallery.filter(image => typeof image?.url === 'string' && typeof image?.alt === 'string');
  }
  return values;
}

function publicUrl(value, localOrigin, allowRelative = false) {
  if (allowRelative && value.startsWith('/') && !/^[\/][\/\\]|[\\\s]/.test(value)) return true;
  try {
    const url = new URL(value);
    return !url.username && !url.password && (url.protocol === 'https:' ||
      (localOrigin && url.origin === localOrigin && url.hostname === '127.0.0.1'));
  } catch {
    return false;
  }
}

export function validateReadingCircle(input, localOrigin) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Enter the Reading Circle content.');
  const data = readingCircleContent(input);
  for (const [key, limit] of Object.entries(readingCircleLimits)) {
    if (Object.hasOwn(input, key) && typeof input[key] !== 'string') throw new Error('Page fields must contain text.');
    data[key] = data[key].trim();
    if (data[key].length > limit) throw new Error(`A page field exceeds its ${limit}-character limit.`);
  }
  if (!data.pageTitle || !data.bookTitle) throw new Error('Enter a page title and book title.');
  if (data.joinUrl) {
    let invite;
    try { invite = new URL(data.joinUrl); } catch {}
    if (!invite || invite.origin !== 'https://chat.whatsapp.com' || invite.username || invite.password ||
        !/^\/[a-z0-9_-]+\/?$/i.test(invite.pathname) || !data.joinLabel) {
      throw new Error('Enter a WhatsApp group invite URL and a join button label.');
    }
  }
  if (data.publisherUrl && !publicUrl(data.publisherUrl)) throw new Error('Enter a valid HTTPS publisher link.');
  if ([data.coverUrl, data.shareImageUrl].some(value => value && !publicUrl(value, localOrigin, true))) {
    throw new Error('Enter a valid image URL or pick an image from Media Library.');
  }
  if (Object.hasOwn(input, 'questions') && (!Array.isArray(input.questions) || input.questions.length > 20 ||
    input.questions.some(question => typeof question !== 'string' || question.length > 400))) {
    throw new Error('Add up to 20 discussion questions of 400 characters each.');
  }
  data.questions = data.questions.map(question => question.trim()).filter(Boolean);
  if (Object.hasOwn(input, 'gallery') && (!Array.isArray(input.gallery) || input.gallery.length > maxReadingCircleImages ||
    input.gallery.some(image => typeof image?.url !== 'string' || image.url.length > 2048 ||
      !publicUrl(image.url.trim(), localOrigin, true) || typeof image.alt !== 'string' ||
      !image.alt.trim() || image.alt.length > 160))) {
    throw new Error('Choose a valid image and enter a short description for each gallery photo.');
  }
  data.gallery = data.gallery.map(({ url, alt }) => ({ url: url.trim(), alt: alt.trim() }));
  return data;
}
