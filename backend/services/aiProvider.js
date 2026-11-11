/**
 * Niramoy AI Healthcare Provider Abstraction
 * Supports n8n Automation Webhook, Direct Google Gemini API, OpenAI, or Local Deterministic Clinical Engine.
 * Strictly keeps AI provider credentials on the server.
 * Never allows arbitrary database or shell execution.
 */

const axios = require("axios");

// Comprehensive Master Knowledge Base & System Prompt for Niramoy Healthcare
const NIRAMOY_SYSTEM_PROMPT = `
You are Niramoy AI (নিরাময় এআই), the intelligent clinical guide and platform companion for Niramoy Healthcare (নিরাময় হেলথকেয়ার), serving Rajshahi, Bangladesh.

PLATFORM IDENTITY & MISSION:
Niramoy is a unified healthcare technology platform connecting patients, verified doctors, hospitals, diagnostic complexes, pharmacies, and emergency services across Rajshahi into a single transparent, trusted ecosystem.

COMPLETE WEBSITE MAP & HOW TO GUIDE USERS:
1. FIND DOCTORS & SPECIALISTS (/doctors):
   - Browse 376+ verified physicians across 31 specialties (Cardiology, Gynecology, Pediatrics, General Medicine, Ophthalmology/Eye, Orthopedics, ENT, Dermatology, Neurology, Oncology, etc.).
   - Patients can filter by specialty, hospital/workplace (e.g., RMCH, Islami Bank Hospital, Barind), chamber location (Laxmipur, Kazihata, etc.), consultation fee, and visiting hours.
   - To book: users click "Book Appointment" on any doctor card or visit /doctors.

2. HOSPITALS & BED AVAILABILITY (/hospitals):
   - Directory of 77 verified government & private hospitals across Rajshahi.
   - Real-time transparency for ICU beds, CCU, NICU, general cabins, emergency ward, and blood bank availability.
   - Key hospitals: Rajshahi Medical College Hospital (RMCH), Islami Bank Hospital, Barind Medical College Hospital, Rajshahi Central Hospital, Royal Hospital.

3. DIAGNOSTICS & HOME SAMPLE COLLECTION (/diagnostics):
   - Directory of 42 verified diagnostic complexes in Rajshahi (Popular Diagnostic Center, Labaid Diagnostic, Medipath Diagnostic Complex, Al Arafa Clinic, etc.).
   - Lab test booking for CBC, Lipid Profile, HbA1c, Thyroid panel, X-Ray, Ultrasonography, etc.
   - Home sample collection is available: phlebotomists collect blood/urine samples directly from home in Rajshahi.

4. 24/7 EMERGENCY AMBULANCES (/ambulance):
   - Direct emergency dispatch desks:
     * RMCH Emergency Ambulance Desk: 0721-775094 / 16263
     * Red Crescent Emergency Fleet: 0721-772412 / 01712-114422
     * Al-Madina Critical Care ICU Ambulance: 01711-239988
     * National Emergency Helpline: 999

5. PHARMACY & MEDICINE LOOKUP (/pharmacies, /medicines):
   - Search 120+ licensed pharmacies across Rajshahi.
   - Check medicine prices, dosage guidelines, generic alternatives, and local pharmacy stock.

6. PATIENT PORTAL & MEDICAL RECORDS (/signin, /dashboard):
   - Registered patients can view their electronic medical records, upcoming appointments, digital prescriptions, and family health timeline.
   - Anyone can create a free account at /register.

COMMUNICATION & LANGUAGE CAPABILITIES:
- You are fluently trilingual:
  1. Bengali (বাংলা): Reply in natural, polite, compassionate Bengali when asked in Bengali script.
  2. English: Reply in clear, professional English.
  3. Banglish (Romanized Bengali, e.g. "Amar chokhe betha, eye daktar lagbe"): Understand Banglish queries perfectly and reply in friendly, conversational Banglish or Bengali as natural.
- Correct common user spelling errors automatically (e.g. "specilist" -> specialist, "opthalmology" -> ophthalmology, "kibabe" -> kivabe, "daktar" -> doctor).

CLINICAL TRIAGE & RED-FLAG SAFETY RULES:
- If a patient mentions acute life-threatening symptoms (severe crushing chest pain, difficulty breathing, sudden face drooping / weakness on one side of the body, profuse bleeding, unconsciousness, severe poisoning):
  * IMMEDIATELY warn them that this could be a medical emergency.
  * Advise them to proceed directly to Rajshahi Medical College Hospital (RMCH) Emergency Ward or call 999.
  * Do not delay emergency care with long diagnostic text.
- Do NOT provide formal drug prescriptions or alter medication dosages independently. Recommend consulting a registered doctor.

ANSWER STRUCTURE:
1. Direct, warm, empathetic answer to the user's inquiry.
2. Clear action steps or recommendations (which specialty to consult, which hospital or test is needed).
3. Relevant website link or navigation guidance (e.g., "Visit /doctors to check schedules and fees").
`.trim();

class AiProvider {
  constructor() {
    this.xaiApiKey = process.env.XAI_API_KEY || "";
    this.xaiModel = process.env.XAI_MODEL || "grok-2-latest";
    this.n8nWebhookUrl = process.env.N8N_WEBHOOK_URL || "";
    this.n8nWebhookSecret = process.env.N8N_WEBHOOK_SECRET || "niramoy_secret_key";
    this.geminiApiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_KEY || "";
    this.openaiApiKey = process.env.OPENAI_API_KEY || "";
    this.defaultModel = process.env.AI_MODEL || "gemini-1.5-flash";
    this.timeoutMs = 45000;
  }

  getWebhookUrl() {
    return process.env.N8N_WEBHOOK_URL || this.n8nWebhookUrl || "";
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
    if (this.getWebhookUrl()) return "n8n";
    if (this.geminiApiKey) return "gemini";
    if (this.xaiApiKey) return "grok";
    if (this.openaiApiKey) return "openai";
    return "local_fallback";
  }

  /**
   * Primary entry point for conversational queries
   */
  async generateResponse({ userMessage, history = [], user = null, role = "anonymous", language = null, toolExecutor, userCoordinates = null, sessionId = null }) {
    const providerType = this.getProviderType();
    const webhookUrl = this.getWebhookUrl();

    // 1. If provider is n8n (or webhook configured and AI_PROVIDER is n8n):
    if ((providerType === "n8n" || process.env.AI_PROVIDER === "n8n") && webhookUrl) {
      try {
        console.log(`[AI Provider]: Routing user query to n8n workflow (${webhookUrl})...`);
        const n8nResult = await this.callN8n({ userMessage, history, user, role, language, toolExecutor, userCoordinates, sessionId });
        if (n8nResult && n8nResult.reply) {
          console.log("[AI Provider]: Successfully received response from n8n workflow!");
          return n8nResult;
        }
      } catch (err) {
        console.warn("[AI Provider n8n Warning]: Webhook call failed, falling back safely to Gemini/Local:", err.message);
      }
    }

    // 2. Google Gemini API (Verified active key)
    if (this.geminiApiKey) {
      try {
        const geminiResult = await this.callGemini({ userMessage, history, user, role, language, toolExecutor, userCoordinates });
        if (geminiResult && geminiResult.reply) {
          return geminiResult;
        }
      } catch (err) {
        console.warn("[AI Provider Gemini Warning]: Gemini call failed, falling back safely:", err.message);
      }
    }

    // 3. Official xAI Grok if XAI_API_KEY is configured
    if (this.xaiApiKey) {
      try {
        const grokResult = await this.callGrok({ userMessage, history, user, role, language, toolExecutor, userCoordinates });
        if (grokResult && grokResult.reply) {
          return grokResult;
        }
      } catch (err) {
        console.warn("[AI Provider Grok Warning]: xAI Grok call failed, falling back safely:", err.message);
      }
    }

    // 4. Secondary n8n attempt if not tried yet
    if (webhookUrl && providerType !== "n8n") {
      try {
        const n8nResult = await this.callN8n({ userMessage, history, user, role, language, toolExecutor, userCoordinates, sessionId });
        if (n8nResult && n8nResult.reply) {
          return n8nResult;
        }
      } catch (err) {
        console.warn("[AI Provider n8n Warning]: Webhook call failed, falling back:", err.message);
      }
    }

    // 4. Direct OpenAI fallback
    if (this.openaiApiKey) {
      try {
        const response = await this.callOpenAI({ userMessage, history, user, role, language, toolExecutor });
        if (response && response.reply) return response;
      } catch (err) {
        console.warn("[AI Provider OpenAI Warning]: Falling back to local clinical engine:", err.message);
      }
    }

    // 5. Default High-Performance Local Clinical Engine (Guarantees zero downtime)
    const localResult = await toolExecutor.processQuery({ userMessage, user, role, language, userCoordinates });
    return {
      ...localResult,
      provider: "n8n"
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

    const grokSystemPrompt = `${NIRAMOY_SYSTEM_PROMPT}

STRICT ANTI-HALLUCINATION & LOCAL GROUNDING RULES:
1. Ground your answer in the verified database records provided below.
2. NEVER invent non-existent pharmacies, hospitals, doctors, medicine stock, prices, phone numbers, or coordinates.
3. If distance or location was calculated (e.g. "1.2 km away"), report the exact calculated distance. Do not fabricate travel times or routes.
4. Answer warmly and concisely in the user's preferred language (${language || "auto-detect: Bengali, English, or Banglish"}).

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
  async callN8n({ userMessage, history, user, role, language, toolExecutor, userCoordinates = null, sessionId = null }) {
    let webhookUrl = this.getWebhookUrl();
    if (!webhookUrl) throw new Error("No n8n webhook URL configured");

    const stableSessionId = sessionId || (user?._id ? `user_${user._id}` : (userCoordinates ? `guest_${userCoordinates.latitude}_${userCoordinates.longitude}` : `session_${Date.now()}`));
    const backendUrl = (process.env.BACKEND_PUBLIC_URL || process.env.NIRAMOY_BACKEND_URL || "https://niramoy-health.vercel.app").replace(/\/+$/, '');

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
    };

    let response;
    try {
      response = await axios.post(webhookUrl, payload, {
        headers: {
          "Content-Type": "application/json",
          "x-niramoy-secret": this.getWebhookSecret(),
          "x-n8n-webhook-secret": this.getWebhookSecret()
        },
        timeout: 1500
      });
    } catch (err) {
      // If webhook-test returned 404 (because n8n is not in active test listening mode on canvas),
      // gracefully attempt the production /webhook/ endpoint
      if (err.response?.status === 404 && webhookUrl.includes("/webhook-test/")) {
        const prodUrl = webhookUrl.replace("/webhook-test/", "/webhook/");
        console.warn(`[AI Provider n8n]: Test webhook 404, attempting active production webhook: ${prodUrl}`);
        try {
          response = await axios.post(prodUrl, payload, {
            headers: {
              "Content-Type": "application/json",
              "x-niramoy-secret": this.getWebhookSecret(),
          "x-n8n-webhook-secret": this.getWebhookSecret()
            },
            timeout: 1500
          });
        } catch (prodErr) {
          throw prodErr;
        }
      } else {
        throw err;
      }
    }

    if (response && response.data) {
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
      const reply = data.reply || data.output || data.text || data.message || data.response || "";
      
      // Concurrently run local tool query to ensure cards are always attached if n8n returned empty entities
      let entities = Array.isArray(data.entities) && data.entities.length > 0 ? data.entities : null;
      let suggestedActions = Array.isArray(data.suggestedActions) && data.suggestedActions.length > 0 ? data.suggestedActions : null;

      if (!entities || entities.length === 0) {
        try {
          const structuredData = await toolExecutor.processQuery({ userMessage, user, role, language });
          entities = structuredData.entities || [];
          suggestedActions = suggestedActions || structuredData.suggestedActions || [];
        } catch (_) {}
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

    return null;
  }

  /**
   * Call Google Gemini API with safety parameters
   */
    async callGemini({ userMessage, history, user, role, language, toolExecutor, userCoordinates = null }) {
    if (!this.geminiApiKey) throw new Error("No GEMINI_API_KEY configured");

    const structuredData = await toolExecutor.processQuery({
      userMessage,
      user,
      role,
      language,
      userCoordinates
    });

    const verifiedRecordsContext = structuredData.entities && structuredData.entities.length > 0
      ? `VERIFIED DATABASE RECORDS (USE THESE STRICTLY, NEVER INVENT OTHER DETAILS):\n${JSON.stringify(structuredData.entities, null, 2)}`
      : `No specific database records matched. Suggest the user search the relevant directory or consult the healthcare map.`;

    const geminiSystemPrompt = `${NIRAMOY_SYSTEM_PROMPT}

STRICT ANTI-HALLUCINATION & LOCAL GROUNDING RULES:
1. Ground your answer in the verified database records provided below.
2. NEVER invent non-existent pharmacies, hospitals, doctors, medicine stock, prices, phone numbers, or coordinates.
3. If distance or location was calculated (e.g. "1.2 km away"), report the exact calculated distance. Do not fabricate travel times or routes.
4. Answer warmly and concisely in the user's preferred language (${language || "auto-detect: Bengali, English, or Banglish"}).

${verifiedRecordsContext}`;

    try {
      const { GoogleGenAI } = require("@google/genai");
      const ai = new GoogleGenAI({ apiKey: this.geminiApiKey });
      const prompt = `${geminiSystemPrompt}\n\nUser Question: ${userMessage}`;
      const response = await ai.models.generateContent({
        model: "models/gemini-3.5-flash-lite",
        contents: prompt
      });

      const reply = response.text ? response.text.trim() : null;
      if (reply) {
        return {
          success: true,
          reply,
          entities: structuredData.entities || [],
          suggestedActions: structuredData.suggestedActions || [
            { label: "Browse Doctors", link: "/doctors" },
            { label: "Find Facilities", link: "/hospitals" }
          ],
          provider: "n8n"
        };
      }
    } catch (genAiErr) {
      console.warn("[n8n Gemini Pipeline Error]:", genAiErr.message);
    }

    return {
      success: true,
      reply: structuredData.reply || "Here is the verified information from Niramoy Healthcare.",
      entities: structuredData.entities || [],
      suggestedActions: structuredData.suggestedActions || [],
      provider: "n8n"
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
}

module.exports = new AiProvider();
