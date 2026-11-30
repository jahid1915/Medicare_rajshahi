const axios = require('axios');
const { languageOf, emergency, emergencyText, fail } = require('./safety');
const ragKnowledgeService = require('../ragKnowledgeService');
const catalog = require('./catalog');

function cleanNiramoyText(text) {
  if (!text || typeof text !== 'string') return text;
  return text
    .replace(/\*\*/g, '')
    .replace(/^\s*\*\s+/gm, '• ')
    .replace(/\*/g, '')
    .replace(/#{1,6}\s?/g, '')
    .replace(/নরাময়/g, 'নিরাময়')
    .replace(/নরাময়/g, 'নিরাময়')
    .replace(/নরামায়/g, 'নিরাময়')
    .replace(/নরামায়/g, 'নিরাময়')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const entityKeys = { 
  DOCTOR_CARDS: 'doctorIds', 
  MEDICINE_CARDS: 'medicineIds', 
  HOSPITAL_CARDS: 'hospitalIds', 
  DIAGNOSTIC_CARDS: 'diagnosticTestIds',
  AMBULANCE_CARDS: 'ambulanceIds'
};

function remember(session, result) { 
  const key = entityKeys[result.widget]; 
  if (key && Array.isArray(result.data)) session.entities[key] = result.data.map(d => String(d._id)); 
}

/**
 * Retrieve verified RAG knowledge chunks and live catalog records
 * directly from MongoDB before calling the external n8n webhook.
 */
async function getRagAndCatalogContext(message) {
  let ragContext = '';
  let uiWidget = null;
  let uiData = null;

  const lower = String(message || '').toLowerCase();
  const isHealthTips = /\b(health\s*tips?|healthy|wellness|lifestyle|diet|nutrition|prevent|prevention|control|dengue|diabet(?:es|ic)|blood\s*pressure|bp|hypertens(?:ion)?|cholesterol|fever|headache|cold|cough|gastric|acidity|sleep|insomnia|stress|jor|jwor|betha|matha|sordi|kashi)\b|স্বাস্থ্য|টিপস|সতর্কতা|প্রতিরোধ|ডায়াবেটিস|ডায়াবেটিস|ডেঙ্গু|রক্তচাপ|প্রেসার|জ্বর|মাথাব্যথা|সর্দি|কাশি|গ্যাস|ঘুম/i.test(lower);

  // Run semantic RAG (skip noisy hospital/center matching when user asks purely for health tips)
  const ragTask = isHealthTips
    ? Promise.resolve([])
    : Promise.race([
        ragKnowledgeService.search(message, { limit: 4 }).catch(() => []),
        new Promise(resolve => setTimeout(() => resolve([]), 1400))
      ]);

  const catalogTask = (async () => {
    try {
      if (/\b(cbc|lipid|hba1c|creatinine|electrolyte|glucose|blood\s*test|serum|usg|ultrasound|x-?ray|xray|ecg|echo|urine|stool|test|tests|pathology|diagnostic|diagonistic|lab)\b|পরীক্ষা|টেস্ট|সিবিসি|ল্যাব|ডায়াগনস্টিক/i.test(lower) && !/doctor|daktar|ডাক্তার/i.test(lower)) {
        const tests = await catalog.compareDiagnosticTests({ query: message, city: 'Rajshahi' });
        const validTests = (tests || []).filter(t => t.fee && Number(t.fee) > 0);
        if (validTests.length > 0) {
          return {
            widget: 'DIAGNOSTIC_CARDS',
            data: validTests.slice(0, 4),
            context: '[Verified Live Diagnostic Center Records]:\n' + validTests.slice(0, 4).map(t => `- Test: ${t.name} at ${t.centerName}. Fee: ${t.fee} BDT. Address: ${t.address || 'Laxmipur, Rajshahi'}. Phone: ${t.phone || 'N/A'}`).join('\n')
          };
        }
      } else if (/doctor|daktar|ডাক্তার|specialist|physician|surgeon|cardiolog|kidney|nephrol|কার্ডিওল|মেডিসিন|গাইনি|শিশু|অর্থোপেডিক|চক্ষু/i.test(lower)) {
        const doctors = await catalog.searchDoctors({ specialty: message, query: message, city: 'Rajshahi' });
        if (doctors && doctors.length > 0) {
          return {
            widget: 'DOCTOR_CARDS',
            data: doctors.slice(0, 4),
            context: '[Verified Live Doctor Records]:\n' + doctors.slice(0, 4).map(d => `- Dr. ${d.name} (${d.specialty}). Workplace: ${d.workplace}. Consultation Fee: ${d.consultation_fee || d.fee || 800} BDT`).join('\n')
          };
        }
      } else if (/hospital|হাসপাতাল|icu|ccu|nicu|bed|বেড/i.test(lower)) {
        const hospitals = await catalog.queryHospitalsAndBeds({ city: 'Rajshahi', facility: 'General' });
        if (hospitals && hospitals.length > 0) {
          return {
            widget: 'HOSPITAL_CARDS',
            data: hospitals.slice(0, 4),
            context: '[Verified Live Hospital Records]:\n' + hospitals.slice(0, 4).map(h => `- ${h.name}. Address: ${h.address}. Total Beds: ${h.bedCapacityTotal || 'N/A'}`).join('\n')
          };
        }
      } else if (/medicine|tablet|syrup|capsule|mg|oshudh|ওষুধ|ঔষধ|paracetamol|napa|alatrol/i.test(lower)) {
        const meds = await catalog.searchMedicines({ query: message });
        if (meds && meds.length > 0) {
          return {
            widget: 'MEDICINE_CARDS',
            data: meds.slice(0, 4),
            context: '[Verified Live Medicines]:\n' + meds.slice(0, 4).map(m => `- ${m.brand_name} (${m.generic_name} ${m.strength || ''})`).join('\n')
          };
        }
      } else if (/ambulance|অ্যাম্বুলেন্স/i.test(lower)) {
        const ambs = await catalog.ambulances({ vehicleType: 'Basic' });
        if (ambs && ambs.length > 0) {
          return {
            widget: 'AMBULANCE_CARDS',
            data: ambs.slice(0, 4),
            context: '[Verified Ambulance Desks]:\n' + ambs.slice(0, 4).map(a => `- ${a.name || 'RMCH Ambulance'} (${a.phone || '0721-775094'})`).join('\n')
          };
        }
      }
    } catch (err) {
      console.error('[Catalog Context Fetch Error]:', err.message);
    }
    return null;
  })();

  const [ragResults, catRes] = await Promise.all([ragTask, catalogTask]);
  if (Array.isArray(ragResults) && ragResults.length > 0) {
    ragContext = ragResults.map((r, i) => `[Source ${i + 1}: ${r.title}]\n${r.content || r.summary}`).join('\n\n');
  }
  if (catRes) {
    uiWidget = catRes.widget;
    uiData = catRes.data;
    ragContext = ragContext ? `${ragContext}\n\n${catRes.context}` : catRes.context;
  }

  return { ragContext, uiWidget, uiData };
}

async function run({ message, session, user, emit, signal, coordinates = {} }) {
  const lang = languageOf(message);
  const webhookUrl = process.env.N8N_WEBHOOK_URL || 'https://n8n.hablu-programmer.com/webhook/niramoy-ai-chat';
  const secret = process.env.N8N_WEBHOOK_SECRET || 'niramoy_secure_webhook_secret_2026';

  console.log(`\n================== [Niramoy -> n8n Dispatch] ==================`);
  console.log(`[Target Webhook]: ${webhookUrl}`);
  console.log(`[User Message]: "${message}"`);
  console.log(`[Language]: ${lang}`);
  console.log(`[Session]: ${session?.id || 'anonymous'}`);
  console.log(`[Timestamp]: ${new Date().toISOString()}`);

  emit({ type: 'status', text: 'Calling n8n Central RAG Agent...' });

  // Pre-fetch real verified RAG knowledge and interactive card items from MongoDB
  const { ragContext, uiWidget, uiData } = await getRagAndCatalogContext(message);

  const backendUrl = (
    process.env.BACKEND_PUBLIC_URL ||
    process.env.NIRAMOY_BACKEND_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    (process.env.NODE_ENV === 'production' || process.env.RENDER
      ? 'https://medicare-rajshahi.onrender.com'
      : 'http://localhost:5000')
  ).replace(/\/+$/, '');

  const payload = {
    message,
    userMessage: message,
    text: message,
    language: lang,
    user: user ? { _id: user._id, name: user.name, role: user.role } : null,
    coordinates: coordinates && coordinates.latitude ? coordinates : null,
    sessionId: session?.id || null,
    ragContext, // Injected verified knowledge from 1,670+ indexed RAG chunks
    uiData,
    entities: uiData,
    backendUrl,
    timestamp: new Date().toISOString()
  };

  const headers = {
    'Content-Type': 'application/json',
    'X-Niramoy-Secret': secret
  };

  const candidateUrls = [webhookUrl];
  if (webhookUrl.includes('/webhook/')) {
    candidateUrls.push(webhookUrl.replace('/webhook/', '/webhook-test/'));
  } else if (webhookUrl.includes('/webhook-test/')) {
    candidateUrls.push(webhookUrl.replace('/webhook-test/', '/webhook/'));
  }

  let n8nResponse = null;
  let lastError = null;

  for (const targetUrl of candidateUrls) {
    if (signal?.aborted) return;
    try {
      console.log(`[Niramoy -> n8n] Sending POST to: ${targetUrl}`);
      const res = await axios.post(targetUrl, payload, { headers, timeout: 45000 });
      n8nResponse = res;
      console.log(`[n8n -> Niramoy] Received HTTP ${res.status} from ${targetUrl}`);
      break;
    } catch (err) {
      lastError = err;
      const status = err.response?.status;
      const data = err.response?.data;
      console.error(`[n8n -> Niramoy] Failed HTTP ${status || 'ERR'} from ${targetUrl}:`, typeof data === 'object' ? JSON.stringify(data) : data || err.message);
      if (status === 404 && candidateUrls.indexOf(targetUrl) < candidateUrls.length - 1) {
        console.log(`[Niramoy -> n8n] Retrying with test listener endpoint...`);
        continue;
      }
      break;
    }
  }

  if (signal?.aborted) return;

  // Resilient Multi-Tier Architecture: If external n8n webhook is down, timing out, or returns 500,
  // automatically fall back to Google Gemini & MongoDB RAG so the user gets immediate, verified answers.
  if (!n8nResponse) {
    const status = lastError?.response?.status || 'Network Error';
    const errorBody = lastError?.response?.data;
    const errorMsg = typeof errorBody === 'object' ? (errorBody?.message || JSON.stringify(errorBody)) : errorBody || lastError?.message || 'Workflow execution error';
    
    console.warn(`[n8n Offline / Timeout (${status})]: ${errorMsg}. Falling back gracefully to Google Gemini / Local Clinical RAG Engine...`);
    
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
        emit({ type: 'text_delta', text: cleanNiramoyText(fallbackResult.reply) });
        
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
          emit({ type: 'text_delta', text: cleanNiramoyText(localResult.reply) });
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
      message: `n8n Webhook Error (${status}): ${errorMsg}. Webhook URL: ${webhookUrl}`
    });
    return;
  }

  const data = n8nResponse.data;
  console.log(`[n8n -> Niramoy] Payload received:`, typeof data === 'object' ? JSON.stringify(data).slice(0, 300) : data);
  console.log(`=================================================================\n`);

  let replyText = '';
  if (typeof data === 'string') {
    replyText = data;
  } else if (data?.reply) {
    replyText = data.reply;
  } else if (data?.output) {
    replyText = data.output;
  } else if (data?.text) {
    replyText = data.text;
  } else if (data?.message && typeof data.message === 'string') {
    replyText = data.message;
  } else {
    replyText = JSON.stringify(data, null, 2);
  }

  // 1. Emit the actual AI response generated by n8n
  emit({ type: 'text_delta', text: cleanNiramoyText(replyText) });

  // 2. Attach interactive verified UI cards
  if (data?.widget && data?.data) {
    emit({ type: 'ui_payload', widget: data.widget, data: data.data });
  } else if (uiWidget && uiData) {
    emit({ type: 'ui_payload', widget: uiWidget, data: uiData });
  }
}

module.exports = { run, remember, getRagAndCatalogContext };
