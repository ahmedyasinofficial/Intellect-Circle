import React from 'react';
import { readingCircleContent } from '../../lib/reading-circle.js';
import '../components/ReadingCircle.css';

const sessionDateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });

function SessionRecap({ book, heading: Heading }) {
  const date = Date.parse(book.sessionDate);
  return (
    <>
      {book.sessionTitle && <Heading>{book.sessionTitle}</Heading>}
      {Number.isFinite(date) && <time className="reading-circle-date" dateTime={book.sessionDate}>{sessionDateFormat.format(date)}</time>}
      {book.sessionWriteUp.split(/\n\s*\n/).filter(Boolean).map((paragraph, index) => (
        <p className="reading-circle-write-up" key={index}>{paragraph}</p>
      ))}
    </>
  );
}

function DiscussionQuestions({ questions }) {
  return <ol>{questions.map((question, index) => <li key={index}>{question}</li>)}</ol>;
}

function PhotoGallery({ photos }) {
  return (
    <div className="reading-circle-gallery">
      {photos.map((image, index) => (
        <a key={index} href={image.url} target="_blank" rel="noopener noreferrer">
          <img src={image.url} alt={image.alt} loading="lazy" decoding="async" />
        </a>
      ))}
    </div>
  );
}

function BookArchive({ page }) {
  return (
    <section className="section reading-circle-archive" aria-labelledby="reading-circle-archive">
      <div className="container">
        <h2 id="reading-circle-archive">{page.archiveTitle || 'Previous books'}</h2>
        {page.archiveIntroduction && <p className="reading-circle-write-up">{page.archiveIntroduction}</p>}
        <div className="reading-circle-archive-list">
          {page.archive.map(book => (
            <details className="reading-circle-archived-book" key={book.id}>
              <summary>
                {book.coverUrl && <img src={book.coverUrl} alt={book.coverAlt || ''} loading="lazy" decoding="async" />}
                <span>
                  <span className="reading-circle-archive-book-title">{book.bookTitle}</span>
                  {book.bookAuthor && <span className="reading-circle-author">by {book.bookAuthor}</span>}
                </span>
                <span className="reading-circle-archive-arrow" aria-hidden="true">⌄</span>
              </summary>
              <div className="reading-circle-archive-details">
                {book.bookDescription && <p className="reading-circle-write-up">{book.bookDescription}</p>}
                <SessionRecap book={book} heading="h3" />
                {book.questions.length > 0 && (
                  <>
                    <h3>{book.discussionTitle || 'Discussion questions'}</h3>
                    <DiscussionQuestions questions={book.questions} />
                  </>
                )}
                {book.gallery.length > 0 && (
                  <>
                    <h3>{book.galleryTitle || 'Reading Circle photos'}</h3>
                    <PhotoGallery photos={book.gallery} />
                  </>
                )}
                {book.publisherUrl && <a href={book.publisherUrl} target="_blank" rel="noopener noreferrer">About the book</a>}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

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
              {page.bookLinkLabel && <a className="btn btn-outline" href="#featured-book">{page.bookLinkLabel}</a>}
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
            {page.bookDescription && <p className="reading-circle-write-up">{page.bookDescription}</p>}
            <SessionRecap book={page} heading="h3" />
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
            <DiscussionQuestions questions={page.questions} />
          </div>
        </section>
      )}

      {!!page.gallery.length && (
        <section className="section container" aria-labelledby="reading-circle-gallery">
          <h2 id="reading-circle-gallery">{page.galleryTitle || 'Reading Circle photos'}</h2>
          <PhotoGallery photos={page.gallery} />
        </section>
      )}

      {page.archive.length > 0 && <BookArchive page={page} />}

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
