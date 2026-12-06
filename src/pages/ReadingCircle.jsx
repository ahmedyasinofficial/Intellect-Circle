import React from 'react';
import { readingCircleContent } from '../../lib/reading-circle.js';
import '../components/ReadingCircle.css';

export default function ReadingCircle({ content, navigateTo }) {
  const page = readingCircleContent(content);

  return (
    <div className="reading-circle">
      <section className="section reading-circle-hero">
        <div className="container">
          <div className="section-header">
            <h1>{page.pageTitle}</h1>
            {page.introduction && <p>{page.introduction}</p>}
            <div className="reading-circle-actions">
              {page.joinUrl && (
                <a className="btn btn-accent" href={page.joinUrl} target="_blank" rel="noopener noreferrer">
                  {page.joinLabel}
                </a>
              )}
              <a className="btn btn-outline" href="#featured-book">Explore the book</a>
            </div>
          </div>
        </div>
      </section>

      <section className="section container" id="featured-book" aria-labelledby="reading-circle-book">
        <div className={`reading-circle-selection${page.coverUrl ? ' has-cover' : ''}`}>
          {page.coverUrl && (
            <div className="reading-circle-cover">
              <img src={page.coverUrl} alt={page.coverAlt || `Cover of ${page.bookTitle}`} width="320" height="464" decoding="async" />
            </div>
          )}
          <div className="reading-circle-book">
            <h2 id="reading-circle-book">{page.bookTitle}</h2>
            {page.bookAuthor && <p className="reading-circle-author">by {page.bookAuthor}</p>}
            {(page.sessionTitle || page.sessionWriteUp) && (
              <>
                {page.sessionTitle && <h3>{page.sessionTitle}</h3>}
                {page.sessionWriteUp.split(/\n\s*\n/).filter(Boolean).map((paragraph, index) => (
                  <p className="reading-circle-write-up" key={index}>{paragraph}</p>
                ))}
              </>
            )}
            <div className="reading-circle-actions">
              <a href="https://www.instagram.com/intellectcircle/reels/" target="_blank" rel="noopener noreferrer">Intellect Circle on Instagram</a>
              {page.publisherUrl && <a href={page.publisherUrl} target="_blank" rel="noopener noreferrer">About the book</a>}
            </div>
          </div>
        </div>
      </section>

      {!!page.questions.length && (
        <section className="section reading-circle-discussion" aria-labelledby="reading-circle-questions">
          <div className="container">
            <h2 id="reading-circle-questions">{page.discussionTitle || 'Discussion questions'}</h2>
            <ol>
              {page.questions.map((question, index) => <li key={index}>{question}</li>)}
            </ol>
          </div>
        </section>
      )}

      {!!page.gallery.length && (
        <section className="section container" aria-labelledby="reading-circle-gallery">
          <h2 id="reading-circle-gallery">{page.galleryTitle || 'Reading Circle photos'}</h2>
          <div className="reading-circle-gallery">
            {page.gallery.map((image, index) => (
              <a key={index} href={image.url} target="_blank" rel="noopener noreferrer">
                <img src={image.url} alt={image.alt} loading="lazy" decoding="async" />
              </a>
            ))}
          </div>
        </section>
      )}

      {page.membershipLabel && (
        <section className="section reading-circle-membership">
          <div className="container">
            <a className="btn btn-outline" href="/apply" onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              navigateTo('apply');
            }}>{page.membershipLabel}</a>
          </div>
        </section>
      )}
    </div>
  );
}
