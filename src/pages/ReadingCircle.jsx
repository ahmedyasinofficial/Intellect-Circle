import React from 'react';
import '../components/ReadingCircle.css';

const book = {
  title: 'Tuesdays with Morrie',
  author: 'Mitch Albom',
  cover: 'https://images4.penguinrandomhouse.com/cover/9780767905923',
  publisher: 'https://www.penguinrandomhouse.com/books/1588/tuesdays-with-morrie-by-mitch-albom/'
};

export default function ReadingCircle() {
  return (
    <div className="reading-circle">
      <section className="reading-circle-hero">
        <div className="container reading-circle-hero-inner">
          <h1>Reading Circle</h1>
          <p>Read a book together. Bring a passage, a question, or a different way of seeing it.</p>
          <a className="btn btn-outline reading-circle-hero-link" href="#first-session">Explore our first read <span aria-hidden="true">↓</span></a>
        </div>
      </section>

      <section className="container reading-circle-selection" id="first-session" aria-labelledby="first-book">
        <div className="reading-circle-cover">
          <img src={book.cover} alt={`Book cover of ${book.title} by ${book.author}`} width="320" height="464" decoding="async" />
        </div>
        <div className="reading-circle-book">
          <p className="reading-circle-kicker">First reading circle session</p>
          <h2 id="first-book">{book.title}</h2>
          <p className="reading-circle-author">by {book.author}</p>
          <p>We opened the Reading Circle with Mitch Albom’s memoir about reconnecting with his former professor, Morrie Schwartz. Their Tuesday visits turn into conversations about relationships, mortality, and what matters most in a life.</p>
          <div className="reading-circle-actions">
            <a className="btn btn-primary" href="https://www.instagram.com/intellectcircle/reels/" target="_blank" rel="noopener noreferrer">Intellect Circle on Instagram</a>
            <a href={book.publisher} target="_blank" rel="noopener noreferrer">About the book</a>
          </div>
        </div>
      </section>

      <section className="reading-circle-discussion" aria-labelledby="discussion-title">
        <div className="container">
          <h2 id="discussion-title">Questions to take into the discussion</h2>
          <ol>
            <li>What makes the Tuesday visits meaningful to both Mitch and Morrie?</li>
            <li>How does Morrie’s view of a good life differ from what Mitch values at the start of the book?</li>
            <li>Which idea from their conversations would you bring into your own life?</li>
          </ol>
        </div>
      </section>
    </div>
  );
}
