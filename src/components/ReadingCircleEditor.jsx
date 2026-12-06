import React, { useState } from 'react';
import {
  maxReadingCircleImages, readingCircleContent, readingCircleLimits
} from '../../lib/reading-circle.js';

const sections = [
  ['Page and join button', [
    ['pageTitle', 'Page title'], ['introduction', 'Introduction', 'textarea'],
    ['joinLabel', 'WhatsApp button label'], ['joinUrl', 'WhatsApp invite URL', 'url'],
    ['membershipLabel', 'Membership link label']
  ]],
  ['Featured book', [
    ['bookTitle', 'Book title'], ['bookAuthor', 'Author'],
    ['coverUrl', 'Book cover image', 'image'], ['coverAlt', 'Cover description'],
    ['publisherUrl', 'Book or publisher link', 'url']
  ]],
  ['Session and discussion', [
    ['sessionTitle', 'Session heading'], ['sessionWriteUp', 'Session write-up', 'textarea'],
    ['discussionTitle', 'Discussion heading']
  ]],
  ['Search and social preview', [
    ['searchTitle', 'Search title'], ['searchDescription', 'Search description', 'textarea'],
    ['shareImageUrl', 'Social sharing image', 'image']
  ]]
];

export default function ReadingCircleEditor({ content, token, openMediaLibrary, onSave }) {
  const [draft, setDraft] = useState(() => readingCircleContent(content));
  const [questions, setQuestions] = useState(() => draft.questions.join('\n'));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const setField = (name, value) => setDraft(previous => ({ ...previous, [name]: value }));
  const setPhoto = (index, patch) => setDraft(previous => ({
    ...previous,
    gallery: previous.gallery.map((photo, current) => current === index ? { ...photo, ...patch } : photo)
  }));

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/settings?action=reading-circle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...draft, questions: questions.split('\n').map(value => value.trim()).filter(Boolean) })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save Reading Circle.');
      setDraft(result.readingCircle);
      setQuestions(result.readingCircle.questions.join('\n'));
      onSave(result.readingCircle);
      setFeedback({ text: 'Reading Circle updated.' });
    } catch (error) {
      setFeedback({ text: error.message, error: true });
    } finally {
      setSaving(false);
    }
  };

  const renderField = ([name, label, kind]) => {
    const shared = {
      id: `reading-circle-${name}`, className: 'form-input', value: draft[name],
      maxLength: readingCircleLimits[name], onChange: event => setField(name, event.target.value)
    };
    return (
      <div className="form-group" key={name}>
        <label className="form-label" htmlFor={shared.id}>{label}</label>
        {kind === 'textarea' ? <textarea {...shared} rows={name === 'sessionWriteUp' ? 6 : 3} />
          : <input {...shared} type={kind === 'url' ? 'url' : 'text'} required={['pageTitle', 'bookTitle'].includes(name)} />}
        {kind === 'image' && (
          <button type="button" className="btn btn-outline" onClick={() => openMediaLibrary(url => setField(name, url))}>
            Choose from Media Library
          </button>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="admin-panel-header">
        <h2>Reading Circle</h2>
        <a className="btn btn-outline" href="/reading-circle" target="_blank" rel="noopener noreferrer">View page</a>
      </div>
      <form onSubmit={save}>
        {sections.map(([title, fields]) => (
          <section className="admin-box" key={title}>
            <h3 className="admin-box-title">{title}</h3>
            {title === 'Search and social preview' && (
              <p>Leave these fields blank to use the featured book and its cover.</p>
            )}
            <div className="admin-section-grid">{fields.map(renderField)}</div>
            {title === 'Session and discussion' && (
              <div className="form-group">
                <label className="form-label" htmlFor="reading-circle-questions-input">Discussion questions, one per line</label>
                <textarea id="reading-circle-questions-input" className="form-input" rows={5} value={questions} onChange={event => setQuestions(event.target.value)} />
              </div>
            )}
          </section>
        ))}

        <section className="admin-box">
          <h3 className="admin-box-title">Photo gallery</h3>
          <div className="form-group">
            <label className="form-label" htmlFor="reading-circle-gallery-input">Gallery heading</label>
            <input id="reading-circle-gallery-input" className="form-input" value={draft.galleryTitle} maxLength={readingCircleLimits.galleryTitle}
              onChange={event => setField('galleryTitle', event.target.value)} />
          </div>
          {draft.gallery.map((photo, index) => (
            <fieldset className="form-group" key={index}>
              <legend>Photo {index + 1}</legend>
              <label className="form-label" htmlFor={`reading-circle-photo-${index}`}>Image URL</label>
              <input id={`reading-circle-photo-${index}`} className="form-input" value={photo.url} maxLength={2048} required
                onChange={event => setPhoto(index, { url: event.target.value })} />
              <label className="form-label" htmlFor={`reading-circle-alt-${index}`}>Image description</label>
              <input id={`reading-circle-alt-${index}`} className="form-input" value={photo.alt} maxLength={160} required
                onChange={event => setPhoto(index, { alt: event.target.value })} />
              {photo.url && <img src={photo.url} alt={photo.alt || ''} loading="lazy" className="reading-circle-editor-thumbnail" />}
              <div className="reading-circle-editor-actions">
                <button type="button" className="btn btn-outline" onClick={() => openMediaLibrary(url => setPhoto(index, { url }))}>Choose from Media Library</button>
                <button type="button" className="btn btn-outline" onClick={() => setField('gallery', draft.gallery.filter((_, current) => index !== current))}>Remove photo</button>
              </div>
            </fieldset>
          ))}
          <button type="button" className="btn btn-outline" disabled={draft.gallery.length >= maxReadingCircleImages}
            onClick={() => setField('gallery', [...draft.gallery, { url: '', alt: '' }])}>Add photo</button>
        </section>

        <button type="submit" className="btn btn-accent" disabled={saving}>{saving ? 'Saving…' : 'Save Reading Circle'}</button>
        {feedback && <p role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
      </form>
    </>
  );
}
