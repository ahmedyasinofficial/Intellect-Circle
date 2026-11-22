const fs = require('fs');
const path = require('path');

// 1. Read the high-resolution logo and convert to base64
const logoPath = path.join(__dirname, '..', 'src', 'assets', 'logo.png');
let logoBase64 = '';
if (fs.existsSync(logoPath)) {
  const logoBuffer = fs.readFileSync(logoPath);
  logoBase64 = `data:image/png;base64,${logoBuffer.toString('base64')}`;
}

const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Intellect Circle — Core Team Orientation 2026</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,400&display=swap" rel="stylesheet">
  
  <style>
    :root {
      --bg-color: #FAF9F6;
      --bg-gradient: radial-gradient(circle at 18% 20%, rgba(201, 168, 76, 0.08) 0%, transparent 45%),
                         radial-gradient(circle at 82% 78%, rgba(201, 168, 76, 0.06) 0%, transparent 45%),
                         #FAF9F6;
      --text-color: #2D3748;
      --text-muted: #64748B;
      --primary-color: #4A5568;
      --primary-dark: #1A202C;
      --accent-color: #C9A84C;
      --accent-hover: #B3923B;
      --accent-light: #FAF7F0;
      --accent-gold-glow: rgba(201, 168, 76, 0.18);
      --white: #FFFFFF;
      --border-color: #E2E8F0;
      --border-gold: rgba(201, 168, 76, 0.24);
      --card-bg: rgba(255, 255, 255, 0.88);
      --font-serif: 'Playfair Display', Georgia, serif;
      --font-sans: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      --shadow-sm: 0 2px 8px rgba(0, 0, 0, 0.04);
      --shadow-card: 0 12px 32px -4px rgba(28, 25, 23, 0.06), 0 4px 12px -2px rgba(201, 168, 76, 0.08);
      --shadow-gold: 0 8px 30px -4px rgba(201, 168, 76, 0.28);
      --ease-smooth: cubic-bezier(0.16, 1, 0.3, 1);
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      background-color: #111418;
      color: var(--text-color);
      font-family: var(--font-sans);
      overflow: hidden;
      width: 100vw;
      height: 100vh;
      display: flex;
      justify-content: center;
      align-items: center;
      user-select: none;
      -webkit-font-smoothing: antialiased;
    }

    /* Ambient background canvas glow for entire viewport */
    .viewport-glow {
      position: fixed;
      inset: 0;
      pointer-events: none;
      background: radial-gradient(circle at 50% 50%, rgba(201, 168, 76, 0.05) 0%, transparent 70%);
      z-index: 0;
    }

    /* 16:9 Aspect Ratio Master Slide Deck Container */
    .deck-container {
      position: relative;
      width: 100vw;
      height: 100vh;
      max-width: calc(100vh * 16 / 9);
      max-height: calc(100vw * 9 / 16);
      aspect-ratio: 16 / 9;
      background: var(--bg-gradient);
      box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.08);
      overflow: hidden;
      border-radius: 12px;
      z-index: 1;
    }

    /* Ambient animated orbs inside slide deck */
    .deck-orb {
      position: absolute;
      border-radius: 50%;
      filter: blur(80px);
      pointer-events: none;
      opacity: 0.65;
      animation: floatOrb 18s ease-in-out infinite alternate;
      z-index: 0;
    }
    .deck-orb-1 {
      width: 380px;
      height: 380px;
      background: rgba(201, 168, 76, 0.12);
      top: -100px;
      right: -80px;
    }
    .deck-orb-2 {
      width: 320px;
      height: 320px;
      background: rgba(201, 168, 76, 0.08);
      bottom: -80px;
      left: -60px;
      animation-delay: -9s;
    }

    @keyframes floatOrb {
      0% { transform: translate(0, 0) scale(1); }
      50% { transform: translate(-30px, 40px) scale(1.08); }
      100% { transform: translate(25px, -30px) scale(0.95); }
    }

    /* Slide Base Architecture */
    .slide {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      padding: 50px 70px 75px 70px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      transition: opacity 0.5s var(--ease-smooth), transform 0.5s var(--ease-smooth);
      transform: scale(0.97) translateY(12px);
      z-index: 1;
    }

    .slide.active {
      opacity: 1;
      visibility: visible;
      pointer-events: auto;
      transform: scale(1) translateY(0);
      z-index: 2;
    }

    .slide-inner {
      width: 100%;
      max-width: 1180px;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: center;
      position: relative;
      z-index: 2;
    }

    /* Common Components & Badges */
    .pill-badge {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 5px 14px;
      background: var(--accent-light);
      border: 1px solid var(--border-gold);
      border-radius: 9999px;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--accent-hover);
      margin-bottom: 14px;
      width: fit-content;
    }

    .pill-badge::before {
      content: '';
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--accent-color);
      box-shadow: 0 0 8px var(--accent-color);
    }

    .slide-header {
      margin-bottom: 24px;
    }

    .slide-header.centered {
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    .slide-title {
      font-family: var(--font-serif);
      font-size: clamp(2rem, 3.2vw, 2.75rem);
      font-weight: 600;
      color: var(--primary-dark);
      line-height: 1.18;
      letter-spacing: -0.01em;
    }

    .slide-title-gold {
      background: linear-gradient(135deg, #A8862F 0%, #C9A84C 50%, #D8BE6E 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .slide-subtitle {
      font-size: clamp(0.95rem, 1.35vw, 1.15rem);
      color: var(--text-muted);
      margin-top: 8px;
      font-weight: 400;
      max-width: 780px;
      line-height: 1.5;
    }

    /* Reusable Card Styles */
    .ic-card {
      background: var(--card-bg);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid var(--border-gold);
      border-radius: 14px;
      padding: 22px 24px;
      box-shadow: var(--shadow-card);
      transition: transform 0.3s var(--ease-smooth), box-shadow 0.3s var(--ease-smooth), border-color 0.3s var(--ease-smooth);
    }

    .ic-card:hover {
      transform: translateY(-3px);
      box-shadow: 0 16px 36px -4px rgba(28, 25, 23, 0.08), 0 6px 16px -2px rgba(201, 168, 76, 0.14);
      border-color: rgba(201, 168, 76, 0.45);
    }

    /* Staggered Animations */
    .active .anim-1 { animation: slideInUp 0.5s var(--ease-smooth) 0.08s both; }
    .active .anim-2 { animation: slideInUp 0.5s var(--ease-smooth) 0.16s both; }
    .active .anim-3 { animation: slideInUp 0.5s var(--ease-smooth) 0.24s both; }
    .active .anim-4 { animation: slideInUp 0.5s var(--ease-smooth) 0.32s both; }
    .active .anim-5 { animation: slideInUp 0.5s var(--ease-smooth) 0.40s both; }
    .active .anim-6 { animation: slideInUp 0.5s var(--ease-smooth) 0.48s both; }
    .active .anim-7 { animation: slideInUp 0.5s var(--ease-smooth) 0.56s both; }

    @keyframes slideInUp {
      from {
        opacity: 0;
        transform: translateY(16px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    /* ====================================================================
       SLIDE-SPECIFIC DESIGNS
       ==================================================================== */

    /* Slide 1: Welcome */
    .slide-1-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
    }

    .hero-logo-box {
      width: 110px;
      height: 110px;
      border-radius: 50%;
      background: #FFFFFF;
      padding: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 12px 36px rgba(201, 168, 76, 0.22), 0 0 0 1px rgba(201, 168, 76, 0.3);
      margin-bottom: 22px;
      position: relative;
    }

    .hero-logo-box::after {
      content: '';
      position: absolute;
      inset: -6px;
      border-radius: 50%;
      border: 1px dashed rgba(201, 168, 76, 0.45);
      animation: rotateSlow 30s linear infinite;
    }

    @keyframes rotateSlow {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    .hero-logo-img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      border-radius: 50%;
    }

    .hero-main-title {
      font-family: var(--font-serif);
      font-size: clamp(2.4rem, 4.4vw, 3.8rem);
      font-weight: 700;
      letter-spacing: 0.04em;
      color: var(--primary-dark);
      margin-bottom: 6px;
    }

    .hero-tagline {
      font-family: var(--font-serif);
      font-style: italic;
      font-size: clamp(1.15rem, 1.8vw, 1.45rem);
      color: var(--accent-hover);
      margin-top: 12px;
      margin-bottom: 22px;
    }

    .welcome-banner {
      background: linear-gradient(135deg, rgba(201, 168, 76, 0.12) 0%, rgba(201, 168, 76, 0.04) 100%);
      border: 1px solid var(--border-gold);
      border-radius: 9999px;
      padding: 10px 28px;
      font-size: 1rem;
      font-weight: 600;
      color: var(--primary-dark);
      display: inline-flex;
      align-items: center;
      gap: 10px;
    }

    /* Slide 2: What is Intellect Circle */
    .grid-2x2 {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 18px;
      margin-top: 10px;
    }

    .feature-card {
      display: flex;
      align-items: flex-start;
      gap: 16px;
    }

    .feature-icon-badge {
      width: 44px;
      height: 44px;
      border-radius: 10px;
      background: var(--accent-light);
      border: 1px solid var(--border-gold);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: var(--accent-hover);
    }

    .feature-card h4 {
      font-family: var(--font-serif);
      font-size: 1.12rem;
      font-weight: 600;
      color: var(--primary-dark);
      margin-bottom: 4px;
    }

    .feature-card p {
      font-size: 0.9rem;
      color: var(--text-muted);
      line-height: 1.45;
    }

    /* Slide 3: Vision & Philosophy */
    .triptych-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 20px;
      margin-top: 14px;
    }

    .triptych-card {
      text-align: center;
      padding: 30px 22px;
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    .triptych-number {
      font-family: var(--font-serif);
      font-size: 0.85rem;
      font-weight: 700;
      color: var(--accent-hover);
      letter-spacing: 0.15em;
      text-transform: uppercase;
      margin-bottom: 12px;
    }

    .triptych-title {
      font-family: var(--font-serif);
      font-size: 1.6rem;
      font-weight: 700;
      color: var(--primary-dark);
      letter-spacing: 0.04em;
      margin-bottom: 16px;
    }

    .triptych-card ul {
      list-style: none;
      text-align: left;
      font-size: 0.88rem;
      color: var(--text-color);
      line-height: 1.5;
    }

    .triptych-card li {
      position: relative;
      padding-left: 18px;
      margin-bottom: 10px;
    }

    .triptych-card li::before {
      content: '✦';
      position: absolute;
      left: 0;
      color: var(--accent-color);
      font-size: 0.75rem;
      top: 1px;
    }

    /* Slide 4: Journey So Far */
    .stats-row {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      margin-bottom: 22px;
    }

    .stat-box {
      text-align: center;
      padding: 18px 12px;
      background: #FFFFFF;
    }

    .stat-number {
      font-family: var(--font-serif);
      font-size: clamp(2.2rem, 3.2vw, 2.9rem);
      font-weight: 700;
      color: var(--accent-hover);
      line-height: 1;
      margin-bottom: 6px;
    }

    .stat-label {
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    .journey-tags-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 12px;
    }

    .journey-pill {
      background: var(--card-bg);
      border: 1px solid var(--border-gold);
      border-radius: 12px;
      padding: 14px 10px;
      text-align: center;
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--primary-dark);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }

    /* Slide 5: What Do We Want to Build */
    .grid-3x2 {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
    }

    .build-card {
      padding: 18px 20px;
      display: flex;
      align-items: flex-start;
      gap: 14px;
    }

    .build-card h4 {
      font-family: var(--font-serif);
      font-size: 1.05rem;
      font-weight: 600;
      color: var(--primary-dark);
      margin-bottom: 4px;
    }

    .build-card p {
      font-size: 0.82rem;
      color: var(--text-muted);
      line-height: 1.4;
    }

    /* Slide 6: Organisational Structure */
    .org-chart-wrapper {
      display: flex;
      flex-direction: column;
      gap: 16px;
      align-items: center;
      width: 100%;
    }

    .org-tier-leadership {
      width: 100%;
      max-width: 600px;
      background: linear-gradient(135deg, #FAF7F0 0%, #FFFFFF 100%);
      border: 1px solid var(--border-gold);
      border-radius: 14px;
      padding: 14px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: var(--shadow-sm);
    }

    .org-tier-leadership .role-group {
      display: flex;
      gap: 24px;
    }

    .role-badge {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 600;
      font-size: 0.95rem;
      color: var(--primary-dark);
    }

    .role-badge svg {
      color: var(--accent-hover);
    }

    .org-tier-core {
      width: 100%;
      max-width: 820px;
      background: #FFFFFF;
      border: 1px solid var(--border-gold);
      border-radius: 12px;
      padding: 14px 22px;
      text-align: center;
      box-shadow: var(--shadow-sm);
    }

    .org-tier-core h4 {
      font-family: var(--font-serif);
      font-size: 1.05rem;
      color: var(--accent-hover);
      margin-bottom: 4px;
    }

    .org-tier-core p {
      font-size: 0.84rem;
      color: var(--text-muted);
    }

    .org-working-teams-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 10px;
      width: 100%;
    }

    .team-badge-box {
      background: var(--card-bg);
      border: 1px solid var(--border-color);
      border-radius: 10px;
      padding: 12px 6px;
      text-align: center;
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--primary-dark);
      transition: all 0.2s ease;
    }

    .team-badge-box:hover {
      border-color: var(--accent-color);
      background: #FFFFFF;
      transform: translateY(-2px);
    }

    /* Slide 7: Teams & Responsibilities */
    .teams-grid-6 {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 14px;
      margin-bottom: 14px;
    }

    .team-resp-card {
      padding: 14px 18px;
      background: #FFFFFF;
    }

    .team-resp-card h4 {
      font-family: var(--font-serif);
      font-size: 0.98rem;
      color: var(--primary-dark);
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
      padding-bottom: 6px;
      border-bottom: 1px solid #F1F5F9;
    }

    .team-resp-card h4 .team-num {
      color: var(--accent-hover);
      font-size: 0.8rem;
      font-family: var(--font-sans);
    }

    .team-resp-card ul {
      list-style: none;
      font-size: 0.77rem;
      color: var(--text-muted);
      line-height: 1.45;
    }

    .team-resp-card li {
      position: relative;
      padding-left: 12px;
      margin-bottom: 4px;
    }

    .team-resp-card li::before {
      content: '•';
      position: absolute;
      left: 0;
      color: var(--accent-color);
      font-weight: bold;
    }

    .core-team-ribbon {
      background: linear-gradient(135deg, #FAF7F0 0%, #FFFFFF 100%);
      border: 1px solid var(--border-gold);
      border-radius: 10px;
      padding: 10px 18px;
      display: flex;
      align-items: center;
      gap: 14px;
      font-size: 0.8rem;
      color: var(--text-color);
    }

    .core-team-ribbon strong {
      color: var(--accent-hover);
      font-family: var(--font-serif);
      font-size: 0.95rem;
      white-space: nowrap;
    }

    /* Slide 8: What Will You Gain */
    .gains-grid-4 {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 18px;
    }

    .gain-card {
      padding: 20px 22px;
    }

    .gain-card h4 {
      font-family: var(--font-serif);
      font-size: 1.15rem;
      font-weight: 600;
      color: var(--primary-dark);
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 10px;
    }

    .gain-card ul {
      list-style: none;
      font-size: 0.85rem;
      color: var(--text-muted);
      line-height: 1.5;
    }

    .gain-card li {
      position: relative;
      padding-left: 16px;
      margin-bottom: 6px;
    }

    .gain-card li::before {
      content: '✓';
      position: absolute;
      left: 0;
      color: var(--accent-color);
      font-weight: bold;
      font-size: 0.8rem;
    }

    /* Slide 9: Our Working Principles */
    .principles-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 14px;
    }

    .principle-card {
      padding: 18px;
      text-align: left;
      background: #FFFFFF;
    }

    .principle-card.wide-principle {
      grid-column: span 2;
    }

    .principle-card h4 {
      font-family: var(--font-serif);
      font-size: 1.05rem;
      font-weight: 600;
      color: var(--accent-hover);
      margin-bottom: 4px;
    }

    .principle-card p {
      font-size: 0.82rem;
      color: var(--text-muted);
      line-height: 1.4;
    }

    /* Slide 10: How We Work Together */
    .work-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 14px;
      margin-bottom: 20px;
    }

    .work-item-card {
      padding: 18px;
      background: #FFFFFF;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    .work-icon-circle {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: var(--accent-light);
      border: 1px solid var(--border-gold);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--accent-hover);
      margin-bottom: 10px;
    }

    .work-item-card h4 {
      font-family: var(--font-serif);
      font-size: 0.96rem;
      color: var(--primary-dark);
      margin-bottom: 4px;
    }

    .work-item-card p {
      font-size: 0.78rem;
      color: var(--text-muted);
      line-height: 1.35;
    }

    .golden-banner {
      background: linear-gradient(135deg, rgba(201, 168, 76, 0.16) 0%, rgba(201, 168, 76, 0.05) 100%);
      border: 1px solid var(--border-gold);
      border-radius: 12px;
      padding: 16px 24px;
      text-align: center;
      box-shadow: var(--shadow-sm);
    }

    .golden-banner p {
      font-family: var(--font-serif);
      font-size: 1.08rem;
      font-style: italic;
      color: var(--primary-dark);
      font-weight: 600;
    }

    /* Slide 11: Priorities */
    .priorities-table-card {
      background: #FFFFFF;
      border: 1px solid var(--border-gold);
      border-radius: 14px;
      overflow: hidden;
      box-shadow: var(--shadow-card);
    }

    .priority-row {
      display: grid;
      grid-template-columns: 200px 1fr;
      padding: 11px 22px;
      border-bottom: 1px solid #F1F5F9;
      align-items: center;
      font-size: 0.85rem;
    }

    .priority-row:last-child {
      border-bottom: none;
    }

    .priority-row:nth-child(even) {
      background: #FAF9F6;
    }

    .priority-team {
      font-weight: 700;
      color: var(--accent-hover);
      font-family: var(--font-serif);
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .priority-task {
      color: var(--text-color);
    }

    /* Slide 12: Build Something Meaningful */
    .slide-12-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
    }

    .motto-banner {
      font-family: var(--font-serif);
      font-size: clamp(2.2rem, 3.8vw, 3.2rem);
      font-weight: 700;
      color: var(--primary-dark);
      line-height: 1.25;
      margin-bottom: 12px;
    }

    .motto-gold {
      display: block;
      color: var(--accent-hover);
      font-size: clamp(1.4rem, 2.2vw, 1.85rem);
      font-style: italic;
      margin-top: 6px;
      font-weight: 500;
    }

    .vision-pill-line {
      display: inline-flex;
      gap: 16px;
      align-items: center;
      margin: 20px 0;
      font-size: 0.95rem;
      color: var(--text-muted);
      font-weight: 500;
    }

    .vision-pill-line span {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .journey-btn-callout {
      margin-top: 10px;
      background: var(--accent-light);
      border: 1px solid var(--border-gold);
      border-radius: 9999px;
      padding: 12px 32px;
      font-size: 1.05rem;
      font-weight: 600;
      color: var(--accent-hover);
      box-shadow: var(--shadow-sm);
    }

    /* Slide 13: Closing Activities (Minimal, Centered, Nothing Else) */
    .slide-13-wrapper {
      display: flex;
      justify-content: center;
      align-items: center;
      width: 100%;
      height: 100%;
    }

    .center-activities-card {
      width: 100%;
      max-width: 640px;
      background: #FFFFFF;
      border: 1px solid var(--border-gold);
      border-radius: 20px;
      padding: 40px 48px;
      box-shadow: 0 20px 45px -10px rgba(28, 25, 23, 0.08), 0 8px 24px -4px rgba(201, 168, 76, 0.16);
      text-align: center;
      position: relative;
    }

    .center-activities-card::before {
      content: '✦';
      position: absolute;
      top: 18px;
      left: 50%;
      transform: translateX(-50%);
      color: var(--accent-color);
      font-size: 1rem;
    }

    .activity-item {
      padding: 18px 0;
    }

    .activity-item:first-of-type {
      border-bottom: 1px solid #F1F5F9;
      margin-bottom: 4px;
    }

    .activity-title {
      font-family: var(--font-serif);
      font-size: 1.35rem;
      font-weight: 600;
      color: var(--primary-dark);
      margin-bottom: 6px;
    }

    .activity-desc {
      font-size: 0.95rem;
      color: var(--text-muted);
      line-height: 1.45;
    }

    /* ====================================================================
       NAVIGATION CONTROLS & HUD
       ==================================================================== */
    .top-progress-bar {
      position: absolute;
      top: 0;
      left: 0;
      height: 3px;
      background: linear-gradient(90deg, #A8862F, #C9A84C, #E6CA65);
      width: 8%;
      transition: width 0.35s ease;
      z-index: 100;
    }

    .nav-hud {
      position: absolute;
      bottom: 16px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      gap: 12px;
      background: rgba(255, 255, 255, 0.9);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      padding: 6px 14px;
      border-radius: 9999px;
      border: 1px solid var(--border-gold);
      box-shadow: var(--shadow-card);
      z-index: 90;
    }

    .nav-btn {
      background: transparent;
      border: none;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--primary-dark);
      cursor: pointer;
      font-size: 14px;
      transition: background 0.2s, color 0.2s;
    }

    .nav-btn:hover {
      background: var(--accent-light);
      color: var(--accent-hover);
    }

    .nav-counter {
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--text-muted);
      min-width: 65px;
      text-align: center;
    }

    .hud-actions {
      display: flex;
      align-items: center;
      gap: 4px;
      border-left: 1px solid var(--border-color);
      padding-left: 8px;
      margin-left: 4px;
    }

    .hud-action-btn {
      background: transparent;
      border: none;
      padding: 4px 8px;
      border-radius: 6px;
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--text-muted);
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 4px;
      transition: all 0.2s;
    }

    .hud-action-btn:hover {
      background: var(--accent-light);
      color: var(--accent-hover);
    }

    /* Slide Overview Modal (Grid of all slides) */
    .overview-modal {
      position: fixed;
      inset: 0;
      background: rgba(17, 20, 24, 0.85);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      z-index: 200;
      display: flex;
      flex-direction: column;
      padding: 30px 40px;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.3s ease;
    }

    .overview-modal.open {
      opacity: 1;
      pointer-events: auto;
    }

    .overview-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      color: #FFFFFF;
      margin-bottom: 20px;
    }

    .overview-header h3 {
      font-family: var(--font-serif);
      font-size: 1.4rem;
      color: var(--accent-color);
    }

    .overview-close-btn {
      background: rgba(255, 255, 255, 0.1);
      border: none;
      color: #FFF;
      padding: 6px 14px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 0.85rem;
    }

    .overview-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 16px;
      overflow-y: auto;
      padding-bottom: 20px;
    }

    .overview-thumb {
      background: #FAF9F6;
      border: 2px solid transparent;
      border-radius: 8px;
      padding: 12px;
      cursor: pointer;
      aspect-ratio: 16 / 9;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      text-align: center;
      transition: transform 0.2s, border-color 0.2s;
    }

    .overview-thumb:hover, .overview-thumb.active-thumb {
      border-color: var(--accent-color);
      transform: scale(1.03);
    }

    .overview-thumb .thumb-num {
      font-size: 0.7rem;
      font-weight: 700;
      color: var(--accent-hover);
      text-transform: uppercase;
      margin-bottom: 4px;
    }

    .overview-thumb .thumb-title {
      font-family: var(--font-serif);
      font-size: 0.85rem;
      color: var(--primary-dark);
      font-weight: 600;
      line-height: 1.2;
    }

    /* Print / PDF Export Styles */
    @media print {
      body {
        background: #FFF !important;
        overflow: visible !important;
      }
      .viewport-glow, .deck-orb, .nav-hud, .top-progress-bar, .overview-modal {
        display: none !important;
      }
      .deck-container {
        width: 100% !important;
        height: auto !important;
        max-width: none !important;
        max-height: none !important;
        aspect-ratio: auto !important;
        box-shadow: none !important;
        border-radius: 0 !important;
        background: transparent !important;
        overflow: visible !important;
      }
      .slide {
        position: relative !important;
        inset: auto !important;
        opacity: 1 !important;
        visibility: visible !important;
        transform: none !important;
        page-break-after: always !important;
        break-after: page !important;
        height: 100vh !important;
        padding: 40px !important;
      }
    }

    /* Responsive Adjustments for Smaller Screens */
    @media (max-width: 900px) {
      .deck-container {
        width: 100vw;
        height: 100vh;
        max-width: none;
        max-height: none;
        border-radius: 0;
      }
      .slide {
        padding: 30px 20px 65px 20px;
      }
      .grid-2x2, .triptych-grid, .grid-3x2, .teams-grid-6, .gains-grid-4, .principles-grid, .work-grid {
        grid-template-columns: 1fr;
        gap: 10px;
      }
      .org-working-teams-grid {
        grid-template-columns: repeat(3, 1fr);
      }
      .stats-row {
        grid-template-columns: repeat(2, 1fr);
      }
      .journey-tags-grid {
        grid-template-columns: repeat(2, 1fr);
      }
    }
  </style>
</head>
<body>

  <!-- Ambient Glow in Viewport -->
  <div class="viewport-glow"></div>

  <!-- Master Presentation Container (16:9 on Desktop) -->
  <div class="deck-container" id="deckContainer">
    <div class="top-progress-bar" id="progressBar"></div>
    <div class="deck-orb deck-orb-1"></div>
    <div class="deck-orb deck-orb-2"></div>

    <!-- ==========================================
         SLIDE 1: WELCOME
         ========================================== -->
    <section class="slide active" data-title="Welcome">
      <div class="slide-inner slide-1-content">
        <div class="hero-logo-box anim-1">
          <img src="${logoBase64}" alt="Intellect Circle Logo" class="hero-logo-img">
        </div>
        <div class="pill-badge anim-2">Core Team Orientation 2026</div>
        <h1 class="hero-main-title anim-3">INTELLECT CIRCLE</h1>
        <p class="hero-tagline anim-4">Beyond Information: Think. Understand. Contribute.</p>
        <div class="welcome-banner anim-5">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
            <circle cx="12" cy="7" r="4"></circle>
          </svg>
          Welcome to the team!
        </div>
      </div>
    </section>

    <!-- ==========================================
         SLIDE 2: WHAT IS INTELLECT CIRCLE
         ========================================== -->
    <section class="slide" data-title="What is Intellect Circle?">
      <div class="slide-inner">
        <div class="slide-header anim-1">
          <div class="pill-badge">About Us</div>
          <h2 class="slide-title">What is Intellect Circle?</h2>
          <p class="slide-subtitle">A community built around ideas, curiosity, and meaningful contribution.</p>
        </div>
        <div class="grid-2x2">
          <div class="ic-card feature-card anim-2">
            <div class="feature-icon-badge">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            </div>
            <div>
              <h4>Youth Collaboration</h4>
              <p>A vibrant platform for young minds to connect, collaborate, and exchange visionary perspectives.</p>
            </div>
          </div>
          <div class="ic-card feature-card anim-3">
            <div class="feature-icon-badge">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>
            </div>
            <div>
              <h4>Knowledge Sharing</h4>
              <p>A safe, intellectually stimulating space for open dialogue, constructive inquiry, and deep discussions.</p>
            </div>
          </div>
          <div class="ic-card feature-card anim-4">
            <div class="feature-icon-badge">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
            </div>
            <div>
              <h4>Diverse Perspectives</h4>
              <p>An opportunity to explore varied academic disciplines, philosophies, and global worldviews.</p>
            </div>
          </div>
          <div class="ic-card feature-card anim-5">
            <div class="feature-icon-badge">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
            </div>
            <div>
              <h4>Ideas into Action</h4>
              <p>A launchpad where curiosity transforms into tangible, positive community contribution.</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ==========================================
         SLIDE 3: VISION & PHILOSOPHY
         ========================================== -->
    <section class="slide" data-title="Vision & Philosophy">
      <div class="slide-inner">
        <div class="slide-header centered anim-1">
          <div class="pill-badge">Foundational Creed</div>
          <h2 class="slide-title">Beyond Information</h2>
          <p class="slide-subtitle">Think. Understand. Contribute.</p>
        </div>
        <div class="triptych-grid">
          <div class="ic-card triptych-card anim-2">
            <div class="triptych-number">Phase 01</div>
            <h3 class="triptych-title">THINK</h3>
            <ul>
              <li>Develop independent & critical thinking capabilities.</li>
              <li>Question received ideas and explore creative possibilities.</li>
              <li>Build intellectual confidence and clarity.</li>
            </ul>
          </div>
          <div class="ic-card triptych-card anim-3" style="border-color: rgba(201, 168, 76, 0.45); background: linear-gradient(180deg, #FFFFFF 0%, #FAF7F0 100%);">
            <div class="triptych-number">Phase 02</div>
            <h3 class="triptych-title" style="color: var(--accent-hover);">UNDERSTAND</h3>
            <ul>
              <li>Explore nuanced viewpoints across multiple disciplines.</li>
              <li>Learn with depth to better understand the world around us.</li>
              <li>Cultivate empathy, nuance, and intellectual humility.</li>
            </ul>
          </div>
          <div class="ic-card triptych-card anim-4">
            <div class="triptych-number">Phase 03</div>
            <h3 class="triptych-title">CONTRIBUTE</h3>
            <ul>
              <li>Turn acquired knowledge into positive, practical action.</li>
              <li>Create tangible opportunities for community betterment.</li>
              <li>Leave a measurable, lasting impact on youth culture.</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- ==========================================
         SLIDE 4: OUR JOURNEY SO FAR
         ========================================== -->
    <section class="slide" data-title="Our Journey So Far">
      <div class="slide-inner">
        <div class="slide-header anim-1">
          <div class="pill-badge">Milestones</div>
          <h2 class="slide-title">Our Journey So Far</h2>
          <p class="slide-subtitle">A growing community, built through shared learning and grassroots passion.</p>
        </div>
        <div class="stats-row anim-2">
          <div class="ic-card stat-box">
            <div class="stat-number">90+</div>
            <div class="stat-label">Active Members</div>
          </div>
          <div class="ic-card stat-box">
            <div class="stat-number">19</div>
            <div class="stat-label">Sessions Held</div>
          </div>
          <div class="ic-card stat-box">
            <div class="stat-number">14+</div>
            <div class="stat-label">Topics Explored</div>
          </div>
          <div class="ic-card stat-box">
            <div class="stat-number">4</div>
            <div class="stat-label">Cities Reached</div>
          </div>
        </div>
        <div class="journey-tags-grid anim-3">
          <div class="journey-pill">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-hover)" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
            <span>Knowledge-Sharing</span>
          </div>
          <div class="journey-pill">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-hover)" stroke-width="2"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
            <span>Guest Speakers</span>
          </div>
          <div class="journey-pill">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-hover)" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
            <span>Deep Discussions</span>
          </div>
          <div class="journey-pill">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-hover)" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path></svg>
            <span>Community Circles</span>
          </div>
          <div class="journey-pill">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-hover)" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
            <span>Collaborative Growth</span>
          </div>
        </div>
      </div>
    </section>

    <!-- ==========================================
         SLIDE 5: WHAT DO WE WANT TO BUILD
         ========================================== -->
    <section class="slide" data-title="What Do We Want to Build?">
      <div class="slide-inner">
        <div class="slide-header anim-1">
          <div class="pill-badge">Initiatives</div>
          <h2 class="slide-title">What Do We Want to Build?</h2>
          <p class="slide-subtitle">Our core areas of activity and shared growth:</p>
        </div>
        <div class="grid-3x2">
          <div class="ic-card build-card anim-2">
            <span style="color: var(--accent-hover); font-weight: 700;">01</span>
            <div>
              <h4>Knowledge-Sharing Sessions</h4>
              <p>Member-led and expert-curated sessions covering science, philosophy, and society.</p>
            </div>
          </div>
          <div class="ic-card build-card anim-3">
            <span style="color: var(--accent-hover); font-weight: 700;">02</span>
            <div>
              <h4>Guest Speaker Dialogues</h4>
              <p>Direct conversations with prominent researchers, professionals, and thought leaders.</p>
            </div>
          </div>
          <div class="ic-card build-card anim-4">
            <span style="color: var(--accent-hover); font-weight: 700;">03</span>
            <div>
              <h4>Reading Circle</h4>
              <p>Regular book selection, critical analyses, and building consistent reading habits.</p>
            </div>
          </div>
          <div class="ic-card build-card anim-5">
            <span style="color: var(--accent-hover); font-weight: 700;">04</span>
            <div>
              <h4>Workshops & Learning</h4>
              <p>Practical skill-building, writing labs, and collaborative team activities.</p>
            </div>
          </div>
          <div class="ic-card build-card anim-6">
            <span style="color: var(--accent-hover); font-weight: 700;">05</span>
            <div>
              <h4>Debates & Inquiries</h4>
              <p>Structured intellectual debates exploring multi-dimensional global questions.</p>
            </div>
          </div>
          <div class="ic-card build-card anim-7">
            <span style="color: var(--accent-hover); font-weight: 700;">06</span>
            <div>
              <h4>Youth Innovation Projects</h4>
              <p>Real-world collaborative projects empowering youth to turn ideas into action.</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ==========================================
         SLIDE 6: ORGANISATIONAL STRUCTURE
         ========================================== -->
    <section class="slide" data-title="Organisational Structure">
      <div class="slide-inner">
        <div class="slide-header centered anim-1">
          <div class="pill-badge">Framework</div>
          <h2 class="slide-title">Our Organisational Structure</h2>
          <p class="slide-subtitle">A coordinated structure designed for leadership, synergy, and seamless execution.</p>
        </div>
        <div class="org-chart-wrapper">
          <!-- Tier 1: Leadership -->
          <div class="org-tier-leadership anim-2">
            <span style="font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.1em; color: var(--accent-hover); font-weight: 700;">Tier 1: Leadership</span>
            <div class="role-group">
              <div class="role-badge">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><polyline points="17 11 19 13 23 9"></polyline></svg>
                President
              </div>
              <div class="role-badge">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><polyline points="17 11 19 13 23 9"></polyline></svg>
                Vice President
              </div>
            </div>
          </div>

          <!-- Tier 2: Core Team -->
          <div class="org-tier-core anim-3">
            <h4>Tier 2: The Core Team</h4>
            <p>Overall coordination, strategic direction, and synchronizing efforts across all working teams.</p>
          </div>

          <!-- Tier 3: Working Teams -->
          <div class="org-working-teams-grid anim-4">
            <div class="team-badge-box">1. Curation Team</div>
            <div class="team-badge-box">2. Management Team</div>
            <div class="team-badge-box">3. Content Writers</div>
            <div class="team-badge-box">4. Media Team</div>
            <div class="team-badge-box">5. Social Media</div>
            <div class="team-badge-box">6. Reading Circle</div>
          </div>
        </div>
      </div>
    </section>

    <!-- ==========================================
         SLIDE 7: TEAMS & RESPONSIBILITIES
         ========================================== -->
    <section class="slide" data-title="Teams & Responsibilities">
      <div class="slide-inner">
        <div class="slide-header anim-1" style="margin-bottom: 14px;">
          <div class="pill-badge">Roles</div>
          <h2 class="slide-title">Teams and Their Responsibilities</h2>
        </div>
        <div class="teams-grid-6">
          <div class="ic-card team-resp-card anim-2">
            <h4><span class="team-num">01</span> Curation Team</h4>
            <ul>
              <li>Research speakers and scholarly topics.</li>
              <li>Coordinate invitations & prepare sessions.</li>
            </ul>
          </div>
          <div class="ic-card team-resp-card anim-2">
            <h4><span class="team-num">02</span> Management Team</h4>
            <ul>
              <li>Physical & digital event logistics.</li>
              <li>Ensure smooth, on-time session operations.</li>
            </ul>
          </div>
          <div class="ic-card team-resp-card anim-3">
            <h4><span class="team-num">03</span> Content Writers</h4>
            <ul>
              <li>Draft engaging captions & promotional copy.</li>
              <li>Write articles, recaps & announcements.</li>
            </ul>
          </div>
          <div class="ic-card team-resp-card anim-3">
            <h4><span class="team-num">04</span> Media Team</h4>
            <ul>
              <li>Design flyers, banners & presentation assets.</li>
              <li>Maintain visual consistency & brand identity.</li>
            </ul>
          </div>
          <div class="ic-card team-resp-card anim-4">
            <h4><span class="team-num">05</span> Social Media Team</h4>
            <ul>
              <li>Manage digital channels & publish timely updates.</li>
              <li>Drive audience engagement & expand reach.</li>
            </ul>
          </div>
          <div class="ic-card team-resp-card anim-4">
            <h4><span class="team-num">06</span> Reading Circle</h4>
            <ul>
              <li>Select impactful books & design schedules.</li>
              <li>Host interactive book discussions & clubs.</li>
            </ul>
          </div>
        </div>
        <div class="core-team-ribbon anim-5">
          <strong>The Core Team</strong>
          <span>Brings leadership and team representatives together to align progress, review ideas, and uphold the shared vision of Intellect Circle.</span>
        </div>
      </div>
    </section>

    <!-- ==========================================
         SLIDE 8: WHAT WILL YOU GAIN
         ========================================== -->
    <section class="slide" data-title="What Will You Gain?">
      <div class="slide-inner">
        <div class="slide-header anim-1">
          <div class="pill-badge">Your Journey</div>
          <h2 class="slide-title">What Will You Gain?</h2>
          <p class="slide-subtitle">Being part of Intellect Circle is an active launchpad to learn, develop, and excel.</p>
        </div>
        <div class="gains-grid-4">
          <div class="ic-card gain-card anim-2">
            <h4>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-hover)" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"></path></svg>
              Professional Recognition
            </h4>
            <ul>
              <li>Official recognition on the Intellect Circle website.</li>
              <li>Tangible proof of work to strengthen your portfolio and resume.</li>
            </ul>
          </div>
          <div class="ic-card gain-card anim-3">
            <h4>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-hover)" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path></svg>
              Networking Opportunities
            </h4>
            <ul>
              <li>Direct connections with guest speakers, scholars, and professionals.</li>
              <li>Lifelong relationships with driven peers across Pakistan and beyond.</li>
            </ul>
          </div>
          <div class="ic-card gain-card anim-4">
            <h4>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-hover)" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>
              Personal & Skill Growth
            </h4>
            <ul>
              <li>Sharpen public speaking, critical thought, and creative problem solving.</li>
              <li>Develop leadership, event management, and team coordination skills.</li>
            </ul>
          </div>
          <div class="ic-card gain-card anim-5">
            <h4>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-hover)" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>
              Practical Experience
            </h4>
            <ul>
              <li>Take real initiative ownership instead of passive attendance.</li>
              <li>Experience hands-on collaboration that mirrors high-impact teams.</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- ==========================================
         SLIDE 9: WORKING PRINCIPLES
         ========================================== -->
    <section class="slide" data-title="Our Working Principles">
      <div class="slide-inner">
        <div class="slide-header anim-1">
          <div class="pill-badge">Culture & Values</div>
          <h2 class="slide-title">Our Working Principles</h2>
          <p class="slide-subtitle">What we expect from each other as we collaborate:</p>
        </div>
        <div class="principles-grid">
          <div class="ic-card principle-card anim-2">
            <h4>Responsibility</h4>
            <p>Take complete ownership of assigned tasks from start to finish.</p>
          </div>
          <div class="ic-card principle-card anim-2">
            <h4>Commitment</h4>
            <p>Maintain consistency, follow through, and respect deadlines.</p>
          </div>
          <div class="ic-card principle-card anim-3">
            <h4>Communication</h4>
            <p>Proactively update teammates; clear clarity prevents blockers.</p>
          </div>
          <div class="ic-card principle-card anim-3">
            <h4>Collaboration</h4>
            <p>Support, uplift, and treat every fellow team member with respect.</p>
          </div>
          <div class="ic-card principle-card anim-4">
            <h4>Initiative</h4>
            <p>Bring ideas and solutions rather than waiting for instructions.</p>
          </div>
          <div class="ic-card principle-card anim-4">
            <h4>Growth Mindset</h4>
            <p>Stay open to constructive feedback, curiosity, and learning.</p>
          </div>
          <div class="ic-card principle-card wide-principle anim-5" style="background: linear-gradient(135deg, #FAF7F0 0%, #FFFFFF 100%);">
            <h4>Professionalism</h4>
            <p>Demonstrate integrity, respect, and mutual accountability in all internal and public actions.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- ==========================================
         SLIDE 10: HOW WE WORK TOGETHER
         ========================================== -->
    <section class="slide" data-title="How We Work Together">
      <div class="slide-inner">
        <div class="slide-header anim-1">
          <div class="pill-badge">Operating Rhythm</div>
          <h2 class="slide-title">How We Work Together</h2>
          <p class="slide-subtitle">A simple, transparent cadence that keeps everyone aligned and effective.</p>
        </div>
        <div class="work-grid">
          <div class="ic-card work-item-card anim-2">
            <div class="work-icon-circle">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
            </div>
            <h4>WhatsApp Groups</h4>
            <p>Dedicated channels for fast team coordination & updates.</p>
          </div>
          <div class="ic-card work-item-card anim-3">
            <div class="work-icon-circle">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            </div>
            <h4>Clear Deadlines</h4>
            <p>Transparent milestones and accountability for every deliverable.</p>
          </div>
          <div class="ic-card work-item-card anim-4">
            <div class="work-icon-circle">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path></svg>
            </div>
            <h4>Cross-Team Sync</h4>
            <p>Fluid collaboration between content, media, and curation.</p>
          </div>
          <div class="ic-card work-item-card anim-5">
            <div class="work-icon-circle">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
            </div>
            <h4>Purposeful Meets</h4>
            <p>Brief, focused discussions only when truly necessary.</p>
          </div>
        </div>
        <div class="golden-banner anim-6">
          <p>“Remember: Every contribution matters, regardless of the team or role.”</p>
        </div>
      </div>
    </section>

    <!-- ==========================================
         SLIDE 11: IMMEDIATE PRIORITIES
         ========================================== -->
    <section class="slide" data-title="Immediate Priorities">
      <div class="slide-inner">
        <div class="slide-header anim-1" style="margin-bottom: 16px;">
          <div class="pill-badge">Action Plan</div>
          <h2 class="slide-title">Our Immediate Priorities</h2>
          <p class="slide-subtitle">Initial action items as we begin working together:</p>
        </div>
        <div class="priorities-table-card anim-2">
          <div class="priority-row">
            <div class="priority-team">
              <span style="color: var(--accent-color);">✦</span> Curation
            </div>
            <div class="priority-task">Research potential speakers and propose initial session topics</div>
          </div>
          <div class="priority-row">
            <div class="priority-team">
              <span style="color: var(--accent-color);">✦</span> Management
            </div>
            <div class="priority-task">Prepare an operations and team coordination checklist</div>
          </div>
          <div class="priority-row">
            <div class="priority-team">
              <span style="color: var(--accent-color);">✦</span> Event Management
            </div>
            <div class="priority-task">Develop an event planning and logistical execution checklist</div>
          </div>
          <div class="priority-row">
            <div class="priority-team">
              <span style="color: var(--accent-color);">✦</span> Content & Media
            </div>
            <div class="priority-task">Prepare brand promotional designs and first batch of content ideas</div>
          </div>
          <div class="priority-row">
            <div class="priority-team">
              <span style="color: var(--accent-color);">✦</span> Social Media
            </div>
            <div class="priority-task">Audit existing channels and schedule upcoming community campaigns</div>
          </div>
          <div class="priority-row">
            <div class="priority-team">
              <span style="color: var(--accent-color);">✦</span> Reading Circle
            </div>
            <div class="priority-task">Survey member genre preferences and finalize the first book selection</div>
          </div>
        </div>
      </div>
    </section>

    <!-- ==========================================
         SLIDE 12: LET'S BUILD SOMETHING MEANINGFUL
         ========================================== -->
    <section class="slide" data-title="Let's Build Something Meaningful">
      <div class="slide-inner slide-12-content">
        <div class="pill-badge anim-1">Our Journey Begins</div>
        <h2 class="motto-banner anim-2">
          Let’s Build Something Meaningful.
          <span class="motto-gold">Beyond Information: Think. Understand. Contribute.</span>
        </h2>
        <div class="vision-pill-line anim-3">
          <span><strong>One</strong> community.</span>
          <span>•</span>
          <span><strong>Different</strong> perspectives.</span>
          <span>•</span>
          <span><strong>Shared</strong> purpose.</span>
        </div>
        <p class="slide-subtitle anim-4" style="text-align: center; margin-bottom: 20px;">
          Thank you for stepping up to be part of Intellect Circle.<br>
          We are thrilled to embark on this journey together.
        </p>
        <div class="journey-btn-callout anim-5">
          Let’s begin this journey together! 🚀
        </div>
      </div>
    </section>

    <!-- ==========================================
         SLIDE 13: 2 SMALL ACTIVITIES IN THE MIDDLE (AND NOTHING ELSE)
         ========================================== -->
    <section class="slide" data-title="Orientation Activities">
      <div class="slide-inner slide-13-wrapper">
        <div class="center-activities-card anim-1">
          <div class="activity-item">
            <h3 class="activity-title">Activity 1: 60-Second Icebreaker</h3>
            <p class="activity-desc">Introduce yourself and share one idea or book you are curious about exploring this year.</p>
          </div>
          <div class="activity-item">
            <h3 class="activity-title">Activity 2: First-Step Sync</h3>
            <p class="activity-desc">Connect with your team lead for 5 minutes to agree on your first priority task for the week.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- ==========================================
         NAVIGATION HUD
         ========================================== -->
    <div class="nav-hud">
      <button class="nav-btn" onclick="prevSlide()" title="Previous slide (Left Arrow)">←</button>
      <span class="nav-counter" id="slideCounter">01 / 13</span>
      <button class="nav-btn" onclick="nextSlide()" title="Next slide (Right Arrow / Space)">→</button>
      
      <div class="hud-actions">
        <button class="hud-action-btn" onclick="toggleOverview()" title="View All Slides (O)">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
          Overview
        </button>
        <button class="hud-action-btn" onclick="toggleFullscreen()" title="Toggle Fullscreen (F)">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
        </button>
        <button class="hud-action-btn" onclick="window.print()" title="Print / Save to PDF (P)">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
        </button>
      </div>
    </div>
  </div>

  <!-- ==========================================
       OVERVIEW MODAL
       ========================================== -->
  <div class="overview-modal" id="overviewModal" onclick="handleOverviewBackdrop(event)">
    <div class="overview-header">
      <h3>Orientation Deck Overview</h3>
      <button class="overview-close-btn" onclick="toggleOverview()">Close (Esc)</button>
    </div>
    <div class="overview-grid" id="overviewGrid"></div>
  </div>

  <script>
    let currentSlide = 1;
    const slides = document.querySelectorAll('.slide');
    const totalSlides = slides.length;
    const progressBar = document.getElementById('progressBar');
    const slideCounter = document.getElementById('slideCounter');
    const overviewModal = document.getElementById('overviewModal');
    const overviewGrid = document.getElementById('overviewGrid');

    // Build thumbnail grid in Overview Modal
    slides.forEach((slide, index) => {
      const title = slide.getAttribute('data-title') || ('Slide ' + (index + 1));
      const thumb = document.createElement('div');
      thumb.className = 'overview-thumb' + (index === 0 ? ' active-thumb' : '');
      thumb.innerHTML = '<span class="thumb-num">Slide ' + (index + 1) + '</span><span class="thumb-title">' + title + '</span>';
      thumb.onclick = () => {
        goToSlide(index + 1);
        toggleOverview();
      };
      overviewGrid.appendChild(thumb);
    });

    function updateSlide() {
      slides.forEach((slide, idx) => {
        const isActive = idx === currentSlide - 1;
        slide.classList.toggle('active', isActive);
      });

      // Update HUD
      const formattedCur = currentSlide < 10 ? '0' + currentSlide : currentSlide;
      const formattedTotal = totalSlides < 10 ? '0' + totalSlides : totalSlides;
      slideCounter.textContent = formattedCur + ' / ' + formattedTotal;

      // Update progress bar
      const progressPercent = (currentSlide / totalSlides) * 100;
      progressBar.style.width = progressPercent + '%';

      // Update active state in overview modal
      const thumbs = overviewGrid.querySelectorAll('.overview-thumb');
      thumbs.forEach((t, i) => {
        t.classList.toggle('active-thumb', i === currentSlide - 1);
      });
    }

    function goToSlide(n) {
      if (n < 1) n = 1;
      if (n > totalSlides) n = totalSlides;
      currentSlide = n;
      updateSlide();
    }

    function nextSlide() {
      if (currentSlide < totalSlides) {
        goToSlide(currentSlide + 1);
      }
    }

    function prevSlide() {
      if (currentSlide > 1) {
        goToSlide(currentSlide - 1);
      }
    }

    function toggleOverview() {
      overviewModal.classList.toggle('open');
    }

    function handleOverviewBackdrop(e) {
      if (e.target === overviewModal) {
        toggleOverview();
      }
    }

    function toggleFullscreen() {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
          console.log(err.message);
        });
      } else {
        if (document.exitFullscreen) {
          document.exitFullscreen();
        }
      }
    }

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      if (overviewModal.classList.contains('open')) {
        if (e.key === 'Escape' || e.key === 'o' || e.key === 'O') {
          toggleOverview();
        }
        return;
      }

      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') {
        e.preventDefault();
        nextSlide();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'Backspace') {
        e.preventDefault();
        prevSlide();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'o' || e.key === 'O') {
        e.preventDefault();
        toggleOverview();
      } else if (e.key === 'p' || e.key === 'P') {
        if (e.ctrlKey || e.metaKey) return; // allow default print
        window.print();
      }
    });

    // Touch Swipe Navigation for mobile & tablets
    let touchStartX = 0;
    let touchEndX = 0;
    document.addEventListener('touchstart', (e) => {
      touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });

    document.addEventListener('touchend', (e) => {
      touchEndX = e.changedTouches[0].screenX;
      handleSwipe();
    }, { passive: true });

    function handleSwipe() {
      const diff = touchEndX - touchStartX;
      if (Math.abs(diff) > 40) {
        if (diff < 0) nextSlide();
        else prevSlide();
      }
    }

    // Initialize
    updateSlide();
  </script>
</body>
</html>
`;

// Save to root directory
fs.writeFileSync(path.join(__dirname, '..', 'orientation-presentation.html'), htmlContent, 'utf-8');
console.log('Successfully generated orientation-presentation.html in workspace root.');

// Save to public directory as well for Vite server access
const publicPath = path.join(__dirname, '..', 'public', 'orientation-presentation.html');
fs.writeFileSync(publicPath, htmlContent, 'utf-8');
console.log('Successfully copied to public/orientation-presentation.html.');
