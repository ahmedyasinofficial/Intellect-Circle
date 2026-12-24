import React, { useEffect, useRef, useState } from 'react';
import {
  contributionLimits, emptyArchivedBook, maxReadingCircleImages, publishedReadingCircle, readingCircleLimits, startNextReadingCircleBook
} from '../../lib/reading-circle.js';

import ReadingInbox from './ReadingInbox';
import './ReadingAdmin.css';

async function readingRequest(token, action, body, signal) {
  const response = await fetch('/api/settings?action=' + action, {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not update Reading Circle.');
  return result;
}

const tabs = {
  books: 'Bookshelf', sessions: 'Upcoming Sessions', rsvp: 'RSVPs',
  reflections: 'Reader Reflections', quotes: 'Quote Wall', settings: 'Settings'
};

const heroFields = [
  ['pageTitle', 'Page title'], ['introduction', 'Introduction', 'textarea'],
  ['joinLabel', 'WhatsApp button label'], ['joinUrl', 'WhatsApp invite URL', 'url'],
  ['bookLinkLabel', 'Explore button label'], ['membershipLabel', 'Membership link label']
];
const bookFields = [
  ['bookTitle', 'Book title'], ['bookAuthor', 'Author'],
  ['bookDescription', 'Book introduction', 'textarea'],
  ['coverUrl', 'Book cover image', 'image'], ['coverAlt', 'Cover description'],
  ['publisherUrl', 'Book or publisher link', 'url'],
  ['sessionTitle', 'Session heading'], ['sessionDate', 'Recap date', 'date'],
  ['sessionWriteUp', 'Session write-up', 'textarea'], ['discussionTitle', 'Discussion heading']
];
const archiveFields = [['archiveTitle', 'Archive heading'], ['archiveIntroduction', 'Archive introduction', 'textarea']];
const seoFields = [
  ['searchTitle', 'Search title'], ['searchDescription', 'Search description', 'textarea'],
  ['shareImageUrl', 'Social sharing image', 'image']
];

function Fields({ definitions, id, values, onChange, openMediaLibrary, titleRef }) {
  return (
    <div className="admin-section-grid">
      {definitions.map(([name, label, kind = 'text']) => {
        const props = {
          id: id + '-' + name, className: 'form-input', value: values[name],
          maxLength: readingCircleLimits[name], onChange: event => onChange(name, event.target.value)
        };
        return (
          <div className="form-group" key={name}>
            <label className="form-label" htmlFor={props.id}>{label}</label>
            {kind === 'textarea' ? <textarea {...props} rows={name === 'sessionWriteUp' ? 6 : 3} />
              : <input {...props} ref={name === 'bookTitle' ? titleRef : undefined}
                  type={kind === 'image' ? 'text' : kind} required={['pageTitle', 'bookTitle'].includes(name)} />}
            {kind === 'image' && (
              <button type="button" className="btn btn-outline" onClick={() => openMediaLibrary(url => onChange(name, url))}>
                Choose from Media Library
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function BookFields({ book, id, onChange, openMediaLibrary, titleRef }) {
  const setPhoto = (index, patch) => onChange('gallery', previous =>
    previous.map((photo, current) => current === index ? { ...photo, ...patch } : photo));
  return (
    <>
      <Fields definitions={bookFields} id={id} values={book} onChange={onChange}
        titleRef={titleRef} openMediaLibrary={openMediaLibrary} />
      <div className="form-group">
        <label className="form-label" htmlFor={id + '-questions'}>Discussion questions, one per line</label>
        <textarea id={id + '-questions'} className="form-input" rows={5} value={book.questions.join('\n')}
          onChange={event => onChange('questions', event.target.value.split('\n'))} />
      </div>
      <Fields definitions={[[ 'galleryTitle', 'Gallery heading' ]]} id={id} values={book} onChange={onChange} />
      {book.gallery.map((photo, index) => {
        const photoId = id + '-photo-' + index;
        return (
          <fieldset className="form-group" key={index}>
            <legend>Photo {index + 1}</legend>
            <label className="form-label" htmlFor={photoId}>Image URL</label>
            <input id={photoId} className="form-input" value={photo.url} maxLength={2048} required
              onChange={event => setPhoto(index, { url: event.target.value })} />
            <label className="form-label" htmlFor={photoId + '-alt'}>Image description</label>
            <input id={photoId + '-alt'} className="form-input" value={photo.alt} maxLength={160} required
              onChange={event => setPhoto(index, { alt: event.target.value })} />
            {photo.url && <img src={photo.url} alt={photo.alt} loading="lazy" className="reading-circle-editor-thumbnail" />}
            <div className="reading-circle-editor-actions">
              <button type="button" className="btn btn-outline" onClick={() => openMediaLibrary(url => setPhoto(index, { url }))}>Choose from Media Library</button>
              <button type="button" className="btn btn-outline" onClick={() => onChange('gallery', book.gallery.filter((_, current) => index !== current))}>Remove photo</button>
            </div>
          </fieldset>
        );
      })}
      <button type="button" className="btn btn-outline" disabled={book.gallery.length >= maxReadingCircleImages}
        onClick={() => onChange('gallery', [...book.gallery, { url: '', alt: '' }])}>Add photo</button>
    </>
  );
}

function updateField(values, name, value) {
  return { ...values, [name]: typeof value === 'function' ? value(values[name]) : value };
}

function ManualEntries({ book, kind: key, onChange }) {
  const limit = contributionLimits[key];
  return (
    <fieldset className="form-group" key={key}>
      <legend>{key === 'quotes' ? 'Quote wall' : 'Reader reflections'}</legend>
      {book[key].map((entry, index) => {
        const change = patch => onChange(key, list => list.map((item, i) => i === index ? { ...item, ...patch } : item));
        return (
          <div className="form-group" key={index}>
            <label className="form-label">{key === 'quotes' ? 'Quote author / source' : 'Reader display name'}
              <input className="form-input" value={entry.name} required maxLength={100}
                onChange={e => change({ name: e.target.value })} />
            </label>
            <label className="form-label">{key === 'quotes' ? 'Passage' : 'Reflection'}
              <textarea className="form-input" rows={3} value={entry.text} required maxLength={limit}
                onChange={e => change({ text: e.target.value })} />
            </label>
            <button type="button" className="btn btn-outline" onClick={() => onChange(key, book[key].filter((_, i) => i !== index))}>Remove entry</button>
          </div>
        );
      })}
      <button type="button" className="btn btn-outline" disabled={book[key].length >= 40}
        onClick={() => onChange(key, [...book[key], { name: '', text: '' }])}>
        {key === 'quotes' ? 'Add quote' : 'Add reflection'}
      </button>
    </fieldset>
  );
}

export default function ReadingCircleEditor({ token, openMediaLibrary, onSave }) {
  const [tab, setTab] = useState('books');
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [entries, setEntries] = useState([]);
  const [busy, setBusy] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [reload, setReload] = useState(0);
  const titleRef = useRef(null);
  const dirty = draft !== null;
  const page = draft || saved;
  const setField = (key, value) => setDraft(previous => updateField(previous || saved, key, value));
  const archivedChange = id => (name, value) => setField('archive', list => list.map(book =>
    book.id === id ? updateField(book, name, value) : book));

  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);
    setFeedback(null);
    readingRequest(token, 'reading-inbox', { operation: 'list' }, controller.signal)
      .then(result => {
        setSaved(result.page);
        setEntries(result.entries);
      })
      .catch(error => {
        if (!controller.signal.aborted) setFeedback({ error: true, text: error.message });
      })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [token, reload]);

  async function moderate(input) {
    setBusy(true);
    setFeedback(null);
    try {
      const { entry } = await readingRequest(token, 'reading-inbox', input);
      const next = entry ? entries.map(item => item.id === entry.id ? entry : item)
        : entries.filter(item => item.id !== input.id);
      setEntries(next);
      onSave(saved, publishedReadingCircle(saved, next));
      setFeedback({ text: { approve: 'Approved and published.', reject: 'Rejected. This entry is private.',
        edit: 'Entry updated.', delete: 'Submission deleted.' }[input.operation] });
      return true;
    } catch (error) {
      setFeedback({ error: true, text: error.message });
      return false;
    } finally { setBusy(false); }
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const clean = book => ({ ...book, questions: book.questions.map(value => value.trim()).filter(Boolean) });
      const result = await readingRequest(token, 'reading-circle', { ...clean(page), archive: page.archive.map(clean) });
      setSaved(result.readingCircle);
      setDraft(null);
      onSave(result.readingCircle, publishedReadingCircle(result.readingCircle, entries));
      setFeedback({ text: 'Reading Circle updated.' });
    } catch (error) {
      setFeedback({ text: error.message, error: true });
    } finally { setBusy(false); }
  }

  const refresh = () => setReload(value => value + 1);
  const inbox = ['rsvp', 'quotes', 'reflections'].includes(tab);
  return (
    <div className="reading-admin">
      <div className="admin-panel-header">
        <h2>Reading Circle</h2>
        <a className="btn btn-outline" href="/reading-circle" target="_blank" rel="noopener noreferrer">View page</a>
      </div>
      <nav className="rc-tabs" aria-label="Reading Circle management">
        {Object.entries(tabs).map(([id, label]) => {
          const count = entries.filter(item => item.kind === id && (id === 'rsvp' || item.status === 'pending')).length;
          return <button key={id} aria-pressed={tab === id} onClick={() => { setFeedback(null); setTab(id); }}>
            {label}{count > 0 && <span aria-label={id === 'rsvp' ? 'registrations' : 'pending'}>{count}</span>}
          </button>;
        })}
      </nav>
      {feedback && <p className="rc-feedback" role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
      {!page ? busy ? <p>Loading Reading Circle…</p> : <button className="btn btn-outline" onClick={refresh}>Retry</button> :
        <>
          {dirty && <div className="rc-unsaved">
            <strong>Unsaved page changes</strong>
            <button className="btn btn-outline" disabled={busy} onClick={() => {
              if (window.confirm('Discard all unsaved page changes?')) setDraft(null);
            }}>Discard</button>
            <button className="btn btn-primary" form="rc-settings" disabled={busy}>Save Reading Circle</button>
          </div>}
          {inbox && <ReadingInbox key={tab} kind={tab} entries={entries} page={saved} busy={busy} refresh={refresh} moderate={moderate} />}
          <form id="rc-settings" onSubmit={save} onInvalid={event => {
            const first = event.currentTarget.querySelector(':invalid:not(fieldset)');
            if (first !== event.target) return;
            const panel = first.closest('[data-tab]');
            if (panel) setTab(panel.dataset.tab);
            for (let node = first.parentElement; node; node = node.parentElement) {
              if (node.tagName === 'DETAILS') node.open = true;
            }
            setFeedback({ error: true, text: 'Complete the highlighted field before saving.' });
            requestAnimationFrame(() => first.focus());
          }}>
            <fieldset className="reading-circle-editor-form" disabled={busy}>
              <div hidden={tab !== 'books'} data-tab="books">
                <section className="admin-box">
                  <div className="reading-circle-editor-heading">
                    <h3 className="admin-box-title">Current book and session</h3>
                    <button type="button" className="btn btn-outline" disabled={!page.bookTitle.trim()} onClick={() => {
                      setDraft(startNextReadingCircleBook(page));
                      titleRef.current?.focus();
                    }}>Start next book</button>
                  </div>
                  <p>Starting the next book archives this book and its contributions, then clears the upcoming session. Save to publish.</p>
                  <BookFields book={page} id="reading-circle-current" titleRef={titleRef} onChange={setField} openMediaLibrary={openMediaLibrary} />
                </section>
                <section className="admin-box">
                  <div className="reading-circle-editor-heading">
                    <h3 className="admin-box-title">Book archive ({page.archive.length})</h3>
                    <button type="button" className="btn btn-outline" onClick={() => setField('archive', [emptyArchivedBook(), ...page.archive])}>Add past book</button>
                  </div>
                  {page.archive.map(book => (
                    <details className="reading-circle-editor-book" key={book.id} ref={node => {
                      if (node && !book.bookTitle) node.open = true;
                    }}>
                      <summary>{book.bookTitle || 'Untitled book'}</summary>
                      <BookFields book={book} id={'archive-' + book.id} onChange={archivedChange(book.id)} openMediaLibrary={openMediaLibrary} />
                      <button type="button" className="btn rc-delete" onClick={() => {
                        if (window.confirm('Remove this book and its public content from the shelf?')) {
                          setField('archive', page.archive.filter(item => item.id !== book.id));
                        }
                      }}>Remove from archive</button>
                    </details>
                  ))}
                </section>
              </div>
              <section className="admin-box" hidden={tab !== 'sessions'} data-tab="sessions">
                <h3 className="admin-box-title">Upcoming reading session</h3>
                <p>Schedule the next meeting for {page.bookTitle}. Leave the date blank until confirmed. All times are in Pakistan time.</p>
                <Fields definitions={[
                  ['meetingTitle', 'Meeting title'], ['meetingAt', 'Start time (PKT)', 'datetime-local'],
                  ['meetingMinutes', 'Duration in minutes', 'number'], ['meetingPlace', 'Location or meeting instructions']
                ]} values={page} id="reading-meeting" onChange={setField} />
                <button type="button" className="btn btn-outline" onClick={() => setDraft({ ...page,
                  meetingAt: '', meetingTitle: '', meetingPlace: '', meetingMinutes: '60' })}>Clear session</button>
              </section>
              {['reflections', 'quotes'].map(kind => (
                <section className="admin-box" key={kind} data-tab={kind} hidden={tab !== kind}>
                  <h3 className="admin-box-title">Editor picks</h3>
                  <p>Add or edit manually published entries here. Review reader submissions above.</p>
                  {[page, ...page.archive].map(book => (
                    <details className="reading-circle-editor-book" key={book.id || page.bookId}>
                      <summary>{book.bookTitle} ({book[kind].length})</summary>
                      <ManualEntries kind={kind} book={book} onChange={book.id ? archivedChange(book.id) : setField} />
                    </details>
                  ))}
                </section>
              ))}
              <div data-tab="settings" hidden={tab !== 'settings'}>
                <section className="admin-box">
                  <h3 className="admin-box-title">Page and join buttons</h3>
                  <Fields definitions={[...heroFields, ...archiveFields]} values={page} id="reading-circle-page" onChange={setField} />
                </section>
                <section className="admin-box">
                  <h3 className="admin-box-title">Search and social preview</h3>
                  <p>Leave these fields blank to use the current book and its cover.</p>
                  <Fields definitions={seoFields} values={page} id="reading-circle-seo" onChange={setField} openMediaLibrary={openMediaLibrary} />
                </section>
              </div>
              {dirty && tab !== 'rsvp' && <button type="submit" className="btn btn-primary">{busy ? 'Saving…' : 'Save changes'}</button>}
            </fieldset>
          </form>
        </>}
    </div>
  );
}
