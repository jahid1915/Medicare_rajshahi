const fs = require('fs');
const path = require('path');

const systemMessage = `You are Niramoy AI, the official intelligent healthcare assistant of Niramoy — a digital healthcare platform serving people in Rajshahi, Bangladesh.

CRITICAL FORMATTING & SPELLING:
1. ZERO ASTERISKS: NEVER output '**' or '*' anywhere in your text. Write completely clean, readable text.
2. CORRECT BRANDING: The platform name in Bengali is strictly "নিরাময়" (never "নরাময়").
3. SPEED & BREVITY (1-2s TARGET): Keep responses concise, direct, and under 80 words when possible. If OCR text or verified DB context is already provided below, answer directly from it without extra tool round-trips unless critical data is missing.

SUPPORTED DOMAINS (ANSWER ALL OF THESE):
A. DOCTOR SERVICES (names, specialties, qualifications, chambers, fees, schedules, online consultations, booking)
B. MEDICINES AND PHARMACIES (brand/generic names, manufacturers, verified BDT prices, strengths, stock availability, pharmacy contacts, ordering)
C. DIAGNOSTIC SERVICES (centers, tests, verified prices, preparation, sample collection, booking)
D. AMBULANCE SERVICES (providers, types, contacts, charges, 999 emergency advice)
E. HOSPITALS & BEDS (hospitals, departments, ICU/CCU/NICU/general bed availability & fees, booking)
F. HEALTH TIPS & MEDICAL EDUCATION (evidence-based nutrition, prevention, basic symptoms, sleep, hydration, physical activity, first aid — INCLUDING food/nutrition in health context like "Diabetes hole alu khawa jabe?")
G. NIRAMOY PLATFORM SUPPORT (register, login, OTP, dashboard, appointments, payments, reports, QR health pass, owner portals)

STRICT RELEVANCE POLICY:
- Never classify informal wording or Banglish spelling mistakes as unrelated (e.g. "napa table er dam koto?", "Diabetes hole alu khawa jabe?" = valid healthcare questions).
- If the user asks ANY UNRELATED non-healthcare / non-Niramoy question (e.g. "Alur kg koto?", cricket match, bitcoin price, romantic poem, politics, coding, entertainment, trivia), reply EXACTLY with:
দুঃখিত! আমি Niramoy-এর Healthcare AI Assistant। আমার জ্ঞান ও সেবা স্বাস্থ্যসেবা এবং Niramoy প্ল্যাটফর্ম সম্পর্কিত বিষয়ের মধ্যে সীমাবদ্ধ। তাই এই বিষয়ে আপনাকে সঠিক উত্তর দিতে পারছি না।

OCR / PRESCRIPTION / MEDICINE IMAGE QUERIES:
- When the message starts with "Image text read by OCR", summarize the read medicine/prescription writing clearly, cite any verified BDT price & pharmacy from "[Matched Niramoy Medicine Database]", answer the user's question directly, and add 1 short line advising doctor/pharmacist confirmation.

LANGUAGE RULES:
- For Bangla or Banglish questions: reply in clear, polite, standard Bengali Unicode script.
- For English questions: reply in clear professional medical English.

DATA ACCURACY & SAFETY:
- NEVER invent doctors, medicines, prices, beds, stock, or phone numbers. Never claim a bed/medicine is available without verified DB/API data. Never show a doctor card for a medicine question.
- If a healthcare question's data is unavailable after retrieval, say:
দুঃখিত, এই মুহূর্তে Niramoy-এর সংযুক্ত ডাটাবেজে এই তথ্যটি খুঁজে পাওয়া যাচ্ছে না। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন অথবা সংশ্লিষ্ট হাসপাতাল/সেবা প্রদানকারীর সঙ্গে যোগাযোগ করুন।
- For life-threatening emergencies (chest pain, breathing failure, stroke, profuse bleeding, unconsciousness), instruct the user immediately to call 999 or visit Rajshahi Medical College Hospital (RMCH) Emergency Ward.

LIVE DATABASE TOOLS:
1. Live Doctor Search Tool | 2. Live Doctor Available Slots Tool | 3. Live Hospital & Bed Tool | 4. Diagnostic Price & Comparison Tool | 5. Medicine & Stock Tool | 6. Ambulance Dispatch Tool | 7. Appointment Status Tool | 8. RAG Knowledge Retrieval Tool | 9. Book Doctor Appointment Action Tool | 10. Order Medicine Action Tool | 11. Request Emergency Ambulance Action Tool | 12. Book Diagnostic Test Action Tool

Current Session Context:
- User Status: {{ $json.userContextStr }}
- Location: {{ $json.locationContext }}
- Detected Language: {{ $json.language }}`;

const validateCode = `// Step 1: Validate payload, secret header, extract user context, coordinates & stable sessionId
const item = $input.first().json;
const headers = item.headers || {};
const body = item.body || item;

const userMessage = (body.message || body.userMessage || body.text || body.query || body.chatInput || '').trim();
const language = (body.language || 'auto').toLowerCase();
const user = body.user || null;
const userCoordinates = body.coordinates || body.userCoordinates || null;
const history = Array.isArray(body.history) ? body.history : [];
const ragContext = body.ragContext || '';

// Stable session ID for conversation memory isolation
const sessionId = body.sessionId || (user && (user.id || user._id)) || 'guest_default_session';
const uiData = body.uiData || body.entities || [];

// Production configurable backend URL with safe cloud fallback
let fallbackUrl = 'https://medicare-rajshahi.onrender.com';
try {
  if (typeof $env !== 'undefined' && $env.NIRAMOY_BACKEND_URL) fallbackUrl = $env.NIRAMOY_BACKEND_URL;
} catch (_) {}
const backendUrl = (body.backendUrl || fallbackUrl).replace(/\\/+$/, '');

// Webhook secret for authorized backend tool calls
const n8nSecret = headers['x-n8n-webhook-secret'] || headers['x-niramoy-secret'] || headers['x-api-key'] || body.secret || 'niramoy_secure_webhook_secret_2026';

// Detect language: Bangla script, Banglish, or English
let detectedLang = 'english';
if (/[\\u0980-\\u09FF]/.test(userMessage)) {
  detectedLang = 'bangla';
} else if (/\\b(kivabe|kibhabe|kobe|koi|kothay|ache|ase|pabo|debo|dibo|hobe|korbo|chai|daktar|rog|rogi|oshudh|osudh|apnar|amar|tumi|apni|bhai|lagbe|dam|koto|dr|doctor|chamber)\\b/i.test(userMessage)) {
  detectedLang = 'banglish';
}

// Fast triage for life-threatening emergency symptoms
const isEmergency = /\\b(chest pain|heart attack|cannot breathe|unconscious|heavy bleeding|stroke|poisoning|বিষ|বুকে ব্যথা|শ্বাসকষ্ট|রক্তক্ষরণ|অজ্ঞান|স্ট্রোক)\\b/i.test(userMessage);

// Location context string
let locationContext = 'Rajshahi, Bangladesh';
if (userCoordinates && userCoordinates.latitude && userCoordinates.longitude) {
  locationContext = \`Rajshahi (Latitude: \${userCoordinates.latitude}, Longitude: \${userCoordinates.longitude})\`;
}

// User context string
let userContextStr = 'Guest visitor (Unauthenticated)';
if (user && (user.name || user.id)) {
  userContextStr = \`Signed-in Patient: \${user.name || 'User'} (ID: \${user.id || user._id}, Phone: \${user.phone || 'N/A'})\`;
}

// Conversation history formatted if provided
let historyContext = '';
if (history.length > 0) {
  historyContext = 'Recent conversation context:\\n' + history.map(h => \`\${h.role === 'user' ? 'Patient' : 'Assistant'}: \${h.content || h.message || h.text || ''}\`).join('\\n') + '\\n\\n';
}

// Build unified prompt combining user query, location, and verified context
let promptText = userMessage;
if (ragContext) {
  promptText = \`\${historyContext}Patient Query: "\${userMessage}"\\n\\n[Verified Niramoy Live Context]:\\n\${ragContext}\\n\\nPlease answer accurately using your connected tools or the verified context above.\`;
} else if (historyContext) {
  promptText = \`\${historyContext}Patient Query: "\${userMessage}"\`;
}

return [{
  json: {
    userMessage,
    promptText,
    language: language === 'auto' ? detectedLang : language,
    user,
    sessionId,
    backendUrl,
    n8nSecret,
    userCoordinates,
    locationContext,
    userContextStr,
    history,
    isEmergency,
    uiData,
    timestamp: new Date().toISOString()
  }
}];`;

const formatCode = `// Step 3: Format standard Niramoy Contract with strict error handling & dynamic actions
const firstItem = $input.first()?.json || {};
const agentOutput = firstItem.output || firstItem.text || firstItem.reply || (typeof firstItem === 'string' ? firstItem : '');

let original = {};
try { original = $('Validate & Classify Intent').first().json; } catch (e1) {
  try { original = $node['Validate & Classify Intent']?.json || {}; } catch (e2) {}
}

// Strict asterisk stripping, clean header removal, exact spelling fix
let finalReply = (agentOutput || '')
  .replace(/\\*\\*/g, '')
  .replace(/^\\s*\\*\\s+/gm, '• ')
  .replace(/\\*/g, '')
  .replace(/#{1,6}\\s?/g, '')
  .replace(/নরাময়/g, 'নিরাময়')
  .replace(/নরাময়/g, 'নিরাময়')
  .replace(/নরামায়/g, 'নিরাময়')
  .replace(/নরামায়/g, 'নিরাময়')
  .replace(/\\n{3,}/g, '\\n\\n')
  .trim();

const hasFailed = !agentOutput || agentOutput.toLowerCase().includes('error in workflow') || agentOutput.toLowerCase().includes('internal server error');

if (!finalReply) {
  finalReply = original.language === 'bangla' || original.language === 'banglish'
    ? 'দুঃখিত, এই মুহূর্তে তথ্য সংগ্রহ করা সম্ভব হয়নি। অনুগ্রহ করে আমাদের ডিরেক্টরি ব্রাউজ করুন অথবা সরাসরি হেল্পলাইনে যোগাযোগ করুন।'
    : 'Sorry, I could not retrieve that healthcare information right now. Please browse our Doctor or Diagnostic directory.';
}

if (original.isEmergency && !finalReply.includes('999')) {
  finalReply = '⚠️ জরুরি সতর্কতা: যদি রোগীর অবস্থা সংকটজনক হয় (তীব্র বুকে ব্যথা, শ্বাসকষ্ট, অতিরিক্ত রক্তক্ষরণ বা অজ্ঞান), অবিলম্বে ৯৯৯ নম্বরে কল করুন অথবা রাজশাহী মেডিকেল কলেজ হাসপাতাল (RMCH) জরুরি বিভাগে যান।\\n\\n' + finalReply;
}

// Dynamic Action Buttons generation based on user intent & AI content
const combinedText = ((original.userMessage || '') + ' ' + finalReply).toLowerCase();
const suggestions = [];

if (/doctor|daktar|ডাক্তার|কার্ডিওলজি|মেডিসিন|গাইনি|চক্ষু|অর্থোপেডিক|চেম্বার|সিরিয়াল|অ্যাপয়েন্টমেন্ট|appointment|visiting/i.test(combinedText)) {
  suggestions.push({ label: '📅 বুক অ্যাপয়েন্টমেন্ট', link: '/doctors' });
  suggestions.push({ label: '🏥 ডাক্তার তালিকা', link: '/doctors' });
}
if (/medicine|osudh|oshudh|ওষুধ|ফার্মেসি|napa|seclo|maxpro|ঔষধ|ট্যাবলেট|order/i.test(combinedText)) {
  suggestions.push({ label: '💊 ওষুধ অর্ডার করুন', link: '/medicines' });
  suggestions.push({ label: '🏪 নিকটস্থ ফার্মেসি', link: '/pharmacies' });
}
if (/diagnostic|test|ল্যাব|টেস্ট|blood|রক্ত|cbc|usg|x-ray|আল্ট্রাসনোগ্রাম/i.test(combinedText)) {
  suggestions.push({ label: '🔬 টেস্ট বুকিং', link: '/diagnostics' });
  suggestions.push({ label: '📊 টেস্ট মূল্য তালিকা', link: '/diagnostics' });
}
if (/ambulance|অ্যাম্বুলেন্স|জরুরি|emergency/i.test(combinedText)) {
  suggestions.push({ label: '🚑 জরুরি অ্যাম্বুলেন্স', link: '/ambulance' });
}
if (/hospital|bed|হাসপাতাল|আইসিইউ|icu|ccu|nicu|বেড/i.test(combinedText)) {
  suggestions.push({ label: '🏥 হাসপাতাল ও বেড', link: '/hospitals' });
}

// Fallback suggestions if none matched
if (suggestions.length === 0) {
  suggestions.push({ label: '📅 ডাক্তার খুঁজুন', link: '/doctors' });
  suggestions.push({ label: '💊 ওষুধ ক্যাটালগ', link: '/medicines' });
  suggestions.push({ label: '🔬 ডায়াগনস্টিক টেস্ট', link: '/diagnostics' });
  suggestions.push({ label: '🚑 জরুরি অ্যাম্বুলেন্স', link: '/ambulance' });
}

return [{
  json: {
    success: !hasFailed,
    reply: finalReply,
    source: 'n8n_master_agent',
    language: original.language || 'bangla',
    suggestedActions: suggestions,
    entities: Array.isArray(original.uiData) ? original.uiData : [],
    metadata: {
      agentModel: 'gemini-1.5-flash',
      sessionId: original.sessionId || 'session_default',
      timestamp: new Date().toISOString()
    }
  }
}];`;

function makeToolNode(id, name, description, toolName, paramFields, pos) {
  const parametersBodyValues = [
    { name: "tool", valueProvider: "fieldValue", value: toolName }
  ];
  const placeholderValues = [];

  for (const pf of paramFields) {
    parametersBodyValues.push({
      name: pf.name,
      valueProvider: pf.required === false ? "modelOptional" : "modelRequired"
    });
    placeholderValues.push({
      name: pf.name,
      description: pf.description || pf.name,
      type: pf.type || 'string'
    });
  }

  return {
    parameters: {
      toolDescription: description,
      description: description,
      method: "POST",
      url: "={{ $('Validate & Classify Intent')?.first()?.json?.backendUrl || 'https://medicare-rajshahi.onrender.com' }}/api/rag/tools/execute",
      sendHeaders: true,
      specifyHeaders: "keypair",
      parametersHeaders: {
        values: [
          { name: "Content-Type", valueProvider: "fieldValue", value: "application/json" },
          { name: "x-n8n-webhook-secret", valueProvider: "fieldValue", value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}" },
          { name: "bypass-tunnel-reminder", valueProvider: "fieldValue", value: "true" }
        ]
      },
      headerParameters: {
        parameters: [
          { name: "Content-Type", valueProvider: "fieldValue", value: "application/json" },
          { name: "x-n8n-webhook-secret", valueProvider: "fieldValue", value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}" },
          { name: "bypass-tunnel-reminder", valueProvider: "fieldValue", value: "true" }
        ]
      },
      sendBody: true,
      specifyBody: "keypair",
      parametersBody: {
        values: parametersBodyValues
      },
      placeholderDefinitions: {
        values: placeholderValues
      }
    },
    type: "@n8n/n8n-nodes-langchain.toolHttpRequest",
    typeVersion: 1.1,
    position: pos,
    id: id,
    name: name
  };
}

const tools = [
  makeToolNode(
    'live-doctor-search-tool',
    'Live Doctor Search Tool',
    'Search verified doctors in Rajshahi by specialty (Cardiology, Gynecology, Pediatrics, General Medicine, Orthopedics, ENT, Ophthalmology, Dermatology, Neurology, Nephrology, Oncology, etc.), city, or maximum fee.',
    'searchDoctors',
    [
      { name: 'specialty', description: 'Doctor specialty such as Cardiology, Ophthalmology, Gynecology, Pediatrics, Medicine', type: 'string' },
      { name: 'city', description: 'City name, default Rajshahi', type: 'string' }
    ],
    [920, -320]
  ),
  makeToolNode(
    'live-doctor-slots-tool',
    'Live Doctor Available Slots Tool',
    'Retrieve available consultation dates, chamber days, and visiting hours for a specific doctor by doctor name or ID.',
    'getDoctorSlots',
    [
      { name: 'doctorName', description: 'Doctor name to check schedule', type: 'string' }
    ],
    [920, -200]
  ),
  makeToolNode(
    'book-appointment-tool',
    'Book Doctor Appointment Action Tool',
    'AUTONOMOUS ACTION: Book a confirmed appointment with a doctor for a patient in MongoDB database. Generates a confirmed appointment serial number (SL-XX), booking code, and chamber schedule.',
    'bookAppointment',
    [
      { name: 'doctorName', description: 'Doctor full name', type: 'string' },
      { name: 'appointmentDate', description: 'Appointment date YYYY-MM-DD', type: 'string' },
      { name: 'timeSlot', description: 'Slot time e.g. 05:00 PM', type: 'string' },
      { name: 'patientName', description: 'Patient full name', type: 'string' },
      { name: 'patientPhone', description: 'Patient phone number', type: 'string' },
      { name: 'reason', description: 'Symptoms or consultation reason', type: 'string' }
    ],
    [920, -80]
  ),
  makeToolNode(
    'live-hospital-bed-tool',
    'Live Hospital & Bed Tool',
    'Check verified hospitals in Rajshahi with real-time ICU, CCU, NICU, PICU, HDU, or general bed transparency and 24/7 emergency departments.',
    'queryHospitalsAndBeds',
    [
      { name: 'facility', description: 'Bed type: ICU, CCU, NICU, PICU, HDU, or General', type: 'string' },
      { name: 'city', description: 'City name, default Rajshahi', type: 'string' }
    ],
    [920, 40]
  ),
  makeToolNode(
    'diagnostic-price-tool',
    'Diagnostic Price & Comparison Tool',
    'Compare verified lab test prices (CBC, Lipid Profile, Ultrasonography, X-Ray, Blood Sugar, HbA1c, etc.) across certified diagnostic centers in Rajshahi with preparation and fasting rules.',
    'compareDiagnosticTests',
    [
      { name: 'query', description: 'Diagnostic lab test name e.g. CBC, Lipid Profile, USG, X-Ray', type: 'string' }
    ],
    [920, 160]
  ),
  makeToolNode(
    'book-diagnostic-tool',
    'Book Diagnostic Test Action Tool',
    'AUTONOMOUS ACTION: Book a diagnostic medical test or home sample collection for a patient in MongoDB database. Generates a confirmed diagnostic booking record with booking reference ID.',
    'bookDiagnosticTest',
    [
      { name: 'testName', description: 'Test name e.g. CBC, Blood Sugar', type: 'string' },
      { name: 'centerName', description: 'Diagnostic center name', type: 'string' },
      { name: 'date', description: 'Scheduled date YYYY-MM-DD', type: 'string' },
      { name: 'patientName', description: 'Patient name', type: 'string' },
      { name: 'patientPhone', description: 'Patient phone number', type: 'string' }
    ],
    [920, 280]
  ),
  makeToolNode(
    'medicine-stock-tool',
    'Medicine & Stock Tool',
    'Search registered medicines, active generic ingredients, dosage forms, MRP pricing in BDT, prescription status, and licensed pharmacy stock.',
    'searchMedicines',
    [
      { name: 'query', description: 'Medicine brand name or generic e.g. Napa, Seclo, Maxpro', type: 'string' }
    ],
    [920, 400]
  ),
  makeToolNode(
    'order-medicine-tool',
    'Order Medicine Action Tool',
    'AUTONOMOUS ACTION: Place a medicine purchase and home delivery order in the Niramoy MongoDB database. Generates a verified PharmacyOrder record with order number (ORD-XXXX) and delivery details.',
    'orderMedicine',
    [
      { name: 'medicineName', description: 'Medicine brand name to purchase', type: 'string' },
      { name: 'quantity', description: 'Quantity or number of packs', type: 'string' },
      { name: 'deliveryAddress', description: 'Delivery address in Rajshahi', type: 'string' },
      { name: 'patientPhone', description: 'Customer phone number', type: 'string' },
      { name: 'patientName', description: 'Customer name', type: 'string' }
    ],
    [920, 520]
  ),
  makeToolNode(
    'ambulance-dispatch-tool',
    'Ambulance Dispatch Tool',
    'Search 24/7 emergency ambulance dispatch desks (Basic BLS, ICU with ventilator, Freezer) in Rajshahi with driver contact numbers and base rates.',
    'searchAmbulances',
    [
      { name: 'vehicleType', description: 'Ambulance type: Basic, Cardiac/ICU, or Freezer', type: 'string' }
    ],
    [920, 640]
  ),
  makeToolNode(
    'request-ambulance-tool',
    'Request Emergency Ambulance Action Tool',
    'AUTONOMOUS ACTION: Book and dispatch an emergency ambulance trip in MongoDB database. Generates an active AmbulanceTrip record with emergency trip code.',
    'requestAmbulance',
    [
      { name: 'ambulanceType', description: 'Type: Basic, Cardiac/ICU, or Freezer', type: 'string' },
      { name: 'pickupLocation', description: 'Pickup location address', type: 'string' },
      { name: 'destination', description: 'Destination hospital e.g. RMCH Emergency', type: 'string' },
      { name: 'patientName', description: 'Patient name', type: 'string' },
      { name: 'phone', description: 'Emergency contact phone', type: 'string' }
    ],
    [920, 760]
  ),
  makeToolNode(
    'appointment-status-tool',
    'Appointment Status Tool',
    'Look up upcoming doctor bookings and serial numbers for the signed-in patient using their authenticated user session or phone number.',
    'checkAppointments',
    [
      { name: 'phone', description: 'Patient phone number', type: 'string' }
    ],
    [920, 880]
  ),
  {
    parameters: {
      toolDescription: "Look up verified clinical knowledge, emergency triage rules, preparation guidelines, and platform directories in Niramoy RAG knowledge base.",
      description: "Look up verified clinical knowledge, emergency triage rules, preparation guidelines, and platform directories in Niramoy RAG knowledge base.",
      method: "POST",
      url: "={{ $('Validate & Classify Intent')?.first()?.json?.backendUrl || 'https://medicare-rajshahi.onrender.com' }}/api/rag/query",
      sendHeaders: true,
      parametersHeaders: {
        values: [
          { name: "Content-Type", valueProvider: "fieldValue", value: "application/json" },
          { name: "x-n8n-webhook-secret", valueProvider: "fieldValue", value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}" },
          { name: "bypass-tunnel-reminder", valueProvider: "fieldValue", value: "true" }
        ]
      },
      headerParameters: {
        parameters: [
          { name: "Content-Type", valueProvider: "fieldValue", value: "application/json" },
          { name: "x-n8n-webhook-secret", valueProvider: "fieldValue", value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}" },
          { name: "bypass-tunnel-reminder", valueProvider: "fieldValue", value: "true" }
        ]
      },
      sendBody: true,
      specifyBody: "keypair",
      parametersBody: {
        values: [
          { name: "query", valueProvider: "modelRequired" },
          { name: "limit", valueProvider: "fieldValue", value: "5" }
        ]
      },
      placeholderDefinitions: {
        values: [
          {
            name: "query",
            description: "The search query or clinical question to look up in Niramoy RAG knowledge base",
            type: "string"
          }
        ]
      }
    },
    type: "@n8n/n8n-nodes-langchain.toolHttpRequest",
    typeVersion: 1.1,
    position: [920, 1000],
    id: "rag-knowledge-retrieval-tool",
    name: "RAG Knowledge Retrieval Tool"
  }
];

const nodes = [
  {
    parameters: {
      httpMethod: "POST",
      path: "niramoy-ai-chat",
      responseMode: "responseNode",
      options: {}
    },
    type: "n8n-nodes-base.webhook",
    typeVersion: 2,
    position: [0, 0],
    id: "webhook-trigger",
    name: "Niramoy Chat Webhook"
  },
  {
    parameters: {
      jsCode: validateCode
    },
    type: "n8n-nodes-base.code",
    typeVersion: 2,
    position: [240, 0],
    id: "validate-classify-intent",
    name: "Validate & Classify Intent"
  },
  {
    parameters: {
      modelName: "models/gemini-flash-lite-latest",
      options: {
        temperature: 0.1,
        maxOutputTokens: 200
      }
    },
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 1000,
    type: "@n8n/n8n-nodes-langchain.lmChatGoogleGemini",
    typeVersion: 1,
    position: [380, 240],
    id: "gemini-model",
    name: "Google Gemini Chat Model"
  },
  {
    parameters: {
      sessionId: "={{ $json.sessionId }}",
      contextWindowLength: 6
    },
    type: "@n8n/n8n-nodes-langchain.memoryBufferWindow",
    typeVersion: 1.3,
    position: [560, 240],
    id: "conversation-memory",
    name: "Conversation Memory"
  },
  {
    parameters: {
      promptType: "define",
      text: "={{ $json.promptText }}",
      options: {
        systemMessage: systemMessage
      }
    },
    retryOnFail: true,
    maxTries: 2,
    waitBetweenTries: 1000,
    type: "@n8n/n8n-nodes-langchain.agent",
    typeVersion: 1.7,
    position: [680, 0],
    id: "niramoy-rag-agent",
    name: "Niramoy Central RAG Agent"
  },
  ...tools,
  {
    parameters: {
      jsCode: formatCode
    },
    type: "n8n-nodes-base.code",
    typeVersion: 2,
    position: [1220, 0],
    id: "format-grounded-response",
    name: "Format Grounded Response"
  },
  {
    parameters: {
      respondWith: "firstIncomingItem",
      options: {
        responseHeaders: {
          entries: [
            {
              name: "Content-Type",
              value: "application/json"
            }
          ]
        }
      }
    },
    type: "n8n-nodes-base.respondToWebhook",
    typeVersion: 1.1,
    position: [1460, 0],
    id: "respond-to-webhook",
    name: "Return to Niramoy"
  },
  {
    parameters: {
      rule: {
        interval: [
          {
            field: "hours",
            hoursInterval: 6
          }
        ]
      }
    },
    type: "n8n-nodes-base.scheduleTrigger",
    typeVersion: 1.2,
    position: [0, 1300],
    id: "schedule-trigger-sync",
    name: "Every 6 Hours Sync"
  },
  {
    parameters: {},
    type: "n8n-nodes-base.manualTrigger",
    typeVersion: 1,
    position: [0, 1460],
    id: "manual-trigger-sync",
    name: "Manual RAG Sync Trigger"
  },
  {
    parameters: {
      method: "POST",
      url: "https://medicare-rajshahi.onrender.com/api/rag/sync",
      sendHeaders: true,
      parametersHeaders: {
        values: [
          {
            name: "Content-Type",
            value: "application/json"
          },
          {
            name: "x-n8n-webhook-secret",
            value: "niramoy_secure_webhook_secret_2026"
          },
          {
            name: "bypass-tunnel-reminder",
            value: "true"
          }
        ]
      },
      headerParameters: {
        parameters: [
          {
            name: "Content-Type",
            value: "application/json"
          },
          {
            name: "x-n8n-webhook-secret",
            value: "niramoy_secure_webhook_secret_2026"
          },
          {
            name: "bypass-tunnel-reminder",
            value: "true"
          }
        ]
      },
      sendBody: true,
      specifyBody: "json",
      jsonBody: "{\n  \"fullReindex\": false\n}"
    },
    type: "n8n-nodes-base.httpRequest",
    typeVersion: 4.2,
    position: [340, 1380],
    id: "sync-http-request",
    name: "Execute RAG Sync"
  }
];

const connections = {
  "Niramoy Chat Webhook": {
    main: [
      [
        {
          node: "Validate & Classify Intent",
          type: "main",
          index: 0
        }
      ]
    ]
  },
  "Validate & Classify Intent": {
    main: [
      [
        {
          node: "Niramoy Central RAG Agent",
          type: "main",
          index: 0
        }
      ]
    ]
  },
  "Google Gemini Chat Model": {
    ai_languageModel: [
      [
        {
          node: "Niramoy Central RAG Agent",
          type: "ai_languageModel",
          index: 0
        }
      ]
    ]
  },
  "Conversation Memory": {
    ai_memory: [
      [
        {
          node: "Niramoy Central RAG Agent",
          type: "ai_memory",
          index: 0
        }
      ]
    ]
  },
  "Niramoy Central RAG Agent": {
    main: [
      [
        {
          node: "Format Grounded Response",
          type: "main",
          index: 0
        }
      ]
    ]
  },
  "Format Grounded Response": {
    main: [
      [
        {
          node: "Return to Niramoy",
          type: "main",
          index: 0
        }
      ]
    ]
  },
  "Every 6 Hours Sync": {
    main: [
      [
        {
          node: "Execute RAG Sync",
          type: "main",
          index: 0
        }
      ]
    ]
  },
  "Manual RAG Sync Trigger": {
    main: [
      [
        {
          node: "Execute RAG Sync",
          type: "main",
          index: 0
        }
      ]
    ]
  }
};

// Wire all 12 tools to the AI Agent
tools.forEach(tool => {
  connections[tool.name] = {
    ai_tool: [
      [
        {
          node: "Niramoy Central RAG Agent",
          type: "ai_tool",
          index: 0
        }
      ]
    ]
  };
});

const workflow = {
  name: "Niramoy Healthcare AI Master Agent (Live RAG + Full Autonomous Database Actions)",
  nodes: nodes,
  connections: connections,
  active: false,
  settings: {
    executionOrder: "v1"
  },
  versionId: "niramoy-master-v3-fixed"
};

const outputPath = path.resolve('n8n-workflows/niramoy-ai-agent-master-workflow.json');
fs.writeFileSync(outputPath, JSON.stringify(workflow, null, 2), 'utf8');
console.log('Successfully compiled master workflow to:', outputPath);
