import React, { useState } from 'react';
import { contributionLimits } from '../../lib/reading-circle.js';

function EditEntry({ item, books, busy, cancel, submit }) {
  const quote = item.kind === 'quotes';
  return (
    <form className="rc-edit" onSubmit={event => {
      event.preventDefault();
      submit(Object.fromEntries(new FormData(event.currentTarget)));
    }}>
      <label>Book
        <select className="form-input" name="bookId" defaultValue={item.bookId} required>
          <option value="">Select a book</option>
          {books.map(book => <option key={book.id} value={book.id}>{book.bookTitle}</option>)}
        </select>
      </label>
      <label>{quote ? 'Quote author / source' : 'Reader display name'}
        <input className="form-input" name="name" required maxLength={100} defaultValue={item.name} />
      </label>
      <label>{quote ? 'Passage' : 'Reflection'}
        <textarea className="form-input" name="text" required rows={4} maxLength={contributionLimits[item.kind]} defaultValue={item.text} />
      </label>
      <div className="reading-circle-editor-actions">
        <button disabled={busy} className="btn btn-primary">{item.status === 'approved' ? 'Update published entry' : 'Save edit'}</button>
        <button disabled={busy} type="button" className="btn btn-outline" onClick={cancel}>Cancel</button>
      </div>
    </form>
  );
}

export default function ReadingInbox({ kind, entries, page, busy, refresh, moderate }) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [bookId, setBookId] = useState('');
  const [editing, setEditing] = useState('');
  const rsvp = kind === 'rsvp';
  const books = [{ id: page.bookId, bookTitle: page.bookTitle }, ...page.archive];
  const related = entries.filter(item => item.kind === kind);
  const visible = related.filter(item =>
    (filter === 'all' || item.status === filter) && (!bookId || item.bookId === bookId) &&
    [item.sender, item.email, item.name, item.text, item.bookTitle].join(' ').toLowerCase().includes(search.trim().toLowerCase())
  );
  const statuses = ['all', 'pending', 'approved', 'rejected'];
  const run = async (item, operation, fields) => {
    if (operation === 'delete' && !window.confirm('Permanently delete this submission and remove any published copy?')) return;
    if (await moderate({ id: item.id, version: item.version, operation, ...fields })) setEditing('');
  };
  return (
    <section className="admin-box rc-inbox">
      <div className="reading-circle-editor-heading">
        <h3 className="admin-box-title">{rsvp ? 'Session RSVPs' : kind === 'quotes' ? 'Submitted quotes' : 'Submitted reflections'}</h3>
        <button className="btn btn-outline" disabled={busy} onClick={refresh}>Refresh inbox</button>
      </div>
      <p>{rsvp ? 'Search by name, session or date. These details are private.' :
        'Approve to publish immediately. Reject removes the entry from the public page. Email addresses stay private.'}</p>
      <div className="rc-filters">
        <input className="form-input" type="search" placeholder="Search submissions…" aria-label="Search submissions"
          value={search} onChange={event => setSearch(event.target.value)} />
        <select className="form-input" aria-label="Filter by book" value={bookId} onChange={event => setBookId(event.target.value)}>
          <option value="">All books</option>
          {books.map(book => <option key={book.id} value={book.id}>{book.bookTitle}</option>)}
        </select>
      </div>
      {!rsvp && <div className="rc-statuses">
        {statuses.map(status => <button key={status} aria-pressed={filter === status} onClick={() => setFilter(status)}>
          {status} ({status === 'all' ? related.length : related.filter(item => item.status === status).length})
        </button>)}
      </div>}
      {rsvp && <strong>{visible.length} {visible.length === 1 ? 'RSVP' : 'RSVPs'}</strong>}
      {!visible.length && <p className="rc-empty">{busy ? 'Loading…' : 'No submissions match this view.'}</p>}
      {visible.map(item => {
        const book = books.find(b => b.id === item.bookId);
        return (
          <article className="rc-entry" key={item.id}>
            <div className="rc-entry-header">
              <strong>{book?.bookTitle || item.bookTitle}</strong>
              <span data-state={item.status}>{item.status}</span>
            </div>
            <small>{item.sender} · {item.email} · {new Date(item.submittedAt).toLocaleDateString('en-GB')}</small>
            {editing === item.id ?
              <EditEntry item={item} books={books} busy={busy} cancel={() => setEditing('')} submit={fields => run(item, 'edit', fields)} /> :
              <>
                <p className="rc-entry-text">{item.text}</p>
                {!rsvp && <strong>— {item.name}</strong>}
                {!rsvp && !book && <p role="alert">Choose a book in Edit to publish this entry.</p>}
                <div className="reading-circle-editor-actions">
                  {!rsvp && <>
                    {item.status !== 'approved' && <button className="btn btn-primary" disabled={busy || !book} onClick={() => run(item, 'approve')}>Approve</button>}
                    <button className="btn btn-outline" disabled={busy} onClick={() => setEditing(item.id)}>Edit</button>
                    {item.status !== 'rejected' && <button className="btn btn-outline" disabled={busy} onClick={() => run(item, 'reject')}>Reject</button>}
                  </>}
                  <button className="btn rc-delete" disabled={busy} onClick={() => run(item, 'delete')}>Delete</button>
                </div>
              </>}
          </article>
        );
      })}
    </section>
  );
}
