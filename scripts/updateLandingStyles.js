const fs = require('fs');

const path = 'frontend/src/components/Public/PublicLandingPage.css';
let css = fs.readFileSync(path, 'utf8');

// Replace the Hero section styles (from .cinematic-hero up to before .services-nav-section)
const oldHeroRegex = /\/\* ─── Luminous Full-Screen Hero ─── \*\/[\s\S]*?(?=\/\* ══════════════════════════════════════════════════════════════════\s*SECTION 2)/;

const newHeroCss = `/* ─── Luminous Full-Screen Hero (Left-Aligned, Lowered, Image-First) ─── */
.cinematic-hero {
  position: relative;
  min-height: 94vh;
  width: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: flex-start;
  overflow: hidden;
  background-color: #F0F8FA;
  color: #0F2A42;
  padding: calc(var(--navbar-height, 68px) + 72px) clamp(24px, 5vw, 84px) clamp(44px, 6vh, 68px);
}

/* ─── Background Rotation Layers (1-Second Interval with Noticeable Smooth Motion) ─── */
.cinematic-bg-container {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  pointer-events: none;
  z-index: 1;
}

.cinematic-bg-slide {
  position: absolute;
  inset: -15px;
  background-size: cover;
  background-position: 72% 35%;
  background-repeat: no-repeat;
  opacity: 0;
  transform: scale(1.0);
  transition: opacity 1000ms cubic-bezier(0.4, 0, 0.2, 1), transform 5000ms cubic-bezier(0.25, 1, 0.5, 1);
  will-change: opacity, transform;
}

/* Previous slide holds opacity 1 at z-index 2 so crossfade has ZERO blank frames */
.cinematic-bg-slide.is-prev {
  opacity: 1;
  z-index: 2;
  transform: scale(1.025);
}

/* Active incoming slide transitions from 0 to 1 at z-index 3 with smooth cinematic scale */
.cinematic-bg-slide.is-active {
  opacity: 1;
  z-index: 3;
  transform: scale(1.055);
}

/* ─── Luminous Directional Scrim: Crystal-Clear Imagery on Right, Soft Protected Contrast on Left ─── */
.cinematic-bg-overlay {
  position: absolute;
  inset: 0;
  background: 
    /* Directional soft scrim from left: protects left text readability while leaving right 65% bright and crystal clear */
    linear-gradient(90deg, 
      rgba(240, 250, 252, 0.94) 0%, 
      rgba(240, 250, 252, 0.85) 30%, 
      rgba(240, 250, 252, 0.46) 55%, 
      rgba(240, 250, 252, 0.12) 75%, 
      rgba(240, 250, 252, 0.04) 100%
    ),
    /* Soft bottom gradient to smoothly meet next section */
    linear-gradient(0deg, 
      rgba(240, 250, 252, 0.85) 0%, 
      rgba(240, 250, 252, 0.18) 22%, 
      transparent 45%
    ),
    /* Soft top gradient under floating navbar */
    linear-gradient(180deg, 
      rgba(240, 250, 252, 0.55) 0%, 
      rgba(240, 250, 252, 0.10) 12%, 
      transparent 28%
    );
  z-index: 4;
  pointer-events: none;
}

.cinematic-bg-vignette {
  position: absolute;
  inset: 0;
  box-shadow: inset 0 0 80px rgba(8, 127, 140, 0.04);
  z-index: 5;
  pointer-events: none;
}

/* ─── Minimal Hero Foreground Content (Left-Aligned, Lowered, Clean) ─── */
.cinematic-hero__content {
  position: relative;
  z-index: 10;
  max-width: 660px;
  margin: 0;
  text-align: left;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 18px;
}

.cinematic-hero__pill {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 8px;
  padding: 6px 18px;
  border-radius: 9999px;
  background: #ffffff;
  border: 1.5px solid rgba(8, 127, 140, 0.22);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #087F8C;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  box-shadow: 0 4px 16px rgba(8, 127, 140, 0.08);
  animation: fadeInDown 0.6s ease-out both;
}

.cinematic-hero__pill-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #20B486;
  box-shadow: 0 0 10px #20B486;
  animation: pulseDot 2s infinite ease-in-out;
}

@keyframes pulseDot {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.35); opacity: 0.7; }
}

@keyframes fadeInDown {
  from { opacity: 0; transform: translateY(-16px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}

.cinematic-hero__title {
  font-family: var(--font-heading, 'Plus Jakarta Sans', sans-serif);
  font-size: clamp(2.3rem, 4.4vw, 3.8rem);
  font-weight: 900;
  line-height: 1.15;
  letter-spacing: -0.035em;
  color: #0F2A42;
  margin: 0;
  text-align: left;
  text-shadow: 0 2px 14px rgba(255, 255, 255, 0.85);
  animation: fadeInUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.1s both;
}

.text-gradient-teal {
  background: linear-gradient(90deg, #087F8C 0%, #1677C8 50%, #20B486 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  display: inline-block;
}

.cinematic-hero__subtitle {
  font-size: clamp(1.02rem, 1.8vw, 1.18rem);
  line-height: 1.65;
  color: #1A3650;
  margin: 0;
  max-width: 580px;
  font-weight: 500;
  text-align: left;
  animation: fadeInUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.2s both;
}

/* ─── Hero Action Buttons ─── */
.cinematic-hero__actions {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  justify-content: flex-start;
  margin-top: 6px;
  animation: fadeInUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.3s both;
}

.cinematic-btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 15px 32px;
  background: linear-gradient(135deg, #087F8C 0%, #1677C8 100%);
  color: #ffffff;
  font-weight: 800;
  font-size: 1.02rem;
  border-radius: 14px;
  text-decoration: none;
  box-shadow: 0 8px 24px rgba(8, 127, 140, 0.28);
  border: 1px solid rgba(255, 255, 255, 0.3);
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

.cinematic-btn-primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 32px rgba(8, 127, 140, 0.4);
  color: #ffffff;
  background: linear-gradient(135deg, #0aa0b0 0%, #1e8be6 100%);
}

.cinematic-btn-secondary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 15px 28px;
  background: #ffffff;
  color: #087F8C;
  font-weight: 700;
  font-size: 1.02rem;
  border-radius: 14px;
  text-decoration: none;
  border: 1.5px solid #087F8C;
  box-shadow: 0 4px 16px rgba(8, 127, 140, 0.08);
  transition: all 0.25s ease;
}

.cinematic-btn-secondary:hover {
  background: #EAF8FA;
  border-color: #065F69;
  transform: translateY(-2px);
  color: #065F69;
}

/* ─── Minimal Trust Indicator (Clean White Capsule) ─── */
.cinematic-hero__trust {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  justify-content: flex-start;
  margin-top: 8px;
  padding: 10px 22px;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1.5px solid #E1EDF2;
  box-shadow: 0 6px 20px rgba(8, 127, 140, 0.08);
  font-size: 0.88rem;
  color: #142D45;
  animation: fadeInUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.4s both;
}

.cinematic-trust-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 700;
}

.cinematic-trust-divider {
  color: #CBD5E1;
}

.text-teal {
  color: #087F8C;
}

/* ─── 1-Second Image Rotation Indicator Pills ─── */
.cinematic-hero__progress-track {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
}

.cinematic-hero__progress-pill {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  background: rgba(8, 127, 140, 0.18);
  transition: all 0.3s ease;
}

.cinematic-hero__progress-pill.active {
  width: 32px;
  background: #087F8C;
  box-shadow: 0 0 8px rgba(8, 127, 140, 0.5);
}

/* ─── Luminous Scene Badge (Floating on Lower Right) ─── */
.cinematic-hero__scene-badge {
  position: absolute;
  right: clamp(24px, 5vw, 64px);
  bottom: clamp(40px, 6vh, 68px);
  z-index: 10;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 8px 18px;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.90);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1.5px solid rgba(8, 127, 140, 0.22);
  box-shadow: 0 8px 24px rgba(8, 127, 140, 0.12);
  font-size: 0.82rem;
  color: #0F2A42;
  font-weight: 700;
  animation: fadeInDown 0.5s ease-out;
  pointer-events: auto;
}

.scene-badge-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #20B486;
  box-shadow: 0 0 8px #20B486;
  animation: pulseDot 1.8s infinite ease-in-out;
}

.scene-badge-index {
  color: #087F8C;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  padding-right: 6px;
  border-right: 1px solid rgba(8, 127, 140, 0.2);
}

.scene-badge-label {
  color: #1A3650;
  letter-spacing: 0.02em;
}

`;

if (oldHeroRegex.test(css)) {
  css = css.replace(oldHeroRegex, newHeroCss);
  fs.writeFileSync(path, css, 'utf8');
  console.log('PublicLandingPage.css updated with left-aligned hero and visible animations.');
} else {
  console.error('Could not match oldHeroRegex in PublicLandingPage.css');
  process.exit(1);
}

