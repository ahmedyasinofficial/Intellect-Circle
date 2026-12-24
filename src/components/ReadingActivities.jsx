import React, { useEffect, useState } from 'react';
import { contributionLimits } from '../../lib/reading-circle.js';
import { scheduledSessionTime, sessionDisplayDate } from '../../lib/sessions.js';

const labels = { reflections: 'Share a reflection', quotes: 'Submit a quote', rsvp: 'RSVP' };

function Submission({ kind, book, submitContact }) {
  const [status, setStatus] = useState('');
  const rsvp = kind === 'rsvp';
  const quote = kind === 'quotes';
  async function send(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = form.get('name').trim();
    const text = form.get('text')?.trim();
    const source = form.get('source')?.trim();
    if (!name || (!rsvp && !text) || (quote && !source)) return setStatus('invalid');
    const details = rsvp ? [book.meetingTitle, book.meetingAt + ' PKT'] : [source, text];
    setStatus('sending');
    try {
      await submitContact({
        name, email: form.get('email').trim(),
        message: ['Reading Circle · ' + labels[kind], book.bookTitle, ...details].filter(Boolean).join('\n')
      });
      setStatus('sent');
    } catch {
      setStatus('error');
    }
  }
  if (status === 'sent') return <p role="status">{rsvp ? 'RSVP received. See you at the session!' : 'Thank you! Your submission is with the editors for review.'}</p>;
  return (
    <details className="rc-submit">
      <summary>{labels[kind]}</summary>
      <form onSubmit={send}>
        <label>{rsvp || quote ? 'Name' : 'Display name'}<input required className="form-input" name="name" autoComplete="name" maxLength={100} /></label>
        <label>Email (private)<input required className="form-input" name="email" type="email" autoComplete="email" maxLength={254} /></label>
        {quote && <label>Author and page or chapter<input className="form-input" name="source" required maxLength={100} /></label>}
        {!rsvp && <>
          <label>{quote ? 'Short passage' : 'What stayed with you?'}
            <textarea className="form-input" name="text" rows={4} required maxLength={contributionLimits[kind]} />
          </label>
          <p>Editors may publish {quote ? 'the quote and its source' : 'your reflection and display name'} on this page.</p>
        </>}
        <button className="btn btn-primary" disabled={status === 'sending'}>
          {status === 'sending' ? 'Sending…' : rsvp ? 'Confirm RSVP' : 'Send for review'}
        </button>
        {status === 'invalid' && <p role="alert">Please complete each field.</p>}
        {status === 'error' && <p role="alert">Couldn’t send. Your entries are still here. Please try again.</p>}
      </form>
    </details>
  );
}

export function ReadingMeeting({ book, submitContact }) {
  const start = Date.parse(book.meetingAt + ':00+05:00');
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!(start > Date.now())) return;
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= start) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [start]);
  const seconds = Math.ceil((start - now) / 1000);
  const minutes = Math.ceil(seconds / 60);
  const stamp = time => new Date(time).toISOString().replace(/[-:]/g, '').replace('.000', '');
  const calendar = seconds > 0 && new URLSearchParams({
    action: 'TEMPLATE', text: book.meetingTitle || 'Reading Circle · ' + book.bookTitle,
    dates: stamp(start) + '/' + stamp(start + Number(book.meetingMinutes) * 60000), location: book.meetingPlace,
    details: book.bookTitle
  });
  return (
    <section className="rc-panel rc-meeting">
      <h2>Upcoming reading session</h2>
      {calendar ? <>
        {book.meetingTitle && <strong>{book.meetingTitle}</strong>}
        <time dateTime={new Date(start).toISOString()}>{sessionDisplayDate(start)} · {scheduledSessionTime(start)} · {book.meetingMinutes} min</time>
        <p>{book.meetingPlace}</p>
        <strong className="rc-countdown">Starts in {minutes >= 1440 && Math.floor(minutes / 1440) + 'd '}{minutes >= 60 && Math.floor(minutes / 60) % 24 + 'h '}{minutes % 60}m</strong>
        <a className="rc-link" href={'https://calendar.google.com/calendar/render?' + calendar} target="_blank" rel="noopener noreferrer">Add to Google Calendar ↗</a>
        <Submission kind="rsvp" book={book} submitContact={submitContact} />
      </> : <>
        <p>We’ll post the next date here once it’s confirmed.</p>
        {book.joinUrl && <a className="rc-link" href={book.joinUrl} target="_blank" rel="noopener noreferrer">Get updates on WhatsApp ↗</a>}
      </>}
    </section>
  );
}

export function ReaderVoices({ book, submitContact }) {
  return (
    <div className="rc-pair">
      {['reflections', 'quotes'].map(kind => {
        const quotes = kind === 'quotes';
        if (!submitContact && !book[kind].length) return null;
        return (
          <section key={kind} className={'rc-panel rc-' + kind}>
            <h2>{quotes ? 'Quote wall' : 'Reader reflections'}</h2>
            {!book[kind].length && <p>{quotes ? 'Which line would you underline? Share a passage from this book.' : 'Did the book change your mind about something? Tell the circle in your own words.'}</p>}
            {book[kind].map(({ text, name }, index) => (
              <figure key={index}>
                <blockquote>{quotes ? '“' + text + '”' : text}</blockquote>
                <figcaption>— {name}</figcaption>
              </figure>
            ))}
            {submitContact && <Submission kind={kind} book={book} submitContact={submitContact} />}
          </section>
        );
      })}
    </div>
  );
}
