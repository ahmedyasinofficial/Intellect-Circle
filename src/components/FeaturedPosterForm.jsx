import React, { useState } from 'react';
import { uploadMedia } from '../utils/uploadMedia';

export default function FeaturedPosterForm({ posterUrl, token, openMediaLibrary, onSave }) {
  const [image, setImage] = useState(posterUrl || '');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const chooseFile = (event) => {
    const photo = event.target.files?.[0];
    event.target.value = '';
    if (photo) {
      setFile(photo);
      setFeedback(null);
    }
  };

  const savePoster = async (remove = false) => {
    setBusy(true);
    setFeedback(null);
    try {
      let url = remove ? '' : image;
      if (!remove && file) {
        const asset = await uploadMedia(file, token);
        if (!asset.url) throw new Error('Choose a JPG, PNG, WebP, or another supported raster image.');
        url = asset.url;
        setImage(url);
        setFile(null);
      }

      const response = await fetch('/api/settings?action=featured-poster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ posterUrl: url })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save the featured poster.');

      setImage(result.posterUrl);
      setFile(null);
      onSave(result.posterUrl);
      setFeedback({ message: remove ? 'The homepage now follows its usual session schedule.' : 'Poster published to the homepage.' });
    } catch (error) {
      setFeedback({ message: error.message || 'Could not save the featured poster.', error: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="admin-box" aria-labelledby="featured-poster-title">
      <h3 className="admin-box-title" id="featured-poster-title">Featured Session Poster</h3>
      <p>Show a poster in the Featured Session section on the homepage. Remove it to show the next scheduled session again.</p>
      <form onSubmit={event => { event.preventDefault(); savePoster(); }}>
        <div className="form-group">
          <label className="form-label" htmlFor="featured-poster-file">Poster image</label>
          <input id="featured-poster-file" className="form-input" type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/bmp" onChange={chooseFile} disabled={busy} />
        </div>
        {file ? <p>Selected: {file.name}</p> : image && <img src={image} alt="Featured session poster preview" style={{ display: 'block', maxWidth: '100%', maxHeight: '340px', objectFit: 'contain', marginBottom: '16px' }} />}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <button type="button" className="btn btn-outline" disabled={busy} onClick={() => openMediaLibrary(url => {
            setFile(null);
            setImage(url);
            setFeedback(null);
          })}>Choose from Media Library</button>
          <button type="submit" className="btn btn-accent" disabled={busy || (!file && (!image || image === posterUrl))}>
            {busy ? 'Saving…' : 'Publish Poster'}
          </button>
          {posterUrl && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => savePoster(true)}>Remove Poster</button>}
        </div>
        {feedback && <p role={feedback.error ? 'alert' : 'status'} style={{ marginTop: '12px' }}>{feedback.message}</p>}
      </form>
    </section>
  );
}
