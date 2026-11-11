const fs = require('fs');

console.log('--- Step 1: Update AgentWorkspace.jsx launcher button ---');
const jsxPath = 'frontend/src/components/AI/AgentWorkspace.jsx';
let jsx = fs.readFileSync(jsxPath, 'utf8');

// Replace the launcher button JSX to be a compact icon button with tooltip
const oldLaunchBtnRegex = /if \(!open\) \{[\s\S]*?return \([\s\S]*?<button[\s\S]*?className="agent-launch"[\s\S]*?<\/button>\s*\);\s*\}/;

const newLaunchBtn = `if (!open) {
    return (
      <button
        className="agent-launch"
        onClick={() => setOpen(true)}
        aria-label="Open Niramoy healthcare assistant"
        title={isBangla ? 'নিরাময় এআই সহকারী' : 'Niramoy AI Assistant'}
      >
        <span className="agent-launch-glow"></span>
        <span className="agent-launch-icon">
          <Sparkles size={22} />
        </span>
        <span className="agent-launch-status" title="Active"></span>
      </button>
    );
  }`;

if (oldLaunchBtnRegex.test(jsx)) {
  jsx = jsx.replace(oldLaunchBtnRegex, newLaunchBtn);
  fs.writeFileSync(jsxPath, jsx, 'utf8');
  console.log('AgentWorkspace.jsx launcher button updated to compact icon.');
} else {
  console.error('Could not match oldLaunchBtnRegex in AgentWorkspace.jsx');
  process.exit(1);
}

console.log('--- Step 2: Update AgentWorkspace.css launcher styles ---');
const cssPath = 'frontend/src/components/AI/AgentWorkspace.css';
let css = fs.readFileSync(cssPath, 'utf8');

// Replace .agent-launch and .agent-launch-status styles
const oldLaunchCssRegex = /\/\* ─── Floating Launcher Pill \(Closed State\) ─── \*\/[\s\S]*?(?=\/\* ─── Errors & Auth ─── \*\/)/;

const newLaunchCss = `/* ─── Floating Launcher Circular FAB (Compact Icon State) ─── */
.agent-launch {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 1000;
  width: 52px;
  height: 52px;
  min-width: 52px;
  min-height: 52px;
  padding: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: linear-gradient(135deg, #087F8C 0%, #1677C8 100%);
  color: #ffffff;
  border: 2px solid rgba(255, 255, 255, 0.90);
  box-shadow: 0 10px 28px -4px rgba(8, 127, 140, 0.45), 0 4px 12px rgba(22, 119, 200, 0.25);
  cursor: pointer;
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  overflow: visible;
}

.agent-launch:hover {
  transform: translateY(-3px) scale(1.08);
  box-shadow: 0 14px 36px -4px rgba(8, 127, 140, 0.6), 0 6px 18px rgba(22, 119, 200, 0.35);
}

.agent-launch-icon {
  display: grid;
  place-items: center;
  animation: agent-sparkle 3s ease-in-out infinite;
}

.agent-launch-status {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #20B486;
  border: 2px solid #ffffff;
  box-shadow: 0 0 6px rgba(32, 180, 134, 0.85);
}

`;

if (oldLaunchCssRegex.test(css)) {
  css = css.replace(oldLaunchCssRegex, newLaunchCss);
  fs.writeFileSync(cssPath, css, 'utf8');
  console.log('AgentWorkspace.css launcher styles updated to circular FAB.');
} else {
  console.error('Could not match oldLaunchCssRegex in AgentWorkspace.css');
  process.exit(1);
}

