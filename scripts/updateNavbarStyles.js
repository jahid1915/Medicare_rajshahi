const fs = require('fs');
const path = require('path');

const cssPath = path.join(__dirname, '../frontend/src/index.css');
let content = fs.readFileSync(cssPath, 'utf8');

// 1. Revert page loader top
content = content.replace(
  /\.niramoy-page-loader__bar\s*\{\s*position:\s*fixed;\s*top:\s*14px;/,
  '.niramoy-page-loader__bar {\n  position: fixed;\n  top: 0;'
);

// 2. Replace navbar-top block
const navTopRegex = /\.navbar-top\s*\{[\s\S]*?box-shadow:\s*none;\s*\}/;
const newNavTop = `.navbar-top {
  top: 14px;
  left: 20px;
  right: 20px;
  width: calc(100% - 40px);
  max-width: 1280px;
  margin: 0 auto;
  height: 62px;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1.5px solid rgba(8, 127, 140, 0.16);
  box-shadow: 0 8px 30px rgba(8, 127, 140, 0.08);
}`;
content = content.replace(navTopRegex, newNavTop);

// 3. Replace navbar-scrolled block
const navScrolledRegex = /\.navbar-scrolled\s*\{[\s\S]*?box-shadow:[\s\S]*?\}/;
const newNavScrolled = `.navbar-scrolled {
  top: 10px;
  left: 20px;
  right: 20px;
  width: calc(100% - 40px);
  max-width: 1280px;
  margin: 0 auto;
  height: 60px;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.98);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 1.5px solid rgba(8, 127, 140, 0.22);
  box-shadow: 0 12px 36px rgba(8, 127, 140, 0.12);
}`;
content = content.replace(navScrolledRegex, newNavScrolled);

// 4. Update navbar link styles
const linkRegex = /\.navbar__link\s*\{[\s\S]*?border:\s*1px solid transparent;\s*\}/;
const newLink = `.navbar__link {
  padding: 6px 12px;
  border-radius: 9999px;
  font-size: 0.84rem;
  font-weight: 600;
  color: #142D45;
  text-decoration: none;
  white-space: nowrap;
  transition: all 0.18s cubic-bezier(0.16, 1, 0.3, 1);
  display: inline-flex;
  align-items: center;
  border: 1px solid transparent;
}`;
content = content.replace(linkRegex, newLink);

const linkHoverRegex = /\.navbar__link:hover\s*\{[\s\S]*?border-color:[\s\S]*?\}/;
const newLinkHover = `.navbar__link:hover {
  background: #EAF8FA;
  color: #087F8C;
  border-color: rgba(8, 127, 140, 0.2);
}`;
content = content.replace(linkHoverRegex, newLinkHover);

const linkActiveRegex = /\.navbar__link\.active\s*\{[\s\S]*?box-shadow:[\s\S]*?\}/;
const newLinkActive = `.navbar__link.active {
  background: #EAF8FA;
  color: #087F8C;
  font-weight: 700;
  border: 1px solid rgba(8, 127, 140, 0.25);
  box-shadow: 0 2px 8px rgba(8, 127, 140, 0.1);
}`;
content = content.replace(linkActiveRegex, newLinkActive);

// 5. Update signin & cta
const signinRegex = /\.navbar__signin\s*\{[\s\S]*?white-space:\s*nowrap;\s*\}/;
const newSignin = `.navbar__signin {
  font-size: 0.84rem;
  font-weight: 700;
  color: #087F8C;
  background: #EAF8FA;
  text-decoration: none;
  padding: 7px 18px;
  border-radius: 9999px;
  border: 1px solid rgba(8, 127, 140, 0.25);
  transition: all 0.18s ease;
  white-space: nowrap;
}`;
content = content.replace(signinRegex, newSignin);

const ctaRegex = /\.navbar__cta\s*\{[\s\S]*?flex-shrink:\s*0;\s*\}/;
const newCta = `.navbar__cta {
  background: #142D45;
  color: #ffffff !important;
  padding: 7px 18px;
  border-radius: 9999px;
  font-size: 0.84rem;
  font-weight: 700;
  text-decoration: none;
  border: 1px solid rgba(20, 45, 69, 0.3);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-shadow: 0 4px 14px rgba(20, 45, 69, 0.2);
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  white-space: nowrap;
  flex-shrink: 0;
}`;
content = content.replace(ctaRegex, newCta);

fs.writeFileSync(cssPath, content, 'utf8');
console.log('Successfully updated navbar styles in index.css');

