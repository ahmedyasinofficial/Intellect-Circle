import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { changeEntry, encodeEntry, newEntry, parseEntry, handleInbox, listEntries } from '../lib/reading-inbox.js';
import { publishedReadingCircle, readingCircleContent, startNextReadingCircleBook } from '../lib/reading-circle.js';
import { createClient } from '@supabase/supabase-js';
import settings from '../api/settings.js';

const page = readingCircleContent({ bookTitle: 'Book one', meetingAt: '2099-01-01T10:00' });
const reader = { id: randomUUID(), name: 'Reader', email: 'private@example.org' };
const quote = newEntry({ kind: 'quotes', bookId: page.bookId, text: 'Test passage', source: 'Test author', status: 'approved' }, page, reader.name);
const review = parseEntry({ ...reader, message: 'Reading Circle · Share a reflection\nBook one\nFirst line\nSecond line' }, page);

test('legacy submissions are matched only by exact header and unambiguous title', () => {
  assert.equal(review.text, 'First line\nSecond line');
  assert.equal(review.bookId, page.bookId);
  assert.equal(review.status, 'pending');
  assert.equal(parseEntry({ ...reader, message: 'Reading group question' }, page), null);
  const old = parseEntry({ ...reader, message: 'Reading Circle · Submit a quote\nOther\nAuthor\nWords' }, page);
  assert.equal(old.name, 'Author');
  assert.throws(() => changeEntry(old, { operation: 'approve' }, page));
  assert.equal(changeEntry(old, { ...old, operation: 'edit', bookId: page.bookId }, page).bookId, page.bookId);
});

test('approval publishes once, edits replace the entry, rejection removes it and private fields stay private', () => {
  assert.equal(quote.status, 'pending');
  assert.equal(publishedReadingCircle(page, [quote]).quotes.length, 0);
  const approved = changeEntry(review, { operation: 'approve' }, page);
  const updated = changeEntry(approved, { operation: 'edit', name: 'Pen name', text: 'Edited', bookId: page.bookId }, page);
  const publicPage = publishedReadingCircle(page, [updated, updated]);
  assert.deepEqual(publicPage.reflections, [{ name: 'Pen name', text: 'Edited' }]);
  assert.ok(!JSON.stringify(publicPage).includes(reader.email));
  const next = startNextReadingCircleBook(page);
  const after = publishedReadingCircle(next, [updated]);
  assert.equal(after.reflections.length, 0);
  assert.deepEqual(after.archive[0].reflections, publicPage.reflections);
  assert.equal(publishedReadingCircle(page, [changeEntry(updated, { operation: 'reject' }, page)]).reflections.length, 0);
  assert.equal(changeEntry(updated, { operation: 'delete' }, page), null);
  assert.throws(() => changeEntry(quote, { operation: 'edit', name: 'A', text: 'x'.repeat(351), bookId: page.bookId }, page));
});

test('RSVPs cannot be published or submitted for stale meetings', () => {
  const input = { kind: 'rsvp', bookId: page.bookId, meetingAt: page.meetingAt };
  const rsvp = newEntry(input, page, reader.name);
  assert.throws(() => changeEntry(rsvp, { operation: 'approve' }, page));
  assert.throws(() => newEntry({ ...input, meetingAt: '2020-01-01T10:00' }, page, reader.name));
  assert.equal(publishedReadingCircle(page, [rsvp]).quotes.length, 0);
});

test('inbox rejects unauthenticated access', async () => {
  const res = { setHeader() {}, status(code) { this.code = code; return this; }, json() {} };
  await settings({ method: 'POST', query: { action: 'reading-inbox' }, headers: {} }, res);
  assert.equal(res.code, 401);
});

test('admin review uses versioned row writes and the public read selects approved messages only', async () => {
  const row = { ...reader, message: encodeEntry(reader.id, quote) };
  assert.equal(parseEntry({ ...row, id: randomUUID() }, page), null);
  const db = createClient('http://localhost:54321', 'test-key', { global: { fetch: async (url, init) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname.endsWith('site_settings')) return Response.json({ reading_circle_content: page });
    assert.equal(searchParams.get('type'), 'eq.contact');
    if (init.method === 'PATCH') {
      assert.ok(row.message.startsWith(searchParams.get('message').slice(5, -1)));
      row.message = JSON.parse(init.body).message;
    } else if (!searchParams.has('id')) {
      assert.equal(searchParams.get('select'), 'id,message');
      assert.match(searchParams.get('message'), /approved/);
    }
    return Response.json([{ ...row }]);
  } } });
  const res = { setHeader() {}, status(code) { this.code = code; return this; }, json(data) { return data; } };
  const input = { operation: 'approve', id: row.id, version: parseEntry(row, page).version };
  const result = await handleInbox(db, input, res);
  assert.equal(result.entry.status, 'approved');
  assert.deepEqual(publishedReadingCircle(page, await listEntries(db, null, true)).quotes,
    [{ name: 'Test author', text: 'Test passage' }]);
  await handleInbox(db, input, res);
  assert.equal(res.code, 409);
});

test('public forms, role checks, moderation and visitor responses use the same records', async t => {
  const { default: submissions } = await import('../api/submissions.js');
  const { default: getData } = await import('../api/get-data.js');
  const rows = [];
  const old = process.env;
  process.env = { ...old, SUPABASE_URL: 'http://localhost:54321', SUPABASE_SERVICE_ROLE_KEY: 'test-only' };
  t.after(() => { process.env = old; });
  let permissions = ['subs'];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname === '/auth/v1/user') return Response.json({ id: reader.id, email: reader.email });
    if (pathname.endsWith('/admin_users')) return Response.json([]);
    if (pathname.endsWith('/restricted_users')) return Response.json([{ allowed_pages: permissions }]);
    if (pathname.endsWith('/site_settings')) return Response.json({ reading_circle_content: page });
    if (!pathname.endsWith('/submissions') || searchParams.get('type') === 'eq.application') return Response.json([]);
    if (init.method === 'POST') {
      const entry = JSON.parse(init.body);
      rows.push(entry);
      return Response.json([entry]);
    }
    if (init.method === 'PATCH') Object.assign(rows[0], JSON.parse(init.body));
    if (searchParams.has('message') && init.method === 'GET') {
      return Response.json(rows.filter(r => r.message.includes(':approved:')).map(({ id, message }) => ({ id, message })));
    }
    return Response.json(rows);
  });
  const request = async (handler, action, body) => {
    const res = { setHeader() {}, status(code) { this.code = code; return this; }, json(data) { this.data = data; } };
    await handler({ method: handler === getData ? 'GET' : 'POST', query: { action }, body,
      headers: handler === settings ? { authorization: 'Bearer test' } : {} }, res);
    return res;
  };
  const form = { name: 'Test reader', email: reader.email, reading: { kind: 'quotes', bookId: page.bookId,
    source: 'An author', text: 'A submitted passage', status: 'approved' } };
  assert.equal((await request(submissions, 'submit-contact', form)).code, 200);
  assert.equal((await request(submissions, 'submit-contact', { ...reader, message: rows[0].message })).code, 400);
  const before = (await request(getData)).data;
  assert.equal(before.readingCircle.bookTitle, page.bookTitle);
  assert.deepEqual(before.readingCircle.quotes, []);
  assert.ok(!JSON.stringify(before).includes('A submitted passage'));
  const inbox = body => request(settings, 'reading-inbox', body);
  assert.equal((await inbox({ operation: 'list' })).code, 403);
  permissions = ['reading-circle'];
  const { entries } = (await inbox({ operation: 'list' })).data;
  assert.equal(entries.length, 1);
  const { id, version } = entries[0];
  const approved = await inbox({ operation: 'approve', id, version });
  assert.equal(approved.code, 200);
  const after = (await request(getData)).data;
  assert.deepEqual(after.readingCircle.quotes, [{ name: 'An author', text: 'A submitted passage' }]);
  assert.ok(!JSON.stringify(after).includes(reader.email));
  assert.equal((await inbox({ operation: 'reject', id, version: approved.data.entry.version })).code, 200);
  assert.deepEqual((await request(getData)).data.readingCircle.quotes, []);
});
