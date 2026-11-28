const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../services/aiProvider.js');
let code = fs.readFileSync(filePath, 'utf8');

// Normalize line endings to avoid matching issues
const isCRLF = code.includes('\r\n');
const nl = isCRLF ? '\r\n' : '\n';

// 1. Update generateResponse parameters
code = code.replace(
  /async generateResponse\(\{ userMessage, history = \[\], user = null, role = "anonymous", language = null, toolExecutor, userCoordinates = null \}\)/,
  'async generateResponse({ userMessage, history = [], user = null, role = "anonymous", language = null, toolExecutor, userCoordinates = null, sessionId = null })'
);

// 2. Update both callN8n calls
code = code.replaceAll(
  'const n8nResult = await this.callN8n({ userMessage, history, user, role, language, toolExecutor });',
  'const n8nResult = await this.callN8n({ userMessage, history, user, role, language, toolExecutor, userCoordinates, sessionId });'
);

// 3. Update callN8n implementation
const oldCallN8nRegex = /async callN8n\(\{ userMessage, history, user, role, language, toolExecutor \}\) \{[\s\S]*?const payload = \{[\s\S]*?timestamp: new Date\(\)\.toISOString\(\)[\s\S]*?\};/;

const newCallN8nBody = `async callN8n({ userMessage, history, user, role, language, toolExecutor, userCoordinates = null, sessionId = null }) {
    let webhookUrl = this.getWebhookUrl();
    if (!webhookUrl) throw new Error("No n8n webhook URL configured");

    const stableSessionId = sessionId || (user?._id ? \`user_\${user._id}\` : (userCoordinates ? \`guest_\${userCoordinates.latitude}_\${userCoordinates.longitude}\` : \`session_\${Date.now()}\`));
    const backendUrl = (process.env.BACKEND_PUBLIC_URL || process.env.NIRAMOY_BACKEND_URL || "https://medicare-rajshahi.onrender.com").replace(/\\/+$/, '');

    const payload = {
      message: userMessage,
      text: userMessage,
      query: userMessage,
      chatInput: userMessage,
      history: (history || []).slice(-6),
      user: user ? { id: user._id, name: user.name, role: user.role || role, phone: user.phone } : null,
      role: role || "anonymous",
      language: language || "auto",
      userCoordinates: userCoordinates || null,
      coordinates: userCoordinates || null,
      sessionId: stableSessionId,
      backendUrl: backendUrl,
      timestamp: new Date().toISOString()
    };`;

code = code.replace(oldCallN8nRegex, newCallN8nBody);

fs.writeFileSync(filePath, code, 'utf8');
console.log('Successfully updated aiProvider.js!');

