import React from 'react';
import { readingCircleContent } from '../../lib/reading-circle.js';
import '../components/ReadingCircle.css';
import Bookshelf from '../components/Bookshelf';
import { ReadingMeeting, ReaderVoices } from '../components/ReadingActivities';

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

function ShelfDetails({ book }) {
  return (
    <article className="reading-circle-archive-details">
      <h2 id="shelf-book-title">{book.bookTitle}</h2>
      {book.bookAuthor && <p>by {book.bookAuthor}</p>}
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
      <ReaderVoices book={book} />
    </article>
  );
}

export default function ReadingCircle({ content, navigateTo, submitContact }) {
  const page = readingCircleContent(content);
  const [failedCover, setFailedCover] = React.useState(null);
  const showCover = page.coverUrl && page.coverUrl !== failedCover;
  const membershipLink = page.membershipLabel && (
    <a className="btn btn-accent membership-apply" href="/apply" onClick={event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      navigateTo('apply');
    }}>
      <span>{page.membershipLabel}</span>
      <span aria-hidden="true">→</span>
    </a>
  );

  return (
    <div className="reading-circle">
      <section className="section reading-circle-hero">
        <div className="container">
          <div className="section-header">
            <h1>{page.pageTitle}</h1>
            {page.introduction && <p>{page.introduction}</p>}
            <div className="reading-circle-actions">
              {membershipLink}
              {page.joinUrl && (
                <a className={membershipLink ? 'btn btn-outline' : 'btn btn-accent'} href={page.joinUrl} target="_blank" rel="noopener noreferrer">
                  {page.joinLabel}
                </a>
              )}
              {page.bookLinkLabel && (
                <a className="reading-book-link" href="#featured-book" onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  const book = document.getElementById('featured-book');
                  book.focus({ preventScroll: true });
                  book.scrollIntoView();
                }}>
                  {page.bookLinkLabel} <span aria-hidden="true">↓</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      <Bookshelf page={page}>{book => <ShelfDetails book={book} />}</Bookshelf>
      <div className="container">
        <ReadingMeeting key={page.meetingAt} book={page} submitContact={submitContact} />
      </div>

      <section className="section container" id="featured-book" tabIndex={-1} aria-labelledby="reading-circle-book">
        <div className={`reading-circle-selection${showCover ? ' has-cover' : ''}`}>
          {showCover && (
            <div className="reading-circle-cover">
              <img src={page.coverUrl} alt={page.coverAlt || `Cover of ${page.bookTitle}`} width="320" height="464" decoding="async" onError={() => setFailedCover(page.coverUrl)} />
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

      <div className="container rc-community">
        <ReaderVoices key={page.bookTitle} book={page} submitContact={submitContact} />
      </div>

      {page.membershipLabel && (
        <section className="section reading-circle-membership">
          <div className="container">
            <h2>Take the next step with Intellect Circle</h2>
            {membershipLink}
          </div>
        </section>
      )}
    </div>
  );
}
