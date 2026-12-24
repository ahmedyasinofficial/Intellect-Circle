import { randomUUID } from 'node:crypto';
import { contributionLimits, readingCircleContent } from './reading-circle.js';

// Use the private contact store. A reserved envelope binds each decision to
// the database row and version. Plain contact messages can never grant approval.
export const prefix = 'IC-Reading-v1:';
const legacy = 'Reading Circle · ';
const labels = { reflections: 'Share a reflection', quotes: 'Submit a quote', rsvp: 'RSVP' };
const columns = 'id,name,email,message,created_at';
const booksOf = page => [{ id: page.bookId, bookTitle: page.bookTitle }, ...page.archive];

function field(value, limit) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > limit) {
    throw new Error(`Enter a value of 1–${limit} characters.`);
  }
  return value.trim();
}

export function encodeEntry(id, entry) {
  return prefix + entry.status + ':' + id + ':' + randomUUID() + ':' + JSON.stringify({
    kind: entry.kind, bookTitle: entry.bookTitle, bookId: entry.bookId,
    name: entry.name, text: entry.text
  });
}

export function newEntry(input, page, name) {
  const { kind, bookId } = input;
  if (typeof kind !== 'string' || !Object.hasOwn(labels, kind) || bookId !== page.bookId) throw new Error('Refresh to see the current book.');
  const bookTitle = page.bookTitle;
  if (kind === 'rsvp') {
    if (input.meetingAt !== page.meetingAt || !(Date.parse(page.meetingAt + ':00+05:00') > Date.now())) {
      throw new Error('This meeting is no longer available.');
    }
    return { kind, bookId, bookTitle, status: 'registered', name,
      text: [page.meetingTitle, page.meetingAt + ' PKT'].filter(Boolean).join('\n') };
  }
  return { kind, bookId, bookTitle, status: 'pending',
    name: field(kind === 'quotes' ? input.source : name, 100), text: field(input.text, contributionLimits[kind]) };
}

export function parseEntry(row, page) {
  const message = row.message || '';
  let item;
  let version = 'legacy';
  if (message.startsWith(prefix)) {
    const match = /^(pending|approved|rejected|registered):([\da-f-]+):([\da-f-]{36}):(.+)$/s.exec(message.slice(prefix.length));
    if (!match || match[2] !== row.id) return null;
    try { item = JSON.parse(match[4]); } catch { return null; }
    if (!item || typeof item.kind !== 'string' || !Object.hasOwn(labels, item.kind) || typeof item.name !== 'string' || typeof item.text !== 'string') return null;
    item.status = match[1];
    version = match[3];
  } else {
    const [title, bookTitle, ...lines] = message.split(/\r?\n/);
    const kind = Object.keys(labels).find(key => title === legacy + labels[key]);
    if (!kind || !bookTitle || !lines.length) return null;
    const name = kind === 'quotes' ? lines.shift() : row.name;
    const text = lines.join('\n').trim();
    if (!text || !name) return null;
    const matches = booksOf(page).filter(book => book.bookTitle === bookTitle);
    item = { kind, bookTitle, bookId: matches.length === 1 ? matches[0].id : '',
      name, text, status: kind === 'rsvp' ? 'registered' : 'pending' };
  }
  return { ...item, id: row.id, version, submittedAt: row.created_at, sender: row.name, email: row.email };
}

export function changeEntry(entry, input, page) {
  const { operation } = input;
  if (operation === 'delete') return null;
  if (entry.kind === 'rsvp' || !['approve', 'reject', 'edit'].includes(operation)) throw new Error('Invalid action.');
  if (operation === 'reject') return { ...entry, status: 'rejected' };
  const bookId = operation === 'edit' ? input.bookId : entry.bookId;
  const book = booksOf(page).find(candidate => candidate.id === bookId);
  if (!book) throw new Error('Edit this submission and choose its book first.');
  const author = operation === 'edit' ? input : entry;
  return { ...entry, bookId, bookTitle: book.bookTitle, name: field(author.name, 100),
    text: field(author.text, contributionLimits[entry.kind]),
    status: operation === 'approve' ? 'approved' : entry.status };
}

export async function listEntries(db, page, publicOnly = false) {
  const items = [];
  for (let offset = 0; ; offset += 500) {
    const query = db.from('submissions').select(publicOnly ? 'id,message' : columns).eq('type', 'contact');
    if (publicOnly) query.like('message', prefix + 'approved:%');
    else query.or('message.like.' + prefix + '*,message.like.Reading*');
    const { data, error } = await query.order('created_at', { ascending: false }).order('id').range(offset, offset + 499);
    if (error) throw error;
    for (const row of data) {
      const entry = parseEntry(row, page);
      if (entry) items.push(entry);
    }
    if (data.length < 500) return items;
  }
}

export async function handleInbox(db, input, res) {
  res.setHeader('Cache-Control', 'no-store');
  const { data, error } = await db.from('site_settings').select('reading_circle_content').eq('id', 1).single();
  if (error) throw error;
  const page = readingCircleContent(data.reading_circle_content);
  if (input?.operation === 'list') return res.status(200).json({ page, entries: await listEntries(db, page) });
  if (typeof input?.id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(input.id)) return res.status(400).json({ error: 'Invalid submission ID.' });
  const result = await db.from('submissions').select(columns).eq('id', input.id).eq('type', 'contact').maybeSingle();
  if (result.error) throw result.error;
  const entry = result.data && parseEntry(result.data, page);
  const stale = () => res.status(409).json({ error: 'This submission changed. Refresh the inbox and try again.' });
  if (!entry || entry.version !== input.version) return stale();
  let next;
  try { next = changeEntry(entry, input, page); }
  catch (e) { return res.status(400).json({ error: e.message }); }
  const table = db.from('submissions');
  const mutation = next ? table.update({ message: encodeEntry(entry.id, next) }) : table.delete();
  const guard = entry.version === 'legacy' ? legacy : prefix + entry.status + ':' + entry.id + ':' + entry.version + ':';
  const saved = await mutation.eq('type', 'contact').eq('id', entry.id).like('message', guard + '%').select(columns).maybeSingle();
  if (saved.error) throw saved.error;
  if (!saved.data) return stale();
  return res.status(200).json({ entry: next ? parseEntry(saved.data, page) : null });
}
