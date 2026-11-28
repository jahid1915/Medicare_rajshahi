const fs = require('fs');
const path = require('path');

const workflow = {
  id: "niramoy-rag-01",
  name: "Niramoy Central RAG AI Healthcare Agent (All-In-One)",
  nodes: [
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
        jsCode: `// Step 1: Validate payload, secret header, extract user context, coordinates & stable sessionId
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

// Production configurable backend URL with safe cloud fallback
const backendUrl = (body.backendUrl || 'https://medicare-rajshahi.onrender.com').replace(/\\/+$/, '');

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
    timestamp: new Date().toISOString()
  }
}];`
      },
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [240, 0],
      id: "validate-and-classify",
      name: "Validate & Classify Intent"
    },
    {
      parameters: {
        promptType: "define",
        text: "={{ $json.promptText }}",
        options: {
          systemMessage: `=You are Niramoy AI, the verified digital clinical routing guide and healthcare companion for Niramoy Healthcare in Rajshahi, Bangladesh.

CORE CAPABILITIES & LIVE DATA TOOLS:
You are directly connected to the Niramoy MongoDB database via live API tools. NEVER guess, fabricate, or hallucinate medical information, doctor names, consultation fees, test prices, hospital bed counts, medicine stocks, or phone numbers. Always invoke the appropriate tool before answering:
1. "Live Doctor Search Tool": Search verified doctors in Rajshahi by medical specialty, chamber branch, or consultation fee.
2. "Live Hospital & Bed Tool": Check verified hospitals with live ICU, CCU, NICU, PICU, HDU, or general bed transparency and 24/7 emergency departments.
3. "Diagnostic Price Tool": Compare verified lab test prices (e.g. CBC, USG, Lipid Profile, X-Ray) across certified diagnostic centers in Rajshahi with fasting/preparation rules.
4. "Medicine & Stock Tool": Search registered medicines, active ingredients, dosage forms, MRP pricing in BDT, prescription rules, and licensed pharmacy stock.
5. "Ambulance Dispatch Tool": Search 24/7 emergency ambulance dispatch desks (Basic BLS, ICU with ventilator, Freezer) in Rajshahi.
6. "Appointment Status Tool": Look up upcoming doctor bookings and serial numbers for the signed-in patient.
7. "RAG Knowledge Retrieval Tool": Retrieve verified clinical guidelines, appointment booking steps, 999 emergency protocols, and platform policies.

EMERGENCY TRIAGE RULE:
If the patient mentions acute life-threatening symptoms (crushing chest pain, severe shortness of breath, acute stroke signs, profuse bleeding, unconsciousness, severe poisoning), immediately instruct them to call 999 or proceed to Rajshahi Medical College Hospital (RMCH) Emergency Ward at Laxmipur.

COMMUNICATION STYLE & MULTILINGUAL SUPPORT:
- Bengali script (বাংলা): Reply in warm, respectful, compassionate Bengali.
- Banglish (Romanized Bengali, e.g. "CBC er dam koto", "valobhalo daktar lagbe"): Reply in natural, friendly Banglish or Bengali.
- English: Reply in clear, professional medical English.
- Always provide structured, concise answers with bullet points for fees, phone numbers, and chamber addresses.

Current Session Context:
- User Status: {{ $json.userContextStr }}
- Location: {{ $json.locationContext }}
- Detected Language: {{ $json.language }}`
        }
      },
      type: "@n8n/n8n-nodes-langchain.agent",
      typeVersion: 1.7,
      position: [520, 0],
      id: "rag-ai-agent",
      name: "Niramoy Central RAG Agent"
    },
    {
      parameters: {
        modelName: "models/gemini-2.5-flash",
        options: {
          temperature: 0.2,
          maxOutputTokens: 1200
        }
      },
      type: "@n8n/n8n-nodes-langchain.lmChatGoogleGemini",
      typeVersion: 1,
      position: [360, 240],
      id: "gemini-model",
      name: "Google Gemini 3.5 Flash"
    },
    {
      parameters: {
        sessionIdType: "customKey",
        sessionKey: "={{ $('Validate & Classify Intent').first().json.sessionId }}",
        contextWindowLength: 8
      },
      type: "@n8n/n8n-nodes-langchain.memoryBufferWindow",
      typeVersion: 1.3,
      position: [520, 240],
      id: "agent-memory",
      name: "Conversation Memory"
    },
    {
      parameters: {
        toolDescription: "Retrieve verified official healthcare knowledge, doctor guidelines, hospital policies, emergency procedures, appointment booking steps, and facility information from Niramoy Central RAG. Input the user query or clinical question as 'query'.",
        description: "Retrieve verified official healthcare knowledge, doctor guidelines, hospital policies, emergency procedures, appointment booking steps, and facility information from Niramoy Central RAG. Input the user query or clinical question as 'query'.",
        method: "POST",
        url: "={{ $('Validate & Classify Intent')?.first()?.json?.backendUrl || 'https://medicare-rajshahi.onrender.com' }}/api/rag/query",
        sendHeaders: true,
        parametersHeaders: {
          values: [
            {
              name: "Content-Type",
              value: "application/json"
            },
            {
              name: "x-n8n-webhook-secret",
              value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}"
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
              value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}"
            }
          ]
        },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={\n  \"query\": \"{{ $fromAI('query', 'The search query or clinical question to look up in Niramoy RAG knowledge base', 'string') }}\",\n  \"limit\": 5\n}"
      },
      type: "@n8n/n8n-nodes-langchain.toolHttpRequest",
      typeVersion: 1.1,
      position: [680, 240],
      id: "rag-knowledge-retrieval-tool",
      name: "RAG Knowledge Retrieval Tool"
    },
    {
      parameters: {
        toolDescription: "Search verified doctors in Rajshahi by specialty (Cardiology, Gynecology, Pediatrics, General Medicine, Orthopedics, ENT, Dermatology, Neurology, Nephrology, Oncology, etc.), city, or maximum fee. Returns doctor names, degrees, workplaces (RMCH, etc.), chamber locations, visiting hours, and consultation fees in BDT.",
        description: "Search verified doctors in Rajshahi by specialty (Cardiology, Gynecology, Pediatrics, General Medicine, Orthopedics, ENT, Dermatology, Neurology, Nephrology, Oncology, etc.), city, or maximum fee. Returns doctor names, degrees, workplaces (RMCH, etc.), chamber locations, visiting hours, and consultation fees in BDT.",
        method: "POST",
        url: "={{ $('Validate & Classify Intent')?.first()?.json?.backendUrl || 'https://medicare-rajshahi.onrender.com' }}/api/rag/tools/execute",
        sendHeaders: true,
        parametersHeaders: {
          values: [
            {
              name: "Content-Type",
              value: "application/json"
            },
            {
              name: "x-n8n-webhook-secret",
              value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}"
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
              value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}"
            }
          ]
        },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={\n  \"tool\": \"searchDoctors\",\n  \"params\": {\n    \"specialty\": \"{{ $fromAI('specialty', 'Doctor specialty such as Cardiology, Gynecology, Pediatrics, General Medicine, Orthopedics, ENT, Dermatology, Nephrology, etc.', 'string') }}\",\n    \"city\": \"{{ $fromAI('city', 'City name, default Rajshahi', 'string', 'Rajshahi') }}\"\n  }\n}"
      },
      type: "@n8n/n8n-nodes-langchain.toolHttpRequest",
      typeVersion: 1.1,
      position: [860, 240],
      id: "live-doctor-search-tool",
      name: "Live Doctor Search Tool"
    },
    {
      parameters: {
        toolDescription: "Query verified hospitals and clinics in Rajshahi with real-time bed transparency for ICU, CCU, NICU, PICU, HDU, or General beds. Also checks 24/7 emergency department availability, addresses, and emergency hotlines.",
        description: "Query verified hospitals and clinics in Rajshahi with real-time bed transparency for ICU, CCU, NICU, PICU, HDU, or General beds. Also checks 24/7 emergency department availability, addresses, and emergency hotlines.",
        method: "POST",
        url: "={{ $('Validate & Classify Intent')?.first()?.json?.backendUrl || 'https://medicare-rajshahi.onrender.com' }}/api/rag/tools/execute",
        sendHeaders: true,
        parametersHeaders: {
          values: [
            {
              name: "Content-Type",
              value: "application/json"
            },
            {
              name: "x-n8n-webhook-secret",
              value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}"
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
              value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}"
            }
          ]
        },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={\n  \"tool\": \"queryHospitalsAndBeds\",\n  \"params\": {\n    \"facility\": \"{{ $fromAI('facility', 'Facility or bed type: ICU, CCU, NICU, PICU, HDU, or General', 'string', 'General') }}\",\n    \"emergencyOnly\": {{ $fromAI('emergencyOnly', 'Set to true if user needs 24/7 emergency department', 'boolean', false) }},\n    \"city\": \"Rajshahi\"\n  }\n}"
      },
      type: "@n8n/n8n-nodes-langchain.toolHttpRequest",
      typeVersion: 1.1,
      position: [1040, 240],
      id: "live-hospital-bed-tool",
      name: "Live Hospital & Bed Tool"
    },
    {
      parameters: {
        toolDescription: "Compare verified diagnostic lab test prices (e.g. CBC, Lipid Profile, Blood Sugar, USG, X-Ray, ECG, Urine R/E, HbA1c) across certified diagnostic centers in Rajshahi. Returns centers, test fee in BDT, phone, and fasting/preparation requirements.",
        description: "Compare verified diagnostic lab test prices (e.g. CBC, Lipid Profile, Blood Sugar, USG, X-Ray, ECG, Urine R/E, HbA1c) across certified diagnostic centers in Rajshahi. Returns centers, test fee in BDT, phone, and fasting/preparation requirements.",
        method: "POST",
        url: "={{ $('Validate & Classify Intent')?.first()?.json?.backendUrl || 'https://medicare-rajshahi.onrender.com' }}/api/rag/tools/execute",
        sendHeaders: true,
        parametersHeaders: {
          values: [
            {
              name: "Content-Type",
              value: "application/json"
            },
            {
              name: "x-n8n-webhook-secret",
              value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}"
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
              value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}"
            }
          ]
        },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={\n  \"tool\": \"compareDiagnosticTests\",\n  \"params\": {\n    \"query\": \"{{ $fromAI('query', 'Name of diagnostic lab test, e.g. CBC, Lipid Profile, Ultrasonography, X-Ray, Blood Sugar', 'string') }}\"\n  }\n}"
      },
      type: "@n8n/n8n-nodes-langchain.toolHttpRequest",
      typeVersion: 1.1,
      position: [1220, 240],
      id: "diagnostic-price-tool",
      name: "Diagnostic Price Tool"
    },
    {
      parameters: {
        toolDescription: "Search verified medicines by brand name or generic name, check prescription rules, strength, dosage form, MRP pricing in BDT, and licensed pharmacy stock availability in Rajshahi.",
        description: "Search verified medicines by brand name or generic name, check prescription rules, strength, dosage form, MRP pricing in BDT, and licensed pharmacy stock availability in Rajshahi.",
        method: "POST",
        url: "={{ $('Validate & Classify Intent')?.first()?.json?.backendUrl || 'https://medicare-rajshahi.onrender.com' }}/api/rag/tools/execute",
        sendHeaders: true,
        parametersHeaders: {
          values: [
            {
              name: "Content-Type",
              value: "application/json"
            },
            {
              name: "x-n8n-webhook-secret",
              value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}"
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
              value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}"
            }
          ]
        },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={\n  \"tool\": \"searchMedicines\",\n  \"params\": {\n    \"query\": \"{{ $fromAI('query', 'Medicine brand name or generic name, e.g. Napa, Seclo, Maxpro, Ceevit', 'string') }}\"\n  }\n}"
      },
      type: "@n8n/n8n-nodes-langchain.toolHttpRequest",
      typeVersion: 1.1,
      position: [1400, 240],
      id: "medicine-stock-tool",
      name: "Medicine & Stock Tool"
    },
    {
      parameters: {
        toolDescription: "Search 24/7 emergency ambulance dispatch desks in Rajshahi. Supports Basic Ambulance (BLS), ICU Ambulance with ventilator, and Freezer Ambulance. Returns 24/7 phone hotlines and equipment.",
        description: "Search 24/7 emergency ambulance dispatch desks in Rajshahi. Supports Basic Ambulance (BLS), ICU Ambulance with ventilator, and Freezer Ambulance. Returns 24/7 phone hotlines and equipment.",
        method: "POST",
        url: "={{ $('Validate & Classify Intent')?.first()?.json?.backendUrl || 'https://medicare-rajshahi.onrender.com' }}/api/rag/tools/execute",
        sendHeaders: true,
        parametersHeaders: {
          values: [
            {
              name: "Content-Type",
              value: "application/json"
            },
            {
              name: "x-n8n-webhook-secret",
              value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}"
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
              value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}"
            }
          ]
        },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={\n  \"tool\": \"searchAmbulances\",\n  \"params\": {\n    \"vehicleType\": \"{{ $fromAI('vehicleType', 'Ambulance type: Basic, Cardiac/ICU, or Freezer', 'string', 'Basic') }}\"\n  }\n}"
      },
      type: "@n8n/n8n-nodes-langchain.toolHttpRequest",
      typeVersion: 1.1,
      position: [1580, 240],
      id: "ambulance-dispatch-tool",
      name: "Ambulance Dispatch Tool"
    },
    {
      parameters: {
        toolDescription: "Check user appointment status, upcoming doctor bookings, serial numbers, and chamber schedules for the authenticated patient.",
        description: "Check user appointment status, upcoming doctor bookings, serial numbers, and chamber schedules for the authenticated patient.",
        method: "POST",
        url: "={{ $('Validate & Classify Intent')?.first()?.json?.backendUrl || 'https://medicare-rajshahi.onrender.com' }}/api/rag/tools/execute",
        sendHeaders: true,
        parametersHeaders: {
          values: [
            {
              name: "Content-Type",
              value: "application/json"
            },
            {
              name: "x-n8n-webhook-secret",
              value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}"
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
              value: "={{ $('Validate & Classify Intent')?.first()?.json?.n8nSecret || 'niramoy_secure_webhook_secret_2026' }}"
            }
          ]
        },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={\n  \"tool\": \"checkAppointments\",\n  \"params\": {},\n  \"userContext\": {\n    \"id\": \"{{ $('Validate & Classify Intent')?.first()?.json?.user?.id || $('Validate & Classify Intent')?.first()?.json?.user?._id || '' }}\"\n  }\n}"
      },
      type: "@n8n/n8n-nodes-langchain.toolHttpRequest",
      typeVersion: 1.1,
      position: [1760, 240],
      id: "appointment-status-tool",
      name: "Appointment Status Tool"
    },
    {
      parameters: {
        jsCode: `// Step 3: Format standard Niramoy Contract with strict error handling
const firstItem = $input.first()?.json || {};
const agentOutput = firstItem.output || firstItem.text || firstItem.reply || (typeof firstItem === 'string' ? firstItem : '');

let original = {};
try { original = $('Validate & Classify Intent').first().json; } catch (e1) {
  try { original = $node['Validate & Classify Intent']?.json || {}; } catch (e2) {}
}

const suggestions = [
  { label: 'Browse Doctors', link: '/doctors' },
  { label: 'Hospitals & Beds', link: '/hospitals' },
  { label: 'Diagnostic Tests', link: '/diagnostics' },
  { label: 'Emergency Ambulance', link: '/ambulance' }
];

let finalReply = agentOutput;
const hasFailed = !agentOutput || agentOutput.toLowerCase().includes('error in workflow') || agentOutput.toLowerCase().includes('internal server error');

if (!finalReply) {
  finalReply = original.language === 'bangla'
    ? 'দুঃখিত, এই মুহূর্তে তথ্য সংগ্রহ করা সম্ভব হয়নি। অনুগ্রহ করে আমাদের ডিরেক্টরি ব্রাউজ করুন অথবা সরাসরি হেল্পলাইনে যোগাযোগ করুন।'
    : 'Sorry, I could not retrieve that healthcare information right now. Please browse our Doctor or Diagnostic directory.';
}

if (original.isEmergency && !finalReply.includes('999')) {
  finalReply = '⚠️ জরুরি সতর্কতা: যদি রোগীর অবস্থা সংকটজনক হয় (তীব্র বুকে ব্যথা, শ্বাসকষ্ট, অতিরিক্ত রক্তক্ষরণ বা অজ্ঞান), অবিলম্বে ৯৯৯ নম্বরে কল করুন অথবা রাজশাহী মেডিকেল কলেজ হাসপাতাল (RMCH) জরুরি বিভাগে যান।\\n\\n' + finalReply;
}

return [{
  json: {
    success: !hasFailed,
    reply: finalReply,
    source: 'n8n_rag_central_agent',
    language: original.language || 'banglish',
    suggestedActions: suggestions,
    metadata: {
      agentModel: 'gemini-3.5-flash',
      sessionId: original.sessionId || 'session_default',
      timestamp: new Date().toISOString()
    }
  }
}];`
      },
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [800, 0],
      id: "format-response",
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
      position: [1040, 0],
      id: "respond-to-webhook",
      name: "Return to Niramoy"
    },
    {
      parameters: {
        rule: {
          interval: [
            {
              field: "cronExpression",
              expression: "0 */6 * * *"
            }
          ]
        }
      },
      type: "n8n-nodes-base.scheduleTrigger",
      typeVersion: 1.2,
      position: [0, 440],
      id: "schedule-sync-trigger",
      name: "Every 6 Hours Sync"
    },
    {
      parameters: {},
      type: "n8n-nodes-base.manualTrigger",
      typeVersion: 1,
      position: [0, 600],
      id: "manual-sync-trigger",
      name: "Manual RAG Sync Trigger"
    },
    {
      parameters: {
        method: "POST",
        url: "https://medicare-rajshahi.onrender.com/api/rag/sync",
        sendHeaders: true,
        headerParameters: {
          parameters: [
            {
              name: "Content-Type",
              value: "application/json"
            },
            {
              name: "x-n8n-webhook-secret",
              value: "niramoy_secure_webhook_secret_2026"
            }
          ]
        },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={\n  \"force\": false,\n  \"category\": \"all\"\n}",
        options: {
          timeout: 120000
        }
      },
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [260, 520],
      id: "execute-knowledge-sync",
      name: "Execute Incremental Sync"
    },
    {
      parameters: {
        jsCode: `// Log synchronization audit results
const sync = $input.first()?.json || {};
return [{
  json: {
    syncSuccess: sync.success === true,
    summary: sync.syncResult?.summary || {},
    categories: sync.syncResult?.categories || [],
    loggedAt: new Date().toISOString()
  }
}];`
      },
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [520, 520],
      id: "log-sync-results",
      name: "Log Sync Results"
    }
  ],
  connections: {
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
    "Google Gemini 3.5 Flash": {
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
    "RAG Knowledge Retrieval Tool": {
      ai_tool: [
        [
          {
            node: "Niramoy Central RAG Agent",
            type: "ai_tool",
            index: 0
          }
        ]
      ]
    },
    "Live Doctor Search Tool": {
      ai_tool: [
        [
          {
            node: "Niramoy Central RAG Agent",
            type: "ai_tool",
            index: 0
          }
        ]
      ]
    },
    "Live Hospital & Bed Tool": {
      ai_tool: [
        [
          {
            node: "Niramoy Central RAG Agent",
            type: "ai_tool",
            index: 0
          }
        ]
      ]
    },
    "Diagnostic Price Tool": {
      ai_tool: [
        [
          {
            node: "Niramoy Central RAG Agent",
            type: "ai_tool",
            index: 0
          }
        ]
      ]
    },
    "Medicine & Stock Tool": {
      ai_tool: [
        [
          {
            node: "Niramoy Central RAG Agent",
            type: "ai_tool",
            index: 0
          }
        ]
      ]
    },
    "Ambulance Dispatch Tool": {
      ai_tool: [
        [
          {
            node: "Niramoy Central RAG Agent",
            type: "ai_tool",
            index: 0
          }
        ]
      ]
    },
    "Appointment Status Tool": {
      ai_tool: [
        [
          {
            node: "Niramoy Central RAG Agent",
            type: "ai_tool",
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
            node: "Execute Incremental Sync",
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
            node: "Execute Incremental Sync",
            type: "main",
            index: 0
          }
        ]
      ]
    },
    "Execute Incremental Sync": {
      main: [
        [
          {
            node: "Log Sync Results",
            type: "main",
            index: 0
          }
        ]
      ]
    }
  },
  active: true,
  settings: {
    executionOrder: "v1"
  }
};

const outputPath = path.resolve(__dirname, '../../n8n-workflows/niramoy-central-rag-all-in-one.json');
fs.writeFileSync(outputPath, JSON.stringify(workflow, null, 2), 'utf8');
console.log('Successfully generated niramoy-central-rag-all-in-one.json with', workflow.nodes.length, 'nodes and', Object.keys(workflow.connections).length, 'connections!');

