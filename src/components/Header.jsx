import React, { useState, useEffect } from 'react'
import logoImage from '../assets/logo.png'

function Header({ currentPage, navigateTo }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Glassmorphism scroll effect — adds .scrolled to strengthen blur + gold border
  useEffect(() => {
    const header = document.querySelector('.header-wrapper');
    const handleScroll = () => {
      if (!header) return;
      if (window.scrollY > 20) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll(); // run on mount
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  const handleNavClick = (page) => {
    navigateTo(page);
    setIsMobileMenuOpen(false);
  };

  return (
    <header className="header-wrapper">
      <div className="container header-container">
        <a href="/" onClick={(e) => { e.preventDefault(); handleNavClick('home'); }} className="logo-link">
          <img src={logoImage} alt="Intellect Circle Logo" className="logo-img" />
        </a>

        <nav>
          <ul id="site-navigation" className={`nav-menu ${isMobileMenuOpen ? 'open' : ''}`}>
            <li>
              <a
                href="/"
                onClick={(e) => { e.preventDefault(); handleNavClick('home'); }}
                className={`nav-link ${currentPage === 'home' ? 'active' : ''}`}
              >
                Home
              </a>
            </li>
            <li>
              <a
                href="/about"
                onClick={(e) => { e.preventDefault(); handleNavClick('about'); }}
                className={`nav-link ${currentPage === 'about' ? 'active' : ''}`}
              >
                About
              </a>
            </li>
            <li>
              <a
                href="/sessions"
                onClick={(e) => { e.preventDefault(); handleNavClick('sessions'); }}
                className={`nav-link ${currentPage === 'sessions' ? 'active' : ''}`}
              >
                Sessions
              </a>
            </li>
            <li>
              <a
                href="/reading-circle"
                onClick={(e) => { e.preventDefault(); handleNavClick('reading-circle'); }}
                className={`nav-link ${currentPage === 'reading-circle' ? 'active' : ''}`}
              >
                Reading Circle
              </a>
            </li>
            <li>
              <a
                href="/blog"
                onClick={(e) => { e.preventDefault(); handleNavClick('blog'); }}
                className={`nav-link ${currentPage === 'blog' ? 'active' : ''}`}
              >
                Blog
              </a>
            </li>
            <li>
              <a
                href="/assistant"
                onClick={(e) => { e.preventDefault(); handleNavClick('assistant'); }}
                className={`nav-link ${currentPage === 'assistant' ? 'active' : ''}`}
              >
                AI Assistant
              </a>
            </li>
            <li>
              <a
                href="/hierarchy"
                onClick={(e) => { e.preventDefault(); handleNavClick('team'); }}
                className={`nav-link ${currentPage === 'team' ? 'active' : ''}`}
              >
                Hierarchy
              </a>
            </li>
            <li>
              <a
                href="/contact"
                onClick={(e) => { e.preventDefault(); handleNavClick('contact'); }}
                className={`nav-link ${currentPage === 'contact' ? 'active' : ''}`}
              >
                Contact
              </a>
            </li>
            <li className="mobile-only-cta">
              <button
                onClick={() => handleNavClick('apply')}
                className="btn btn-accent"
                style={{ width: '100%' }}
              >
                Join Your Circle
              </button>
            </li>
          </ul>
        </nav>

        <div className="header-actions" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <button
            onClick={() => handleNavClick('apply')}
            className="btn btn-accent desktop-only-cta"
          >
            Join Your Circle
          </button>
          
          <button
            onClick={toggleMobileMenu}
            className={`mobile-toggle ${isMobileMenuOpen ? 'open' : ''}`}
            aria-label="Toggle navigation menu"
            aria-expanded={isMobileMenuOpen}
            aria-controls="site-navigation"
          >
            <span></span>
            <span></span>
            <span></span>
          </button>
        </div>
      </div>
    </header>
  );
}

export default Header;
