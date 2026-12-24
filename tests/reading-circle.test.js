import assert from 'node:assert/strict';
import test from 'node:test';
import { readingCircleContent, startNextReadingCircleBook, validateReadingCircle } from '../lib/reading-circle.js';

test('legacy books load without a scheduled meeting or invented contributions', () => {
  const old = readingCircleContent({ bookTitle: 'Existing book', sessionDate: '2025-05-20' });
  assert.equal(old.meetingAt, '');
  assert.deepEqual(old.quotes, []);
  assert.deepEqual(old.reflections, []);
  assert.deepEqual(validateReadingCircle(old), old);
});

test('the bookshelf keeps approved entries and leaves the new meeting unscheduled', () => {
  const page = validateReadingCircle({
    meetingAt: '2030-01-02T17:30', meetingMinutes: '90', meetingPlace: 'Library',
    quotes: [{ text: ' A passage ', name: 'Author', email: 'private@example.com' }],
    reflections: [{ text: 'A reader’s thoughts', name: 'Reader' }]
  });
  const next = validateReadingCircle({ ...startNextReadingCircleBook(page), bookTitle: 'Next' });
  assert.equal(next.meetingAt, '');
  assert.equal(next.meetingPlace, '');
  assert.deepEqual(next.reflections, []);
  assert.deepEqual(next.quotes, []);
  assert.deepEqual(next.archive[0].reflections, page.reflections);
  assert.deepEqual(next.archive[0].quotes, [{ text: 'A passage', name: 'Author' }]);
});

test('invalid sessions and malformed public entries cannot be saved', () => {
  for (const input of [
    { meetingAt: '2027-02-29T12:00' }, { meetingMinutes: '0' }, { meetingMinutes: '721' },
    { quotes: [{ name: 'A', text: 'x'.repeat(351) }] }, { reflections: [{}] },
    { quotes: [{ text: 'A', name: ' ' }] }
  ]) assert.throws(() => validateReadingCircle(input));
});
