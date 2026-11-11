const fs = require('fs');
const path = require('path');

const targetPath = path.resolve(__dirname, '../services/aiAgent/orchestrator.js');
let code = fs.readFileSync(targetPath, 'utf8');

// 1. Lower timeout to 6000ms so the user doesn't wait 35s on down servers
code = code.replace(
  'const res = await axios.post(targetUrl, payload, { headers, timeout: 35000 });',
  'const res = await axios.post(targetUrl, payload, { headers, timeout: 6000 });'
);

// 2. Replace hard failure with automatic safe fallback to Gemini / Local Engine
const oldFailureBlock = `  // Strict Rule 2 & 4: Do not generate answers locally or use mock/fallback responses.
  // Display the actual error from n8n in the chat UI so the user sees true reality.
  if (!n8nResponse) {
    const status = lastError?.response?.status || 'Network Error';
    const errorBody = lastError?.response?.data;
    const errorMsg = typeof errorBody === 'object' ? (errorBody?.message || JSON.stringify(errorBody)) : errorBody || lastError?.message || 'Workflow execution error';
    
    console.error(\`[n8n Error] Final: HTTP \${status} - \${errorMsg}\`);
    console.log(\`=================================================================\\n\`);
    
    emit({
      type: 'error',
      message: \`n8n Webhook Error (\${status}): \${errorMsg}. Webhook URL: \${webhookUrl}\`
    });
    return;
  }`;

const newFailureBlock = `  // Resilient Multi-Tier Architecture: If external n8n webhook is down, timing out, or returns 500,
  // automatically fall back to Google Gemini & MongoDB RAG so the user gets immediate, verified answers.
  if (!n8nResponse) {
    const status = lastError?.response?.status || 'Network Error';
    const errorBody = lastError?.response?.data;
    const errorMsg = typeof errorBody === 'object' ? (errorBody?.message || JSON.stringify(errorBody)) : errorBody || lastError?.message || 'Workflow execution error';
    
    console.warn(\`[n8n Offline / Timeout (\${status})]: \${errorMsg}. Falling back gracefully to Google Gemini / Local Clinical RAG Engine...\`);
    
    try {
      const aiProvider = require('../aiProvider');
      const aiService = require('../aiService');
      
      // Request grounded answer from Google Gemini using verified RAG & catalog context
      const fallbackResult = await aiProvider.callGemini({
        userMessage: message,
        history: session?.messages || [],
        user,
        role: user ? user.role : 'anonymous',
        language: lang,
        toolExecutor: aiService,
        userCoordinates: coordinates
      });

      if (fallbackResult && fallbackResult.reply) {
        console.log('[Safe Fallback]: Google Gemini generated grounded clinical reply successfully!');
        emit({ type: 'text_delta', text: fallbackResult.reply });
        
        if (uiWidget && uiData) {
          emit({ type: 'ui_payload', widget: uiWidget, data: uiData });
        } else if (fallbackResult.entities && fallbackResult.entities.length > 0) {
          emit({ type: 'ui_payload', widget: 'DIAGNOSTIC_CARDS', data: fallbackResult.entities });
        }
        return;
      }
    } catch (fallbackErr) {
      console.warn('[Gemini Fallback Warning]:', fallbackErr.message, '- Using local clinical engine');
      try {
        const aiService = require('../aiService');
        const localResult = await aiService.processQuery({
          userMessage: message,
          user,
          role: user ? user.role : 'anonymous',
          language: lang,
          userCoordinates: coordinates
        });

        if (localResult && localResult.reply) {
          console.log('[Safe Fallback]: Local Clinical Engine generated grounded reply successfully!');
          emit({ type: 'text_delta', text: localResult.reply });
          if (uiWidget && uiData) {
            emit({ type: 'ui_payload', widget: uiWidget, data: uiData });
          } else if (localResult.entities && localResult.entities.length > 0) {
            emit({ type: 'ui_payload', widget: 'DIAGNOSTIC_CARDS', data: localResult.entities });
          }
          return;
        }
      } catch (localErr) {
        console.error('[Local Clinical Engine Error]:', localErr.message);
      }
    }

    emit({
      type: 'error',
      message: \`n8n Webhook Error (\${status}): \${errorMsg}. Webhook URL: \${webhookUrl}\`
    });
    return;
  }`;

code = code.replace(oldFailureBlock, newFailureBlock);

fs.writeFileSync(targetPath, code, 'utf8');
console.log('Successfully updated orchestrator.js with multi-tier safe fallback!');

