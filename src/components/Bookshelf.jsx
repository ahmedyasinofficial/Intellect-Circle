import React, { useEffect, useRef, useState } from 'react';
import './Bookshelf.css';

function Binding({ book, current }) {
  const [loadedCover, setLoadedCover] = useState('');
  return (
    <span className="shelf-binding" aria-hidden="true">
      <span className="shelf-pages" />
      <span className="shelf-head" />
      <span className="shelf-endpaper"><i>✧</i>{book.bookTitle}</span>
      <span className="shelf-leaf" />
      <span className="shelf-leaf second" />
      <span className="shelf-jacket">
        {book.coverUrl && <img src={book.coverUrl} alt=""
          style={{ visibility: loadedCover === book.coverUrl ? 'visible' : 'hidden' }}
          onLoad={() => setLoadedCover(book.coverUrl)} onError={() => setLoadedCover('')} />}
        {(!book.coverUrl || loadedCover !== book.coverUrl) && <span className="shelf-lettering">
              <svg viewBox="0 0 80 44" fill="none" stroke="currentColor">
                <path d="M12 38H68M20 38a20 20 0 0 1 40 0M29 38a11 11 0 0 1 22 0" />
                {Array.from({ length: 15 }, (_, i) => <path key={i} d="M40 14V6" transform={`rotate(${i * 12 - 84} 40 38)`} />)}
              </svg>
              <strong>{book.bookTitle}</strong>
              <small>{book.bookAuthor}</small>
            </span>}
        {current && <span className="shelf-ribbon">✦</span>}
      </span>
    </span>
  );
}

const bindings = ['var(--primary-dark)', 'var(--primary-color)', '#253650', '#514235', '#374959'];

function tiltBook(event) {
  if (event.pointerType === 'touch' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const button = event.currentTarget;
  const rect = button.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  button.style.setProperty('--yaw', (x - .5) * 16 + 'deg');
  button.style.setProperty('--pitch', (.5 - y) * 10 + 'deg');
  button.style.setProperty('--glint', x * 100 + '%');
  button.style.setProperty('--cast', (1 - x) * 18 + '%');
}

function resetTilt(event) {
  for (const prop of ['--yaw', '--pitch', '--glint', '--cast']) {
    event.currentTarget.style.removeProperty(prop);
  }
}

export default function Bookshelf({ page, children }) {
  const dialog = useRef(null);
  const [selected, setSelected] = useState(null);
  const books = [page, ...page.archive];
  const shelf = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  function openBook(button, book, index) {
    const rect = button.getBoundingClientRect();
    const modal = dialog.current;
    // Start the opening motion at the physical position of this volume.
    modal.style.setProperty('--from-x', rect.left + rect.width / 2 - window.innerWidth / 2 + 'px');
    modal.style.setProperty('--from-y', rect.top + rect.height / 2 - window.innerHeight / 2 + 'px');
    modal.style.setProperty('--width', rect.width + 'px');
    modal.style.setProperty('--cloth', bindings[index % bindings.length]);
    setSelected(book);
    modal.showModal();
    modal.querySelector('.shelf-sheet').scrollTop = 0;
  }

  function measure() {
    // A queued resize may arrive after navigation unmounts the shelf.
    if (!shelf.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = shelf.current;
    setEdges({ start: scrollLeft < 2, end: scrollLeft + clientWidth >= scrollWidth - 2 });
  }

  useEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(shelf.current);
    return () => observer.disconnect();
  }, [books.length]);

  function browse(direction) {
    const row = shelf.current;
    row.scrollBy({
      left: direction * row.clientWidth * .75,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  }
  return (
    <section className="container rc-library" aria-labelledby="shelf-title">
      <h2 id="shelf-title">Our bookshelf</h2>
      <p>Choose a book to open its discussion. Look for the gold ribbon on our current read.</p>
      {page.archive.length > 0 && page.archiveIntroduction && <p>{page.archiveIntroduction}</p>}
      <div className="shelf-scene">
        <div className="shelf-case" ref={shelf} onScroll={measure}>
          {books.map((book, i) => (
            <button key={book.id || 'current'} className="shelf-volume"
              data-selected={selected === book || undefined} style={{ '--cloth': bindings[i % bindings.length] }}
              aria-label={`Open ${book.bookTitle}${i ? '' : ', current book'}`} aria-haspopup="dialog"
              onPointerMove={tiltBook} onPointerLeave={resetTilt}
              title={book.bookTitle} onClick={event => openBook(event.currentTarget, book, i)}>
              <Binding book={book} current={!i} />
            </button>
          ))}
        </div>
      </div>
      {books.length > 1 && (
        <div className="shelf-controls">
          {!(edges.start && edges.end) && <button aria-label="Previous books" disabled={edges.start} onClick={() => browse(-1)}>←</button>}
          <span>{books.length} books on the shelf</span>
          {!(edges.start && edges.end) && <button aria-label="More books" disabled={edges.end} onClick={() => browse(1)}>→</button>}
        </div>
      )}
      <dialog className="shelf-dialog" ref={dialog} onClose={() => setSelected(null)} aria-labelledby="shelf-book-title">
        {selected && <span className="shelf-flight"><Binding book={selected} current={!selected.id} /></span>}
        <div className="shelf-sheet">
          <div className="shelf-dialog-bar">
            <strong>{selected?.id ? page.archiveTitle || 'Previous books' : 'Current book'}</strong>
            <button className="btn btn-outline" onClick={() => dialog.current.close()}>Close ×</button>
          </div>
          {selected && children(selected)}
        </div>
      </dialog>
    </section>
  );
}
