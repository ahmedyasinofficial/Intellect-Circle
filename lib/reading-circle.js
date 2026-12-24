const blankBook = {
  bookTitle: '', bookAuthor: '', bookDescription: '', coverUrl: '', coverAlt: '', publisherUrl: '',
  sessionTitle: '', sessionDate: '', sessionWriteUp: '', discussionTitle: 'Discussion questions',
  reflections: [], quotes: [], questions: [], galleryTitle: 'Photos from the Reading Circle', gallery: []
};
const bookTextFields = Object.keys(blankBook).filter(key => typeof blankBook[key] === 'string');

export const defaultReadingCircle = {
  ...blankBook,
  // Older pages had no ID on the current book. Keep its identity through rollover.
  bookId: '00000000-0000-4000-8000-000000000001',
  meetingAt: '', meetingMinutes: '60', meetingPlace: '', meetingTitle: '',
  pageTitle: 'Reading Circle',
  introduction: 'Read a book together. Bring a passage, a question, or a different way of seeing it.',
  joinLabel: 'Join the Reading Circle',
  bookLinkLabel: 'Explore the book',
  joinUrl: 'https://chat.whatsapp.com/LbP2otibQOZ0EmjBFpp6Mc?mode=gi_t',
  membershipLabel: 'Apply for Intellect Circle membership',
  bookTitle: 'Tuesdays with Morrie',
  bookAuthor: 'Mitch Albom',
  coverUrl: 'https://images4.penguinrandomhouse.com/cover/9780767905923',
  coverAlt: 'Book cover of Tuesdays with Morrie by Mitch Albom',
  publisherUrl: 'https://www.penguinrandomhouse.com/books/1588/tuesdays-with-morrie-by-mitch-albom/',
  sessionTitle: 'First Reading Circle Session',
  sessionWriteUp: 'We opened the Reading Circle with Mitch Albom’s memoir about reconnecting with his former professor, Morrie Schwartz. Their Tuesday visits turn into conversations about relationships, mortality, and what matters most in a life.',
  questions: [
    'What makes the Tuesday visits meaningful to both Mitch and Morrie?',
    'How does Morrie’s view of a good life differ from what Mitch values at the start of the book?',
    'Which idea from their conversations would you bring into your own life?'
  ],
  archiveTitle: 'Previous books',
  archiveIntroduction: '',
  archive: [],
  searchTitle: '',
  searchDescription: '',
  shareImageUrl: ''
};

export const readingCircleLimits = {
  bookId: 36, meetingAt: 16, meetingMinutes: 3, meetingPlace: 200, meetingTitle: 120,
  pageTitle: 100, introduction: 1000, joinLabel: 70, bookLinkLabel: 70, joinUrl: 2048, membershipLabel: 90,
  bookTitle: 150, bookAuthor: 120, bookDescription: 1000, coverUrl: 2048, coverAlt: 160, publisherUrl: 2048,
  sessionTitle: 100, sessionDate: 10, sessionWriteUp: 12000, discussionTitle: 100,
  galleryTitle: 100, archiveTitle: 100, archiveIntroduction: 1000,
  searchTitle: 70, searchDescription: 165, shareImageUrl: 2048
};

export const maxReadingCircleImages = 12;

export const contributionLimits = { reflections: 1200, quotes: 350 };

function readEntries(entries) {
  return Array.isArray(entries) ? entries.filter(item =>
    typeof item?.name === 'string' && typeof item.text === 'string'
  ).map(({ name, text }) => ({ name: name.trim(), text: text.trim() })) : [];
}

function readBook(saved, defaults = blankBook) {
  return {
    ...Object.fromEntries(bookTextFields.map(key =>
      [key, typeof saved?.[key] === 'string' ? saved[key] : defaults[key]])),
    reflections: readEntries(saved?.reflections),
    quotes: readEntries(saved?.quotes),
    questions: Array.isArray(saved?.questions)
      ? saved.questions.filter(value => typeof value === 'string') : [...defaults.questions],
    gallery: Array.isArray(saved?.gallery)
      ? saved.gallery.filter(image => typeof image?.url === 'string' && typeof image?.alt === 'string')
        .map(({ url, alt }) => ({ url, alt }))
      : [...defaults.gallery]
  };
}

export function readingCircleContent(saved) {
  const values = { ...defaultReadingCircle, ...readBook(saved, defaultReadingCircle) };
  for (const key of Object.keys(readingCircleLimits)) {
    if (typeof saved?.[key] === 'string') values[key] = saved[key];
  }
  if (Array.isArray(saved?.archive)) {
    values.archive = saved.archive
      .filter(book => typeof book?.id === 'string' && typeof book.bookTitle === 'string')
      .map(book => ({ id: book.id, ...readBook(book) }));
  }
  return values;
}

export function emptyArchivedBook() {
  return { id: globalThis.crypto.randomUUID(), ...readBook() };
}

export function startNextReadingCircleBook(page) {
  const archived = { id: page.bookId, ...readBook(page) };
  return { ...page, ...readBook(), bookId: globalThis.crypto.randomUUID(), meetingAt: '', meetingMinutes: '60', meetingPlace: '', meetingTitle: '', archive: [archived, ...page.archive] };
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

function validateText(input, data, keys) {
  for (const key of keys) {
    const limit = readingCircleLimits[key];
    if (Object.hasOwn(input, key) && typeof input[key] !== 'string') throw new Error('Page fields must contain text.');
    data[key] = data[key].trim();
    if (data[key].length > limit) throw new Error(`A page field exceeds its ${limit}-character limit.`);
  }
}

function validateBook(input, data, localOrigin) {
  for (const [key, limit] of Object.entries(contributionLimits)) {
    if (!Object.hasOwn(input, key)) continue;
    if (!Array.isArray(input[key]) || input[key].length !== data[key].length || data[key].length > 40 ||
      data[key].some(entry => !entry.name || !entry.text || entry.name.length > 100 || entry.text.length > limit)) {
      throw new Error(`Add up to 40 ${key} with a name and up to ${limit} characters each.`);
    }
  }
  if (!data.bookTitle) throw new Error('Enter a title for each book.');
  if (data.sessionDate && (!/^\d{4}-\d{2}-\d{2}$/.test(data.sessionDate) ||
    !Number.isFinite(Date.parse(data.sessionDate)) ||
    new Date(data.sessionDate).toISOString().slice(0, 10) !== data.sessionDate)) {
    throw new Error('Enter a valid session date.');
  }
  if (data.publisherUrl && !publicUrl(data.publisherUrl)) throw new Error('Enter a valid HTTPS publisher link.');
  if (data.coverUrl && !publicUrl(data.coverUrl, localOrigin, true)) {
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

export function validateReadingCircle(input, localOrigin) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Enter the Reading Circle content.');
  const data = readingCircleContent(input);
  validateText(input, data, Object.keys(readingCircleLimits));
  const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  if (!uuid.test(data.bookId)) throw new Error('Invalid current book ID.');
  if (!data.pageTitle) throw new Error('Enter a page title.');
  if (!/^[1-9]\d{0,2}$/.test(data.meetingMinutes) || Number(data.meetingMinutes) > 720) {
    throw new Error('Enter a session length between 1 and 720 minutes.');
  }
  if (data.meetingAt) {
    const date = new Date(data.meetingAt + ':00Z');
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 16) !== data.meetingAt) {
      throw new Error('Enter a valid meeting date and time.');
    }
  }
  if (data.joinUrl) {
    let invite;
    try { invite = new URL(data.joinUrl); } catch {}
    if (!invite || invite.origin !== 'https://chat.whatsapp.com' || invite.username || invite.password ||
        !/^\/[a-z0-9_-]+\/?$/i.test(invite.pathname) || !data.joinLabel) {
      throw new Error('Enter a WhatsApp group invite URL and a join button label.');
    }
  }
  if (data.shareImageUrl && !publicUrl(data.shareImageUrl, localOrigin, true)) {
    throw new Error('Enter a valid image URL or pick an image from Media Library.');
  }
  validateBook(input, data, localOrigin);

  if (Object.hasOwn(input, 'archive')) {
    if (!Array.isArray(input.archive)) throw new Error('Enter a valid book archive.');
    const ids = new Set([data.bookId]);
    data.archive = input.archive.map(book => {
      if (typeof book?.id !== 'string' || !uuid.test(book.id) || ids.has(book.id)) {
        throw new Error('Each archived book must have a unique ID.');
      }
      ids.add(book.id);
      const archived = readBook(book);
      validateText(book, archived, bookTextFields);
      return { id: book.id, ...validateBook(book, archived, localOrigin) };
    });
  }
  return data;
}

// Keep editor-authored entries separate so saving the page can never republish
// an item that another editor has rejected or deleted.
export function publishedReadingCircle(content, entries) {
  const page = readingCircleContent(content);
  const books = new Map([[page.bookId, page], ...page.archive.map(book => [book.id, book])]);
  for (const { kind, status, bookId, name, text } of entries) {
    if (status !== 'approved' || !Object.hasOwn(contributionLimits, kind)) continue;
    const list = books.get(bookId)?.[kind];
    if (list && !list.some(item => item.name === name && item.text === text)) list.push({ name, text });
  }
  return page;
}
