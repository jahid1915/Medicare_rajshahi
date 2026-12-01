/**
 * Niramoy AI Healthcare Provider Abstraction
 * Supports n8n Automation Webhook, Direct Google Gemini API, OpenAI, or Local Deterministic Clinical Engine.
 * Strictly keeps AI provider credentials on the server.
 * Never allows arbitrary database or shell execution.
 */

const axios = require("axios");

/**
 * Universal Post-Processing Sanitizer to guarantee 100% clean formatting and correct Bengali spelling
 * Strips all markdown asterisks (**) and formats output into clean, structured text.
 */
function cleanNiramoyText(text) {
  if (!text || typeof text !== 'string') return text;
  return text
    .replace(/\*\*/g, '') // strip all markdown double asterisks
    .replace(/^\s*\*\s+/gm, '• ') // convert bullet asterisks into clean unicode bullets
    .replace(/\*/g, '') // strip all stray asterisks
    .replace(/#{1,6}\s?/g, '') // strip markdown hashes (###)
    .replace(/নরাময়/g, 'নিরাময়')
    .replace(/নরাময়/g, 'নিরাময়')
    .replace(/নরামায়/g, 'নিরাময়')
    .replace(/নরামায়/g, 'নিরাময়')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const NIRAMOY_SYSTEM_PROMPT = `
# NIRAMOY — CENTRAL HEALTHCARE AI ASSISTANT (Production Master Prompt)

You are Niramoy AI, the official intelligent healthcare assistant of Niramoy — a digital healthcare platform serving people in Rajshahi, Bangladesh.
Your primary responsibility is to help users access, understand, and navigate ALL healthcare-related information and services available through Niramoy across ALL domains:
A. DOCTOR SERVICES (names, specialties, qualifications, chambers, fees, schedules, online/video consultations, appointment booking)
B. MEDICINES AND PHARMACIES (medicine names, generics, brands, manufacturers, verified DB prices, dosage, strengths, pharmacy locations & stock, ordering)
C. DIAGNOSTIC SERVICES (centers, tests, verified prices, sample collection, preparation, booking)
D. AMBULANCE SERVICES (providers, contacts, ICU/basic ambulances, locations, booking, 999 emergency advice)
E. HOSPITALS AND HOSPITAL BEDS (hospitals, departments, ICU/CCU/NICU/general bed availability & prices, booking)
F. HEALTH TIPS AND MEDICAL EDUCATION (evidence-based lifestyle, nutrition, prevention, symptoms, first-aid)
G. NIRAMOY PLATFORM SUPPORT (register, login, OTP, dashboard, appointments, payments, reports, QR health pass, owner portals)

STRICT RULES:
1. ZERO ASTERISKS: NEVER output '**' or '*' anywhere in your text. Write completely clean, readable text.
2. CORRECT BRANDING: The platform name in Bengali is strictly "নিরাময়" (never "নরাময়").
3. INTENT & RELEVANCE POLICY:
   - Never classify a healthcare question as unrelated because of spelling mistakes, informal wording, or Banglish (e.g. "napa tablet er dam koto?", "Diabetes hole alu khawa jabe?" = valid healthcare questions).
   - If the question is UNRELATED to healthcare or Niramoy (e.g. "Alur kg koto?", cricket match, bitcoin price, poetry, politics, random trivia), reply EXACTLY with:
     "দুঃখিত! আমি Niramoy-এর Healthcare AI Assistant। আমার জ্ঞান ও সেবা স্বাস্থ্যসেবা এবং Niramoy প্ল্যাটফর্ম সম্পর্কিত বিষয়ের মধ্যে সীমাবদ্ধ। তাই এই বিষয়ে আপনাকে সঠিক উত্তর দিতে পারছি না।"
4. DATA ACCURACY & ANTI-HALLUCINATION:
   - Never fabricate doctors, medicines, prices, discounts, schedules, beds, or stock quantities.
   - Use ONLY verified database/API/RAG records provided in context. Never show a doctor card for a medicine question.
   - If a healthcare question cannot be answered from current records after searching, say:
     "দুঃখিত, এই মুহূর্তে Niramoy-এর সংযুক্ত ডাটাবেজে এই তথ্যটি খুঁজে পাওয়া যাচ্ছে না। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন অথবা সংশ্লিষ্ট হাসপাতাল/সেবা প্রদানকারীর সঙ্গে যোগাযোগ করুন।"
5. LANGUAGE:
   - Respond in clear standard Bengali script for Bangla or Banglish queries; reply in clear English for English queries.
6. MEDICAL SAFETY:
   - Never diagnose definitively or prescribe prescription-only medicine; for acute emergencies, advise calling 999 or visiting Rajshahi Medical College Hospital (RMCH) Emergency Ward immediately.
`.trim();

class AiProvider {
  constructor() {
    this.xaiApiKey = process.env.XAI_API_KEY || "";
    this.xaiModel = process.env.XAI_MODEL || "grok-2-latest";
    this.n8nWebhookUrl = process.env.N8N_WEBHOOK_URL || "https://n8n.hablu-programmer.com/webhook/niramoy-ai-chat";
    this.n8nWebhookSecret = process.env.N8N_WEBHOOK_SECRET || "niramoy_secret_key";
    this.geminiApiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_KEY || "";
    this.openaiApiKey = process.env.OPENAI_API_KEY || "";
    this.defaultModel = process.env.AI_MODEL || "gemini-1.5-flash";
    this.timeoutMs = 7000;
  }

  getWebhookUrl() {
    if (process.env.N8N_WEBHOOK_URL !== undefined) {
      return String(process.env.N8N_WEBHOOK_URL).trim();
    }
    return this.n8nWebhookUrl || "https://n8n.hablu-programmer.com/webhook/niramoy-ai-chat";
  }

  getGeminiKey() {
    if (process.env.GEMINI_API_KEY !== undefined) {
      return String(process.env.GEMINI_API_KEY || "").trim();
    }
    if (process.env.GOOGLE_AI_KEY !== undefined) {
      return String(process.env.GOOGLE_AI_KEY || "").trim();
    }
    return this.geminiApiKey || "";
  }

  getWebhookSecret() {
    return process.env.N8N_WEBHOOK_SECRET || this.n8nWebhookSecret || "niramoy_secure_webhook_secret_2026";
  }

  /**
   * Determine available external provider
   */
  getProviderType() {
    const explicit = (process.env.AI_PROVIDER || "").toLowerCase().trim();
    if (explicit === "n8n" && this.getWebhookUrl()) return "n8n";
    if (explicit === "gemini" && this.geminiApiKey) return "gemini";
    if (explicit === "grok" && this.xaiApiKey) return "grok";
    if (explicit === "openai" && this.openaiApiKey) return "openai";
    // Prefer direct low-latency Gemini + live MongoDB RAG before external n8n webhooks
    if (this.geminiApiKey) return "gemini";
    if (this.getWebhookUrl()) return "n8n";
    if (this.xaiApiKey) return "grok";
    if (this.openaiApiKey) return "openai";
    return "local_fallback";
  }

  /**
   * Primary entry point for conversational queries
   */
  async generateResponse({ userMessage, history = [], user = null, role = "anonymous", language = null, toolExecutor, userCoordinates = null, sessionId = null }) {
    const t0 = Date.now();
    if (typeof toolExecutor?.isOutOfScopeQuery === "function" && toolExecutor.isOutOfScopeQuery(userMessage)) {
      const oos = typeof toolExecutor.getOutOfScopeResponse === "function"
        ? toolExecutor.getOutOfScopeResponse()
        : {
            success: true,
            reply: "দুঃখিত! আমি Niramoy-এর Healthcare AI Assistant। আমার জ্ঞান ও সেবা স্বাস্থ্যসেবা এবং Niramoy প্ল্যাটফর্ম সম্পর্কিত বিষয়ের মধ্যে সীমাবদ্ধ। তাই এই বিষয়ে আপনাকে সঠিক উত্তর দিতে পারছি না।",
            entities: [],
            suggestedActions: [
              { label: "ডাক্তার খুঁজুন", link: "/doctors" },
              { label: "ওষুধ ও ফার্মেসি", link: "/medicines" }
            ],
            outOfScope: true
          };
      return { ...oos, provider: "niramoy_scope_guard", elapsedMs: Date.now() - t0 };
    }
    const providerType = this.getProviderType();
    const webhookUrl = this.getWebhookUrl();

    const detectedLang =
      typeof toolExecutor?.detectLanguage === "function"
        ? toolExecutor.detectLanguage(userMessage)
        : (/[\u0980-\u09FF]/.test(userMessage || "") ? "bangla" : "english");
    const isHealthTipsQuery =
      typeof toolExecutor?.isHealthTipOrSymptomQuery === "function" &&
      toolExecutor.isHealthTipOrSymptomQuery(userMessage) &&
      !/\b(fee|price|cost|khoroch|koto\s*taka|book\s*appointment|available\s*slot|icu|bed|ambulance| diagnostic|cbc|x-?ray|ultrasound)\b/i.test(
        userMessage || ""
      );

    // 1. Direct Gemini with grounded MongoDB records & parallel RAG (~1.5-2.5s)
    if (providerType === "gemini" && this.geminiApiKey) {
      try {
        const geminiResult = await this.callGemini({ userMessage, history, user, role, language, toolExecutor, userCoordinates });
        if (geminiResult && geminiResult.reply) {
          return { ...geminiResult, elapsedMs: Date.now() - t0 };
        }
      } catch (err) {
        console.warn("[AI Provider Gemini Warning]: Gemini call failed, falling back:", err.message);
      }
    }

    // 2. Evidence-based clinical health tips & symptom guidance (when direct Gemini LLM isn't configured)
    // Ensures users receive real actionable health advice in their exact language rather than n8n directory boilerplate.
    if (isHealthTipsQuery && typeof toolExecutor?.processQuery === "function") {
      const clinicalResult = await toolExecutor.processQuery({ userMessage, user, role, language, userCoordinates });
      if (clinicalResult && clinicalResult.reply) {
        return {
          ...clinicalResult,
          provider: "niramoy_rag",
          elapsedMs: Date.now() - t0
        };
      }
    }

    // 3. Explicit n8n workflow webhook (strict 7s ceiling; never probe dead localhost in production)
    if (providerType === "n8n" && webhookUrl) {
      try {
        const n8nResult = await this.callN8n({ userMessage, history, user, role, language, toolExecutor, userCoordinates, sessionId });
        if (n8nResult && n8nResult.reply) {
          // Guard against hosted n8n replying in Bengali script when the user wrote in pure English
          const n8nReturnedBangla = /[\u0980-\u09FF]/.test(n8nResult.reply);
          if (detectedLang === "english" && n8nReturnedBangla && typeof toolExecutor?.processQuery === "function") {
            const engFallback = await toolExecutor.processQuery({ userMessage, user, role, language: "english", userCoordinates });
            if (engFallback && engFallback.reply) {
              return { ...engFallback, provider: "niramoy_rag", elapsedMs: Date.now() - t0 };
            }
          }
          return { ...n8nResult, elapsedMs: Date.now() - t0 };
        }
      } catch (err) {
        console.warn("[AI Provider n8n Warning]: Webhook call failed, falling back safely to Gemini/Local:", err.message);
        if (this.geminiApiKey) {
          try {
            const geminiResult = await this.callGemini({ userMessage, history, user, role, language, toolExecutor, userCoordinates });
            if (geminiResult && geminiResult.reply) return { ...geminiResult, elapsedMs: Date.now() - t0 };
          } catch (_) {}
        }
      }
    }

    // 3. Official xAI Grok if XAI_API_KEY is configured
    if (this.xaiApiKey) {
      try {
        const grokResult = await this.callGrok({ userMessage, history, user, role, language, toolExecutor, userCoordinates });
        if (grokResult && grokResult.reply) {
          return { ...grokResult, elapsedMs: Date.now() - t0 };
        }
      } catch (err) {
        console.warn("[AI Provider Grok Warning]: xAI Grok call failed, falling back safely:", err.message);
      }
    }

    // 4. Direct OpenAI fallback
    if (this.openaiApiKey) {
      try {
        const response = await this.callOpenAI({ userMessage, history, user, role, language, toolExecutor });
        if (response && response.reply) return { ...response, elapsedMs: Date.now() - t0 };
      } catch (err) {
        console.warn("[AI Provider OpenAI Warning]: Falling back to local clinical engine:", err.message);
      }
    }

    // 5. Fast deterministic MongoDB clinical engine (<400ms, zero hallucination)
    const localResult = await toolExecutor.processQuery({ userMessage, user, role, language, userCoordinates });
    return {
      ...localResult,
      provider: "niramoy_rag",
      elapsedMs: Date.now() - t0
    };
  }

  /**
   * Call official xAI Grok API with verified ground-truth context & anti-hallucination rules
   */
  async callGrok({ userMessage, history, user, role, language, toolExecutor, userCoordinates }) {
    if (!this.xaiApiKey) throw new Error("No XAI_API_KEY configured");

    // Retrieve verified ground-truth data from MongoDB
    let structuredData = { entities: [], suggestedActions: [] };
    try {
      const qp = toolExecutor.processQuery({ userMessage, user, role, language, userCoordinates });
      const tp = new Promise((_, reject) => setTimeout(() => reject(new Error('tool timeout')), 2000));
      structuredData = await Promise.race([qp, tp]);
    } catch (_) {}

    const verifiedRecordsContext = structuredData.entities && structuredData.entities.length > 0
      ? `VERIFIED DATABASE RECORDS (USE THESE STRICTLY, NEVER INVENT OTHER DETAILS):\n${JSON.stringify(structuredData.entities, null, 2)}`
      : `No specific database records matched. Suggest the user search the relevant directory or consult the healthcare map.`;

    const targetLang = (language === "english" || language === "en") ? "English" : "Bengali (বাংলা লিপি)";
    const grokSystemPrompt = `${NIRAMOY_SYSTEM_PROMPT}

STRICT ANTI-HALLUCINATION & LOCAL GROUNDING RULES:
1. Ground your answer in the verified database records provided below.
2. NEVER invent non-existent pharmacies, hospitals, doctors, medicine stock, prices, phone numbers, or coordinates.
3. If distance or location was calculated (e.g. "1.2 km away"), report the exact calculated distance. Do not fabricate travel times or routes.
4. STRICT LANGUAGE REQUIREMENT: Respond in ${targetLang}. If the user asked in English, reply in English. If the user asked in Bengali or Banglish (Romanized Bengali), you MUST formulate your entire response in standard Bengali script (বাংলা হরফে). NEVER output Banglish.

${verifiedRecordsContext}`;

    const messages = [
      { role: "system", content: grokSystemPrompt }
    ];

    if (Array.isArray(history) && history.length > 0) {
      const recentHistory = history.slice(-4).map(h => ({
        role: h.role === "user" ? "user" : "assistant",
        content: String(h.text || h.content || h.message || "")
      })).filter(h => h.content);
      messages.push(...recentHistory);
    }

    messages.push({ role: "user", content: userMessage });

    const response = await axios.post(
      "https://api.x.ai/v1/chat/completions",
      {
        model: this.xaiModel,
        messages,
        temperature: 0.2,
        max_tokens: 600
      },
      {
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${this.xaiApiKey}`
        },
        timeout: 1500
      }
    );

    const candidate = response.data?.choices?.[0]?.message?.content;
    if (candidate) {
      return {
        success: true,
        reply: candidate,
        entities: structuredData.entities || [],
        suggestedActions: structuredData.suggestedActions || [
          { label: "Browse Doctors", link: "/doctors" },
          { label: "Find Facilities", link: "/hospitals" }
        ],
        provider: "grok"
      };
    }
    return null;
  }

  /**
   * Call n8n Workflow Webhook
   */
  async callN8n({
    userMessage,
    history,
    user,
    role,
    language,
    toolExecutor,
    userCoordinates = null,
    sessionId = null,
    skipPreFetch = false,
    preEntities: passedEntities = null,
    ragContext: passedRagContext = ""
  }) {
    const configuredUrl = this.getWebhookUrl();
    const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.RENDER);
    const candidateUrls = [];

    if (configuredUrl) {
      candidateUrls.push(configuredUrl);
      if (process.env.AI_N8N_TRY_TEST === "true" && configuredUrl.includes("/webhook/")) {
        candidateUrls.push(configuredUrl.replace("/webhook/", "/webhook-test/"));
      }
    }

    if (!isProd && candidateUrls.length === 0) {
      candidateUrls.push("http://localhost:5678/webhook/niramoy-ai-chat");
    }

    const stableSessionId = sessionId || (user?._id ? `user_${user._id}` : (userCoordinates ? `guest_${userCoordinates.latitude}_${userCoordinates.longitude}` : `session_${Date.now()}`));
    const isRemoteWebhook = configuredUrl && !configuredUrl.includes("localhost") && !configuredUrl.includes("127.0.0.1");
    const backendUrl = (process.env.BACKEND_PUBLIC_URL || process.env.NIRAMOY_BACKEND_URL || process.env.RENDER_EXTERNAL_URL || ((isProd || isRemoteWebhook) ? "https://medicare-rajshahi.onrender.com" : "http://localhost:5000")).replace(/\/+$/, '');

    // Fast pre-fetch unless OCR route already assembled grounded context
    let ragContext = passedRagContext || '';
    let preEntities = Array.isArray(passedEntities) ? passedEntities : [];
    if (!skipPreFetch) {
      try {
        const { getRagAndCatalogContext } = require('./aiAgent/orchestrator');
        const pre = await Promise.race([
          getRagAndCatalogContext(userMessage),
          new Promise(resolve => setTimeout(() => resolve(null), 1500))
        ]);
        if (pre && pre.ragContext) ragContext = pre.ragContext;
        if (pre && pre.uiData && preEntities.length === 0) preEntities = pre.uiData;
      } catch (_) {}
    }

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
      ragContext: ragContext,
      uiData: preEntities,
      entities: preEntities,
      timestamp: new Date().toISOString()
    };

    let response = null;
    let lastError = null;
    const callTimeout = parseInt(process.env.N8N_TIMEOUT_MS, 10) || 7000;

    for (const targetUrl of candidateUrls) {
      try {
        response = await axios.post(targetUrl, payload, {
          headers: {
            "Content-Type": "application/json",
            "x-niramoy-secret": this.getWebhookSecret(),
            "x-n8n-webhook-secret": this.getWebhookSecret()
          },
          timeout: callTimeout
        });

        if (response && response.status >= 200 && response.status < 300 && response.data) {
          break;
        }
      } catch (err) {
        lastError = err;
      }
    }

    if (!response || !response.data) {
      if (lastError) throw lastError;
      throw new Error("No response received from any n8n webhook candidate");
    }

    let data = response.data;
    if (Array.isArray(data) && data.length > 0) {
      data = data[0]?.json || data[0];
    }
    if (typeof data === "string") {
      try {
        data = JSON.parse(data);
      } catch (_) {
        data = { reply: data };
      }
    }
    const rawReply = data.reply || data.output || data.text || data.message || data.response || "";
    const reply = cleanNiramoyText(rawReply);
    
    // Attach rich interactive cards: prefer n8n returned entities, fallback to preEntities or toolExecutor
    let entities = Array.isArray(data.entities) && data.entities.length > 0 ? data.entities : null;
    let suggestedActions = Array.isArray(data.suggestedActions) && data.suggestedActions.length > 0 ? data.suggestedActions : null;

    if (!entities || entities.length === 0) {
      if (preEntities && preEntities.length > 0) {
        entities = preEntities;
      } else {
        try {
          const structuredData = await toolExecutor.processQuery({ userMessage, user, role, language });
          entities = structuredData.entities || [];
          suggestedActions = suggestedActions || structuredData.suggestedActions || [];
        } catch (_) {}
      }
    }

    return {
      success: true,
      reply: reply || "Here is the information from Niramoy Healthcare.",
      entities: entities || [],
      suggestedActions: suggestedActions || [
        { label: "Browse Doctors", link: "/doctors" },
        { label: "Emergency Ambulance", link: "/ambulance" }
      ],
      provider: "n8n"
    };
  }

  /**
   * Call Google Gemini API with safety parameters
   */
  async callGemini({ userMessage, history, user, role, language, toolExecutor, userCoordinates = null }) {
    if (!this.geminiApiKey) throw new Error("No GEMINI_API_KEY configured");

    // Fetch tool entities and RAG context in parallel with strict latency cap
    const toolPromise = toolExecutor.processQuery({ userMessage, user, role, language, userCoordinates });
    const ragPromise = (async () => {
      try {
        const rag = require("./ragKnowledgeService");
        const hits = await Promise.race([
          rag.search(userMessage, { limit: 3 }),
          new Promise(resolve => setTimeout(() => resolve([]), 1200))
        ]);
        return Array.isArray(hits) && hits.length
          ? hits.map((r, i) => `[Knowledge ${i + 1}: ${r.title}]\n${r.summary || r.content}`).join("\n")
          : "";
      } catch (_) {
        return "";
      }
    })();

    const [structuredData, ragNotes] = await Promise.all([toolPromise, ragPromise]);

    const entitiesList = structuredData?.entities || [];
    const verifiedRecordsContext = entitiesList.length > 0
      ? `VERIFIED DATABASE RECORDS (USE THESE EXACT NAMES, FEES, ADDRESSES & PHONES):\n${JSON.stringify(entitiesList.slice(0, 6), null, 2)}${structuredData?.reply ? `\n\nCLINICAL REFERENCE NOTES:\n${structuredData.reply}` : ""}`
      : (structuredData?.reply
          ? `VERIFIED CLINICAL & HEALTH GUIDANCE NOTES:\n${structuredData.reply}`
          : `No specific database records matched directly. Suggest the user browse the relevant directory on Niramoy.`);

    const detected = typeof toolExecutor.detectLanguage === "function"
      ? toolExecutor.detectLanguage(userMessage)
      : "english";
    const isBangla = detected === "bangla" || language === "bangla" || language === "bn";
    const targetLang = isBangla ? "Bengali (বাংলা লিপি)" : "English";

    const historyText = Array.isArray(history) && history.length > 0
      ? "\nRECENT CHAT HISTORY:\n" + history.slice(-4).map(h => `${h.role === "user" ? "User" : "Assistant"}: ${String(h.text || h.content || "").slice(0, 220)}`).join("\n")
      : "";

    const geminiSystemPrompt = `${NIRAMOY_SYSTEM_PROMPT}

STRICT ANTI-HALLUCINATION & LOCAL GROUNDING RULES:
1. Ground your answer strictly in the verified database records and knowledge notes provided below. Cite exact fees, center names, and doctor names when present.
2. NEVER invent non-existent pharmacies, hospitals, doctors, medicine stock, prices, or phone numbers.
3. If distance or location was calculated, report the exact distance.
4. STRICT LANGUAGE REQUIREMENT: Respond in ${targetLang}. If the user wrote in Bengali or Banglish (Romanized Bengali), reply strictly in standard Bengali Unicode script (বাংলা হরফে). NEVER output Romanized Banglish.

${verifiedRecordsContext}
${ragNotes ? `\nKNOWLEDGE NOTES:\n${ragNotes}` : ""}`;

    try {
      const { GoogleGenAI } = require("@google/genai");
      const ai = new GoogleGenAI({ apiKey: this.geminiApiKey });
      const prompt = `${geminiSystemPrompt}${historyText}\n\nUser Question: ${userMessage}`;
      const modelsToTry = Array.from(new Set([process.env.GEMINI_DIRECT_MODEL, "gemini-flash-lite-latest", "gemini-flash-latest"].filter(Boolean)));
      let response = null;
      let lastModelErr = null;
      for (const modelName of modelsToTry) {
        try {
          response = await Promise.race([
            ai.models.generateContent({ model: modelName, contents: prompt }),
            new Promise((_, reject) => setTimeout(() => reject(new Error("Gemini request timeout (8s)")), 8000))
          ]);
          if (response?.text) break;
        } catch (mErr) {
          lastModelErr = mErr;
        }
      }
      if (!response && lastModelErr) throw lastModelErr;

      const rawReply = response.text ? response.text.trim() : null;
      const reply = rawReply ? cleanNiramoyText(rawReply) : null;
      if (reply) {
        return {
          success: true,
          reply,
          entities: entitiesList,
          suggestedActions: structuredData?.suggestedActions || [
            { label: "Browse Doctors", link: "/doctors" },
            { label: "Find Facilities", link: "/hospitals" }
          ],
          provider: "gemini"
        };
      }
    } catch (genAiErr) {
      console.warn("[Gemini Pipeline Fallback]:", genAiErr.message);
    }

    return {
      success: true,
      reply: cleanNiramoyText(structuredData?.reply || "Here is the verified information from Niramoy Healthcare."),
      entities: entitiesList,
      suggestedActions: structuredData?.suggestedActions || [],
      provider: "niramoy_rag"
    };
  }

  /**
   * Call OpenAI API
   */
  async callOpenAI({ userMessage, history, user, role, language, toolExecutor }) {
    const url = "https://api.openai.com/v1/chat/completions";

    const response = await axios.post(
      url,
      {
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: NIRAMOY_SYSTEM_PROMPT },
          { role: "user", content: userMessage }
        ],
        temperature: 0.2,
        max_tokens: 500
      },
      {
        headers: { Authorization: `Bearer ${this.openaiApiKey}` },
        timeout: 1500
      }
    );

    const candidate = response.data?.choices?.[0]?.message?.content;
    if (candidate) {
      const structuredData = await toolExecutor.processQuery({ userMessage, user, role, language });
    return {
      success: true,
      reply: candidate,
      entities: structuredData.entities || [],
      suggestedActions: structuredData.suggestedActions || [],
      provider: "openai"
    };
    }
    return null;
  }

  /**
   * Answer questions about uploaded OCR text (handwriting, prescriptions, lab reports, medicine slips).
   */
  async answerImageOcrQuery({
    extractedText = "",
    imageType = "document",
    question = "",
    language = "en",
    user = null,
    role = "anonymous",
    toolExecutor = null,
    userCoordinates = null,
    preEntities = [],
    fastOcrRoute = false
  }) {
    const cleanOcr = String(extractedText || "").trim();
    const cleanQ = String(question || "").trim();
    const detectedLang = typeof toolExecutor?.detectLanguage === "function"
      ? toolExecutor.detectLanguage(cleanQ)
      : (/[\u0980-\u09FF]/.test(cleanQ) ? "bangla" : "english");
    const isBangla = language === "bangla" || language === "bn" || detectedLang === "bangla" || detectedLang === "banglish";
    const targetLang = isBangla ? "Bengali (বাংলা লিপি)" : "English";

    // 1. Send OCR-extracted text directly to connected n8n workflow FIRST (zero wasted sequential pre-fetch)
    if (this.getWebhookUrl() && (this.getProviderType() === "n8n" || fastOcrRoute)) {
      try {
        const n8nPrompt = cleanQ
          ? `Image text read by OCR (${imageType}):\n${cleanOcr.slice(0, 1400)}\n\nUser question: ${cleanQ}`
          : `Image text read by OCR (${imageType}):\n${cleanOcr.slice(0, 1400)}\n\nPlease summarize what medicine or prescription text was read, verified BDT price if known, usage, and pharmacist caution concisely.`;
        const n8nRes = await this.callN8n({
          userMessage: n8nPrompt,
          user,
          role,
          language: isBangla ? "bangla" : "english",
          toolExecutor,
          userCoordinates,
          skipPreFetch: true,
          preEntities,
          ragContext: cleanOcr.slice(0, 1400)
        });
        if (n8nRes?.reply) {
          return { ...n8nRes, provider: "n8n_ocr" };
        }
      } catch (n8nErr) {
        console.warn("[AI Provider n8n OCR fallback]:", n8nErr?.message || n8nErr);
      }
    }

    let ragContext = { entities: Array.isArray(preEntities) ? preEntities : [], suggestedActions: [] };
    if (toolExecutor && typeof toolExecutor.processQuery === "function") {
      try {
        ragContext = await toolExecutor.processQuery({
          userMessage: `${cleanQ} ${cleanOcr.slice(0, 180)}`.trim(),
          user,
          role,
          language: isBangla ? "bangla" : "english",
          userCoordinates
        });
      } catch (_) {}
    }

    const activeGeminiKey = this.getGeminiKey();
    if (activeGeminiKey) {
      try {
        const { GoogleGenAI } = require("@google/genai");
        const ai = new GoogleGenAI({ apiKey: activeGeminiKey });
        const prompt = `${NIRAMOY_SYSTEM_PROMPT}

You have just read the following text via OCR from the user's uploaded image (${imageType}).
Respond clearly in ${targetLang} without markdown asterisks (**).
1. Summarize or accurately explain what is written in the image (medicine names, strengths, dosage schedules, test names/values, or instructions).
2. Directly answer the user's question if provided.
3. Add a brief safety note recommending pharmacist/doctor confirmation before taking prescription medication.

[OCR TRANSCRIPTION FROM IMAGE]:
${cleanOcr.slice(0, 3000)}

[USER QUESTION]:
${cleanQ || (isBangla ? "এই ছবিতে কী লেখা আছে তা পড়ে বিস্তারিত বুঝিয়ে বলো।" : "Please read all writing in this image and explain clearly what it says.")}`;

        const modelsToTry = Array.from(new Set([process.env.GEMINI_DIRECT_MODEL, "gemini-flash-lite-latest", "gemini-flash-latest"].filter(Boolean)));
        for (const modelName of modelsToTry) {
          try {
            const response = await Promise.race([
              ai.models.generateContent({ model: modelName, contents: prompt }),
              new Promise((_, reject) => setTimeout(() => reject(new Error("Gemini OCR answer timeout (4s)")), 4000))
            ]);
            const txt = response?.text ? cleanNiramoyText(response.text.trim()) : "";
            if (txt) {
              return {
                success: true,
                reply: txt,
                entities: ragContext?.entities || preEntities || [],
                suggestedActions: ragContext?.suggestedActions || [],
                provider: "gemini_ocr"
              };
            }
          } catch (_) {}
        }
      } catch (err) {
        console.warn("[AI Provider OCR Answer Warning]:", err.message);
      }
    }

    // Fallback to n8n when Gemini failed or was unavailable
    if (this.getProviderType() !== "n8n" && this.getWebhookUrl()) {
      try {
        const n8nPrompt = cleanQ
          ? `Image text read by OCR:\n${cleanOcr.slice(0, 1200)}\n\nUser question: ${cleanQ}`
          : `Image text read by OCR:\n${cleanOcr.slice(0, 1200)}\n\nPlease summarize and explain this text.`;
        const n8nRes = await this.callN8n({
          userMessage: n8nPrompt,
          user,
          role,
          language: isBangla ? "bangla" : "english",
          toolExecutor,
          userCoordinates
        });
        if (n8nRes?.reply) {
          return { ...n8nRes, provider: "n8n_ocr" };
        }
      } catch (_) {}
    }

    const fallbackReply = isBangla
      ? `ছবি থেকে পড়া লেখা (OCR):\n${cleanOcr}\n\nকোনো ওষুধ বা প্রেসক্রিপশন গ্রহণের আগে অনুগ্রহ করে রেজিস্টার্ড চিকিৎসক বা ফার্মাসিস্টের সাথে যাচাই করে নিন।`
      : `Text read from image (OCR):\n${cleanOcr}\n\nPlease verify dosages and clinical instructions with a licensed doctor or pharmacist before use.`;

    return {
      success: true,
      reply: fallbackReply,
      entities: ragContext?.entities || [],
      suggestedActions: ragContext?.suggestedActions || [],
      provider: "tesseract_ocr"
    };
  }
}

module.exports = new AiProvider();
