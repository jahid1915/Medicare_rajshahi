const fs = require('fs');
const path = require('path');

const targetFile = path.resolve(__dirname, '../../frontend/src/components/AI/FloatingAIAssistant.jsx');
let code = fs.readFileSync(targetFile, 'utf8');

const target = 'const res = await aiAPI.chat({';
const replacement = `let sessionId = null;
      try {
        sessionId = sessionStorage.getItem('niramoy_ai_session_id');
        if (!sessionId) {
          sessionId = 'sess_' + Math.random().toString(36).substring(2, 12) + '_' + Date.now();
          sessionStorage.setItem('niramoy_ai_session_id', sessionId);
        }
      } catch (_) {}

      const res = await aiAPI.chat({
        sessionId,`;

if (!code.includes('sessionStorage.getItem(\'niramoy_ai_session_id\')')) {
  code = code.replace(target, replacement);
  fs.writeFileSync(targetFile, code, 'utf8');
  console.log('Successfully updated FloatingAIAssistant.jsx');
} else {
  console.log('Already updated');
}

