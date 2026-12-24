import React, { useRef, useState } from 'react';
import {
  contributionLimits, maxReadingCircleImages, readingCircleContent, readingCircleLimits, startNextReadingCircleBook
} from '../../lib/reading-circle.js';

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
      {Object.entries(contributionLimits).map(([key, limit]) => (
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
      ))}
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

export default function ReadingCircleEditor({ content, token, openMediaLibrary, onSave }) {
  const [draft, setDraft] = useState(() => readingCircleContent(content));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const titleRef = useRef(null);

  const setField = (name, value) => setDraft(previous => updateField(previous, name, value));
  const setArchivedField = (id, name, value) => setField('archive', previous => previous.map(book =>
    book.id === id ? updateField(book, name, value) : book));

  const startNextBook = () => {
    setDraft(startNextReadingCircleBook(draft));
    setFeedback(null);
    titleRef.current?.focus();
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const cleanQuestions = book => ({ ...book, questions: book.questions.map(value => value.trim()).filter(Boolean) });
      const response = await fetch('/api/settings?action=reading-circle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ ...cleanQuestions(draft), archive: draft.archive.map(cleanQuestions) })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save Reading Circle.');
      setDraft(result.readingCircle);
      onSave(result.readingCircle);
      setFeedback({ text: 'Reading Circle updated.' });
    } catch (error) {
      setFeedback({ text: error.message, error: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="admin-panel-header">
        <h2>Reading Circle</h2>
        <a className="btn btn-outline" href="/reading-circle" target="_blank" rel="noopener noreferrer">View page</a>
      </div>
      <form onSubmit={save} onInvalid={event => {
        const details = event.target.closest('details');
        if (details) details.open = true;
      }}>
        <fieldset className="reading-circle-editor-form" disabled={saving}>
          <section className="admin-box">
            <h3 className="admin-box-title">Page and join buttons</h3>
            <Fields definitions={heroFields} values={draft} id="reading-circle-page" onChange={setField} />
          </section>

          <section className="admin-box">
            <h3 className="admin-box-title">Upcoming reading session</h3>
            <p>Use Pakistan time. Leave the date blank until confirmed. RSVPs, quotes and reflections arrive in contact messages. Copy only approved entries into the book below.</p>
            <Fields definitions={[
              ['meetingTitle', 'Meeting title'], ['meetingAt', 'Start time (PKT)', 'datetime-local'],
              ['meetingMinutes', 'Duration in minutes', 'number'],
              ['meetingPlace', 'Location or meeting instructions']
            ]} values={draft} id="reading-meeting" onChange={setField} />
          </section>
          <section className="admin-box">
            <div className="reading-circle-editor-heading">
              <h3 className="admin-box-title">Current book and session</h3>
              <button type="button" className="btn btn-outline" disabled={!draft.bookTitle.trim()} onClick={startNextBook}>
                Start next book
              </button>
            </div>
            <p>Starting the next book moves the current book, recap, questions, photos, reflections and quotes to the shelf and clears the meeting. Save to publish both changes.</p>
            <BookFields book={draft} id="reading-circle-current" titleRef={titleRef}
              onChange={setField} openMediaLibrary={openMediaLibrary} />
          </section>

          <section className="admin-box">
            <h3 className="admin-box-title">Book archive</h3>
            <Fields definitions={archiveFields} values={draft} id="reading-circle-archive" onChange={setField} />
            {draft.archive.map(book => (
              <details className="reading-circle-editor-book" key={book.id}>
                <summary>{book.bookTitle || 'Untitled book'}</summary>
                <BookFields book={book} id={'reading-circle-archive-' + book.id}
                  onChange={(name, value) => setArchivedField(book.id, name, value)}
                  openMediaLibrary={openMediaLibrary} />
                <div className="reading-circle-editor-actions">
                  <button type="button" className="btn btn-outline" onClick={() => {
                    setField('archive', previous => previous.filter(entry => entry.id !== book.id));
                  }}>Remove from archive</button>
                </div>
              </details>
            ))}
          </section>

          <section className="admin-box">
            <h3 className="admin-box-title">Search and social preview</h3>
            <p>Leave these fields blank to use the current book and its cover.</p>
            <Fields definitions={seoFields} values={draft} id="reading-circle-seo"
              onChange={setField} openMediaLibrary={openMediaLibrary} />
          </section>

          <button type="submit" className="btn btn-accent">{saving ? 'Saving…' : 'Save Reading Circle'}</button>
        </fieldset>
        {feedback && <p role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
      </form>
    </>
  );
}
