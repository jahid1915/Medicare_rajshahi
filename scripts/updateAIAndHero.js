const fs = require('fs');

console.log('--- Step 1: Update AgentWorkspace.jsx ---');
let agentJsx = fs.readFileSync('frontend/src/components/AI/AgentWorkspace.jsx', 'utf8');

agentJsx = agentJsx.replace(
  "const [localTheme, setLocalTheme] = useState(() => localStorage.getItem('niramoy-ai-theme') || 'auto');",
  "const [localTheme, setLocalTheme] = useState(() => localStorage.getItem('niramoy-ai-theme') || 'light');"
);

agentJsx = agentJsx.replace(
  "const next = localTheme === 'dark' ? 'light' : localTheme === 'light' ? 'auto' : 'dark';",
  "const next = localTheme === 'dark' ? 'light' : 'dark';"
);

agentJsx = agentJsx.replace(
  "data-theme={localTheme !== 'auto' ? localTheme : undefined}",
  "data-theme={localTheme}"
);

fs.writeFileSync('frontend/src/components/AI/AgentWorkspace.jsx', agentJsx, 'utf8');
console.log('AgentWorkspace.jsx updated successfully.');

console.log('--- Step 2: Update PublicLandingPage.jsx ---');
let landingJsx = fs.readFileSync('frontend/src/components/Public/PublicLandingPage.jsx', 'utf8');

// Ensure scene badge is present
if (!landingJsx.includes('cinematic-hero__scene-badge')) {
  landingJsx = landingJsx.replace(
    '        </div>\n\n      </section>',
    `        </div>\n\n        {/* Luminous Scene Badge (Right-aligned indicator showing live scene) */}\n        <div className="cinematic-hero__scene-badge" aria-live="polite">\n          <span className="scene-badge-dot" />\n          <span className="scene-badge-index">{String(currentIndex + 1).padStart(2, '0')}/10</span>\n          <span className="scene-badge-label">{CINEMATIC_IMAGES[currentIndex]?.label}</span>\n        </div>\n\n      </section>`
  );
  // Also handle \r\n
  if (!landingJsx.includes('cinematic-hero__scene-badge')) {
    landingJsx = landingJsx.replace(
      '        </div>\r\n\r\n      </section>',
      `        </div>\r\n\r\n        {/* Luminous Scene Badge (Right-aligned indicator showing live scene) */}\r\n        <div className="cinematic-hero__scene-badge" aria-live="polite">\r\n          <span className="scene-badge-dot" />\r\n          <span className="scene-badge-index">{String(currentIndex + 1).padStart(2, '0')}/10</span>\r\n          <span className="scene-badge-label">{CINEMATIC_IMAGES[currentIndex]?.label}</span>\r\n        </div>\r\n\r\n      </section>`
    );
  }
}

fs.writeFileSync('frontend/src/components/Public/PublicLandingPage.jsx', landingJsx, 'utf8');
console.log('PublicLandingPage.jsx updated successfully.');

