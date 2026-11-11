const fs = require('fs');

const path = 'frontend/src/components/AI/AgentWorkspace.css';
let css = fs.readFileSync(path, 'utf8');

// 1. Update Workspace tokens, sizing, and theme rules (lines 1 to 166)
const topTokensRegex = /\/\* ═════════════════════════════════════════════════════════════════════[\s\S]*?(?=\/\* ─── Modern Frosted Header ─── \*\/)/;

const newTopTokensCss = `/* ═════════════════════════════════════════════════════════════════════
   NIRAMOY AI ASSISTANT — LUMINOUS CLINICAL INTELLIGENCE UI
   Harmonized with Niramoy Healthcare Theme
   Standard Widget Sizing: 410px width × 600px height
   Palette: Medical Teal (#087F8C), Medical Blue (#1677C8),
            Luminous Mint/White (#FFFFFF, #F5FBFB), Deep Navy (#0F2A42)
   ═════════════════════════════════════════════════════════════════════ */

/* ─── Default Luminous Light Theme Tokens (Matches Niramoy Aesthetics) ─── */
.agent-workspace {
  --a-bg: #FFFFFF;
  --a-bg-gradient: radial-gradient(130% 90% at 50% 0%, rgba(8, 127, 140, 0.08) 0%, #FFFFFF 55%, #F0F9FA 100%);
  --a-surface: rgba(255, 255, 255, 0.96);
  --a-surface-card: #FFFFFF;
  --a-surface-card-hover: #F2FBFC;
  --a-solid: #FFFFFF;
  --a-text: #0F2A42;
  --a-text-body: #334E68;
  --a-heading: #0F2A42;
  --a-muted: #627D98;
  --a-border: rgba(8, 127, 140, 0.18);
  --a-border-subtle: rgba(8, 127, 140, 0.10);
  --a-border-hover: rgba(8, 127, 140, 0.42);
  --a-soft: rgba(8, 127, 140, 0.07);
  --a-soft-active: rgba(8, 127, 140, 0.14);
  --a-brand: #087F8C;
  --a-brand-dark: #065F69;
  --a-brand-gradient: linear-gradient(135deg, #087F8C 0%, #1677C8 100%);
  --a-accent: #1677C8;
  --a-user: linear-gradient(135deg, #087F8C 0%, #1677C8 100%);
  --a-user-text: #FFFFFF;
  --a-danger: #E11D48;
  --a-success: #20B486;
  --a-shadow: 0 20px 60px -10px rgba(8, 127, 140, 0.22), 0 8px 24px rgba(15, 42, 66, 0.08), inset 0 1px 0 #FFFFFF;
  --a-hero-gradient: linear-gradient(135deg, #0F2A42 20%, #087F8C 100%);
  --a-dock-bg: rgba(255, 255, 255, 0.98);
  --a-dock-shadow: 0 8px 24px -4px rgba(8, 127, 140, 0.14);

  position: fixed;
  right: 24px;
  bottom: 24px;
  width: 410px;
  max-width: calc(100vw - 32px);
  height: 600px;
  max-height: calc(100dvh - 88px);
  min-width: unset;
  z-index: 1100;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--a-text);
  border: 1.5px solid var(--a-border);
  border-radius: 22px;
  background: var(--a-bg-gradient);
  box-shadow: var(--a-shadow);
  font-family: inherit;
  font-size: 14px;
  line-height: 1.6;
  color-scheme: light;
  backdrop-filter: blur(24px) saturate(160%);
  -webkit-backdrop-filter: blur(24px) saturate(160%);
  animation: agent-enter 0.28s cubic-bezier(0.16, 1, 0.3, 1);
}

/* ─── Dark Theme Tokens (Only when explicitly toggled or in dark portals) ─── */
:is(.dark, .admin-dark, .portal-dark) .agent-workspace,
.agent-workspace[data-theme="dark"] {
  --a-bg: #070c14;
  --a-bg-gradient: radial-gradient(120% 90% at 50% 0%, rgba(8, 127, 140, 0.25) 0%, rgba(15, 23, 42, 0.96) 50%, #060a12 100%);
  --a-surface: rgba(15, 23, 42, 0.88);
  --a-surface-card: rgba(23, 34, 52, 0.76);
  --a-surface-card-hover: rgba(30, 45, 68, 0.95);
  --a-solid: #0d1624;
  --a-text: #f1f5f9;
  --a-text-body: #e2e8f0;
  --a-heading: #ffffff;
  --a-muted: #94a3b8;
  --a-border: rgba(8, 127, 140, 0.30);
  --a-border-subtle: rgba(255, 255, 255, 0.08);
  --a-border-hover: rgba(8, 127, 140, 0.60);
  --a-soft: rgba(8, 127, 140, 0.16);
  --a-soft-active: rgba(8, 127, 140, 0.26);
  --a-brand: #20B486;
  --a-brand-dark: #087F8C;
  --a-brand-gradient: linear-gradient(135deg, #087F8C 0%, #1677C8 100%);
  --a-accent: #38bdf8;
  --a-user: linear-gradient(135deg, #087F8C 0%, #1677C8 100%);
  --a-user-text: #ffffff;
  --a-danger: #f87171;
  --a-success: #34d399;
  --a-shadow: 0 32px 85px -15px rgba(0, 0, 0, 0.8), 0 0 45px rgba(8, 127, 140, 0.20), inset 0 1px 0 rgba(255, 255, 255, 0.12);
  --a-hero-gradient: linear-gradient(135deg, #ffffff 40%, #5eead4 100%);
  --a-dock-bg: rgba(13, 22, 36, 0.95);
  --a-dock-shadow: 0 10px 30px -5px rgba(0, 0, 0, 0.6);
  color-scheme: dark;
}

/* Explicit contrast rules inside agent workspace */
.agent-workspace *,
.agent-workspace *::before,
.agent-workspace *::after {
  box-sizing: border-box;
}

.agent-workspace h1,
.agent-workspace h2,
.agent-workspace h3,
.agent-workspace h4,
.agent-workspace h5,
.agent-workspace h6 {
  color: var(--a-heading) !important;
}

.agent-workspace p {
  color: var(--a-text-body);
}

.agent-workspace strong {
  color: var(--a-brand);
}

/* ─── Window Sizes ─── */
.agent-workspace.expanded {
  width: min(88vw, 840px);
  height: min(86dvh, 760px);
}

.agent-workspace.embedded {
  position: relative;
  inset: auto;
  width: 100%;
  min-width: 0;
  max-width: 1100px;
  height: 84dvh;
  margin: 12px auto 24px;
  z-index: 1;
}

`;

if (topTokensRegex.test(css)) {
  css = css.replace(topTokensRegex, newTopTokensCss);
  console.log('Top tokens and sizing updated.');
} else {
  console.error('Could not match topTokensRegex');
}

// 2. Update Header sizing & brand styles
css = css.replace(
  /\.agent-header \{[\s\S]*?padding: 18px 24px;[\s\S]*?z-index: 10;\s*\}/,
  `.agent-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-shrink: 0;
  padding: 12px 16px;
  background: var(--a-surface);
  border-bottom: 1.5px solid var(--a-border);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  position: relative;
  z-index: 10;
}`
);

css = css.replace(
  /\.agent-brand-mark \{[\s\S]*?width: 44px;[\s\S]*?height: 44px;[\s\S]*?\}/,
  `.agent-brand-mark {
  position: relative;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 11px;
  color: #ffffff;
  background: var(--a-brand-gradient);
  box-shadow: 0 4px 14px rgba(8, 127, 140, 0.35);
}`
);

// 3. Update Welcome card and quick action cards
css = css.replace(
  /\.agent-welcome \{[\s\S]*?padding: 30px 28px;[\s\S]*?overflow: hidden;\s*\}/,
  `.agent-welcome {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 18px 16px;
  border-radius: 18px;
  background: var(--a-surface);
  border: 1.5px solid var(--a-border);
  box-shadow: 0 8px 30px -8px rgba(8, 127, 140, 0.10);
  position: relative;
  overflow: hidden;
}`
);

css = css.replace(
  /\.agent-welcome-orb \{[\s\S]*?width: 68px;[\s\S]*?height: 68px;[\s\S]*?\}/,
  `.agent-welcome-orb {
  position: relative;
  width: 44px;
  height: 44px;
  margin-bottom: 2px;
}`
);

css = css.replace(
  /\.agent-welcome h2\.agent-welcome-title \{[\s\S]*?display: inline-block;\s*\}/,
  `.agent-welcome h2.agent-welcome-title {
  font-size: 1.25rem;
  font-weight: 850;
  line-height: 1.25;
  letter-spacing: -0.02em;
  margin: 0;
  color: var(--a-heading) !important;
  display: inline-block;
}`
);

// Update quick action grid to clean single-column in standard widget size
css = css.replace(
  /\.agent-quick-grid \{[\s\S]*?grid-template-columns: repeat\(2, 1fr\);[\s\S]*?gap: 11px;\s*\}/,
  `.agent-quick-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}`
);

css = css.replace(
  /\.agent-quick-card \{[\s\S]*?padding: 13px 16px;[\s\S]*?overflow: hidden;\s*\}/,
  `.agent-quick-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 13px;
  border-radius: 12px;
  background: var(--a-surface-card);
  border: 1px solid var(--a-border);
  cursor: pointer;
  text-align: left;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  position: relative;
  overflow: hidden;
}`
);

// Ensure launcher button is docked at bottom: 24px right: 24px
css = css.replace(
  /bottom: 85px;\s*z-index: 1000;/,
  `bottom: 24px;\n  z-index: 1000;`
);

fs.writeFileSync(path, css, 'utf8');
console.log('AgentWorkspace.css successfully updated with harmonized styles.');

