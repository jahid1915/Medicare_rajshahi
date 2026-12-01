const crypto = require("crypto");
const sharp = require("sharp");
const Tesseract = require("tesseract.js");
const Medicine = require("../models/Medicine");
const { parseFlexibleMedicineDate } = require("../utils/expiryUtils");
const { storeMedicinePackagingImage } = require("./pharmacyInventoryService");

const BD_MANUFACTURERS = [
  { pattern: /beximco/i, name: "Beximco Pharmaceuticals Ltd." },
  { pattern: /square\s*(?:pharma|plc|ltd)?/i, name: "Square Pharmaceuticals PLC" },
  { pattern: /incepta/i, name: "Incepta Pharmaceuticals Ltd." },
  { pattern: /healthcare\s*pharma/i, name: "Healthcare Pharmaceuticals Ltd." },
  { pattern: /renata/i, name: "Renata PLC" },
  { pattern: /aristopharma/i, name: "Aristopharma Ltd." },
  { pattern: /eskayef|sk\+f|skf/i, name: "Eskayef Pharmaceuticals Ltd." },
  { pattern: /\baci\b/i, name: "ACI Limited" },
  { pattern: /opsonin/i, name: "Opsonin Pharma Ltd." },
  { pattern: /ibn\s*sina/i, name: "The IBN SINA Pharmaceutical Industry PLC" },
  { pattern: /\bacme\b/i, name: "The ACME Laboratories Ltd." },
  { pattern: /drug\s*international/i, name: "Drug International Ltd." },
  { pattern: /radiant/i, name: "Radiant Pharmaceuticals Ltd." },
  { pattern: /popular\s*pharma/i, name: "Popular Pharmaceuticals Ltd." },
  { pattern: /ziska/i, name: "Ziska Pharmaceuticals Ltd." },
  { pattern: /beacon/i, name: "Beacon Pharmaceuticals PLC" },
  { pattern: /general\s*pharma/i, name: "General Pharmaceuticals Ltd." },
  { pattern: /orion\s*pharma/i, name: "Orion Pharma Ltd." },
  { pattern: /unimed\s*unihealth/i, name: "UniMed UniHealth Pharmaceuticals Ltd." }
];

const NOT_DETECTED = "Not detected";

let warmTesseractPromise = null;
let warmIdleTimer = null;
function scheduleWarmWorkerCleanup() {
  if (warmIdleTimer) clearTimeout(warmIdleTimer);
  warmIdleTimer = setTimeout(async () => {
    const p = warmTesseractPromise;
    warmTesseractPromise = null;
    if (p) {
      try {
        const w = await p;
        await w.terminate();
      } catch (_) {}
    }
  }, 5000);
  if (warmIdleTimer.unref) warmIdleTimer.unref();
}
async function getWarmTesseractWorker() {
  if (!warmTesseractPromise) {
    warmTesseractPromise = Tesseract.createWorker("eng", 1, {
      errorHandler: (wErr) =>
        console.warn("[MedicineScanner] Tesseract worker warning:", wErr?.message || wErr)
    }).catch((err) => {
      warmTesseractPromise = null;
      throw err;
    });
  }
  scheduleWarmWorkerCleanup();
  return warmTesseractPromise;
}
async function terminateWarmTesseractWorker() {
  if (warmIdleTimer) clearTimeout(warmIdleTimer);
  const p = warmTesseractPromise;
  warmTesseractPromise = null;
  if (p) {
    try {
      const w = await p;
      await w.terminate();
    } catch (_) {}
  }
}

function sanitizeExtractedValue(val) {
  if (val === null || val === undefined) return NOT_DETECTED;
  let s = String(val).trim();
  s = s.replace(/^(?:wows|ke\}|[\}\]>]+)\s+/i, "").replace(/\s*[>\|]+$/g, "").trim();
  if (!s || /^(?:null|undefined|n\/a|none|unknown|not\s*detected)$/i.test(s)) {
    return NOT_DETECTED;
  }
  return s;
}

function normalizeImageMime(mimeType = "") {
  const lower = String(mimeType).toLowerCase();
  if (lower.includes("png")) return "image/png";
  if (lower.includes("webp")) return "image/webp";
  return "image/jpeg";
}

/**
 * Preprocess packaging image with sharp to boost OCR legibility on glossy strips/boxes.
 */
async function preprocessForOcr(buffer, fast = false) {
  try {
    return await sharp(buffer)
      .rotate()
      .resize({ width: fast ? 960 : 1800, withoutEnlargement: fast, fit: "inside" })
      .grayscale()
      .normalize()
      .sharpen()
      .toBuffer();
  } catch (_) {
    return buffer;
  }
}

/**
 * Parse raw OCR text conservatively without inventing missing details.
 */
function parseOcrTextConservatively(rawText) {
  const text = String(rawText || "").replace(/\r/g, "\n");
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);

  // Batch / LOT number
  let batchNumber = NOT_DETECTED;
  const batchMatch = text.match(/(?:batch(?:\s*no\.?)?|b\.?\s*no\.?|lot(?:\s*no\.?)?)[:\s#-]*([A-Z0-9][A-Z0-9\-\/]{1,20})/i);
  if (batchMatch && batchMatch[1]) {
    batchNumber = batchMatch[1].trim().toUpperCase();
  }

  // MFG date
  let mfgRaw = NOT_DETECTED;
  let mfgIso = "";
  const mfgMatch = text.match(
    /(?:mfg|mfd|manufactured|manf)\.?\s*(?:date)?[:\s#-]*((?:\d{4}[-/]\d{1,2}[-/]\d{1,2})|(?:\d{1,2}[-/]\d{1,2}[-/]\d{2,4})|(?:\d{1,2}[-/]\d{2,4})|(?:[A-Za-z]{3,9}[\s.,-]+\d{2,4}))/i
  );
  if (mfgMatch && mfgMatch[1]) {
    const parsed = parseFlexibleMedicineDate(mfgMatch[1], { asEndOfMonth: false });
    if (parsed) {
      mfgRaw = mfgMatch[1].trim();
      mfgIso = parsed.toISOString().slice(0, 10);
    }
  }

  // EXP date
  let expRaw = NOT_DETECTED;
  let expIso = "";
  const expMatch = text.match(
    /(?:exp(?:iry)?|use\s*before|best\s*before|valid\s*(?:upto|until))\.?\s*(?:date)?[:\s#-]*((?:\d{4}[-/]\d{1,2}[-/]\d{1,2})|(?:\d{1,2}[-/]\d{1,2}[-/]\d{2,4})|(?:\d{1,2}[-/]\d{2,4})|(?:[A-Za-z]{3,9}[\s.,-]+\d{2,4}))/i
  );
  if (expMatch && expMatch[1]) {
    const parsed = parseFlexibleMedicineDate(expMatch[1], { asEndOfMonth: true });
    if (parsed) {
      expRaw = expMatch[1].trim();
      expIso = parsed.toISOString().slice(0, 10);
    }
  }

  // MRP
  let mrp = null;
  const mrpMatch = text.match(/(?:mrp|price|tk|bdt|৳)\s*[:.]?\s*(?:tk|bdt|৳)?\s*(\d+(?:\.\d{1,2})?)/i);
  if (mrpMatch && mrpMatch[1]) {
    const num = Number(mrpMatch[1]);
    if (Number.isFinite(num) && num > 0 && num < 100000) mrp = num;
  }

  // Strength
  let strength = NOT_DETECTED;
  const strMatch = text.match(/\b(\d+(?:\.\d+)?(?:\s*\+\s*\d+(?:\.\d+)?)?\s*(?:mg|mcg|gm?|ml|iu|%))\b/i);
  if (strMatch && strMatch[1]) {
    strength = strMatch[1].replace(/\s+/g, "").toLowerCase();
  }

  // Dosage Form
  let dosageForm = NOT_DETECTED;
  const formMatch = text.match(/\b(tablet|capsule|syrup|suspension|injection|ointment|cream|gel|eye\s*drops|drops|inhaler|spray|sachet|suppository)\b/i);
  if (formMatch && formMatch[1]) {
    dosageForm = formMatch[1].charAt(0).toUpperCase() + formMatch[1].slice(1).toLowerCase();
  }

  // Manufacturer
  let manufacturer = NOT_DETECTED;
  for (const m of BD_MANUFACTURERS) {
    if (m.pattern.test(text)) {
      manufacturer = m.name;
      break;
    }
  }

  // Barcode numeric string (EAN-13 / Code128 digits)
  let barcode = NOT_DETECTED;
  const barMatch = text.match(/\b(\d{8,14})\b/);
  if (barMatch && barMatch[1]) {
    barcode = barMatch[1];
  }

  // Candidate brand/generic lines: skip noise like "' HH", prefer real words >=4 letters
  const candidateTokens = lines
    .map((l) => l.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, "").trim())
    .filter((l) => /[a-zA-Z]{4,}/.test(l) && !/^(mfg|exp|batch|lot|mrp|tk|bdt|\d+)$/i.test(l))
    .slice(0, 6);

  // Pick longest alphabetic token as primary brand candidate rather than short 2-3 char noise
  const bestCandidate = [...candidateTokens].sort((a, b) => b.replace(/[^a-zA-Z]/g, "").length - a.replace(/[^a-zA-Z]/g, "").length)[0] || NOT_DETECTED;

  return {
    brandName: bestCandidate,
    genericName: NOT_DETECTED,
    strength,
    dosageForm,
    manufacturer,
    batchNumber,
    manufacturingDate: mfgIso || mfgRaw,
    manufacturingDateRaw: mfgRaw,
    expiryDate: expIso || expRaw,
    expiryDateRaw: expRaw,
    mrp,
    barcode,
    otherInfo: lines.slice(0, 12).join(" | "),
    confidence: {
      brandName: candidateTokens[0] ? 0.52 : 0,
      genericName: 0,
      manufacturer: manufacturer !== NOT_DETECTED ? 0.8 : 0,
      batchNumber: batchNumber !== NOT_DETECTED ? 0.78 : 0,
      manufacturingDate: mfgIso ? 0.78 : 0,
      expiryDate: expIso ? 0.8 : 0,
      mrp: mrp !== null ? 0.75 : 0
    }
  };
}

/**
 * Call Gemini Vision API (@google/genai) when GEMINI_API_KEY is available.
 */
async function scanWithGeminiVision(files, options = {}) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_KEY || "";
  if (!apiKey) return null;

  const { GoogleGenAI } = require("@google/genai");
  const ai = new GoogleGenAI({ apiKey });
  const fastMode = Boolean(options?.fastOcrMode);
  const candidateModels = fastMode
    ? Array.from(new Set([process.env.GEMINI_VISION_MODEL, "gemini-flash-lite-latest"].filter(Boolean)))
    : Array.from(
        new Set(
          [
            process.env.GEMINI_VISION_MODEL,
            "gemini-flash-lite-latest",
            "gemini-flash-latest"
          ].filter(Boolean)
        )
      );
  const prompt = fastMode
    ? `OCR & medicine reader. Transcribe ONLY clearly visible printed/handwritten text from the image into "extractedText" and identify any visible brandName/genericName/strength/dosageForm/manufacturer/mrp (else "Not detected"). Classify imageType as "medicine_package"|"prescription"|"lab_report"|"handwritten_note"|"document"|"unclear". Never guess unseen words. Return valid JSON ONLY:
{"imageType":string,"extractedText":string,"multiplePackagesDetected":false,"brandName":string,"genericName":string,"strength":string,"dosageForm":string,"category":string,"manufacturer":string,"batchNumber":"Not detected","manufacturingDateRaw":"Not detected","expiryDateRaw":"Not detected","mrp":number|null,"barcode":"Not detected","otherInfo":string,"overallConfidence":number,"confidence":{"brandName":number,"genericName":number,"manufacturer":number,"batchNumber":0,"manufacturingDate":0,"expiryDate":0,"mrp":number},"packages":[]}`
    : `You are a clinical pharmacy & medical document OCR assistant in Bangladesh.
Analyze the provided photo(s) (medicine package/strip, prescription, handwritten note, lab report, or clinical slip) and extract ONLY clearly readable printed or handwritten text.

STRICT ANTI-HALLUCINATION RULES:
1. NEVER invent, guess, or fabricate ANY field or text that is not clearly visible in the image(s).
2. Always transcribe ALL clearly visible printed and handwritten writing verbatim into "extractedText" (keep medicine names, strengths, dosages, doctor notes, test results, and Bangla/English words accurate).
3. Classify "imageType" accurately as one of: "medicine_package", "prescription", "lab_report", "handwritten_note", "document", or "unclear".
4. Populate brandName/genericName/strength/dosageForm/manufacturer ONLY if a specific medicine product package or clear single medicine label is shown (otherwise set them to "Not detected").
5. Recognize Bangladeshi pharmaceutical manufacturers (Beximco, Square, Incepta, Healthcare Pharmaceuticals, Renata, Aristopharma, Eskayef, ACI, Opsonin, Acme, Ibn Sina, Radiant, Drug International, etc.) and date formats like "EXP: 12/2027", "DEC 2027", "MFG: 01/2026", "2027-12-31".
6. Return ONLY valid JSON with this exact structure (no markdown fences):
{
  "imageType": string,
  "extractedText": string,
  "multiplePackagesDetected": boolean,
  "brandName": string,
  "genericName": string,
  "strength": string,
  "dosageForm": string,
  "category": string,
  "manufacturer": string,
  "batchNumber": string,
  "manufacturingDateRaw": string,
  "expiryDateRaw": string,
  "mrp": number | null,
  "barcode": string,
  "otherInfo": string,
  "overallConfidence": number,
  "confidence": {
    "brandName": number,
    "genericName": number,
    "manufacturer": number,
    "batchNumber": number,
    "manufacturingDate": number,
    "expiryDate": number,
    "mrp": number
  },
  "packages": [
    {
      "brandName": string,
      "genericName": string,
      "strength": string,
      "dosageForm": string,
      "manufacturer": string,
      "batchNumber": string,
      "manufacturingDateRaw": string,
      "expiryDateRaw": string,
      "mrp": number | null
    }
  ]
}`;

  const parts = [{ text: prompt }];
  for (const file of files) {
    let uploadBuf = file.buffer;
    let uploadMime = normalizeImageMime(file.mimetype);
    if (fastMode && uploadBuf && uploadBuf.length > 25000) {
      try {
        uploadBuf = await sharp(uploadBuf)
          .rotate()
          .resize({ width: 720, height: 720, fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 78 })
          .toBuffer();
        uploadMime = "image/jpeg";
      } catch (_) {}
    }
    parts.push({
      inlineData: {
        mimeType: uploadMime,
        data: uploadBuf.toString("base64")
      }
    });
  }

  let response = null;
  let lastErr = null;
  for (const model of candidateModels) {
    try {
      const apiPromise = ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          temperature: 0.1,
          maxOutputTokens: fastMode ? 180 : undefined,
          responseMimeType: "application/json"
        }
      });
      response = fastMode
        ? await Promise.race([
            apiPromise,
            new Promise((_, reject) => setTimeout(() => reject(new Error("Fast Vision OCR timeout")), 3200))
          ])
        : await apiPromise;
      if (response?.text || response?.candidates?.[0]?.content?.parts?.[0]?.text) {
        break;
      }
    } catch (mErr) {
      lastErr = mErr;
      console.warn(`[MedicineScanner] Gemini model ${model} attempt failed:`, mErr.message);
    }
  }

  if (!response && lastErr) throw lastErr;

  const text = response?.text || response?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  if (!text) return null;

  const cleaned = text.replace(/```json\s*/gi, "").replace(/```/g, "").trim();
  return JSON.parse(cleaned);
}

/**
 * Cross-reference detected brand/generic against MongoDB master Medicine catalog without hallucinating.
 */
async function enrichFromMedicineCatalog(extracted) {
  const brand = sanitizeExtractedValue(extracted.brandName);
  const generic = sanitizeExtractedValue(extracted.genericName);

  if (brand === NOT_DETECTED && generic === NOT_DETECTED) {
    return { catalogMatch: null };
  }

  let catalogMatch = null;
  if (brand !== NOT_DETECTED) {
    const cleanToken = brand.replace(/\s+\d+.*$/, "").trim();
    if (cleanToken.length >= 3) {
      catalogMatch = await Medicine.findOne({
        is_active: true,
        brand_name: new RegExp(`^${cleanToken.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i")
      })
        .select("brand_name generic_name category dosage_form strength manufacturer unit image_url price_per_unit")
        .lean();
    }
  }
  // Collect candidate words from brandName + otherInfo + raw OCR lines, plus fuzzy prefixes (e.g. Secloz0 -> Seclo)
  const rawTokenSources = [
    brand !== NOT_DETECTED ? brand : "",
    extracted.otherInfo && extracted.otherInfo !== NOT_DETECTED ? extracted.otherInfo : "",
    extracted.extractedText || ""
  ].join(" ");
  const words = rawTokenSources
    .split(/[\s|,;/\n\r]+/)
    .map((w) => w.replace(/[^a-zA-Z0-9-]/g, "").trim())
    .filter((w) => w.length >= 4 && /[a-zA-Z]{3,}/.test(w) && !/^(tablet|capsule|syrup|drops|suspension|injection|cream|ointment|pharma|pharmaceuticals|limited|beximco|square|incepta|renata|healthcare|aristopharma|eskayef|opsonin|acme|radiant|batch|expiry|price|strip|pack|medicine|medical|bangladesh|dhaka|care|health|dose|dosage|each|contains|store|below|keep|children)$/i.test(w));

  const tryMatchWord = async (token) => {
    const cleanAlpha = token.replace(/[^a-zA-Z].*$/, "").trim();
    const candidates = Array.from(
      new Set(
        [
          token.replace(/\s+\d+.*$/, "").trim(),
          cleanAlpha,
          cleanAlpha.length >= 6 ? cleanAlpha.slice(0, cleanAlpha.length - 1) : "",
          cleanAlpha.length >= 5 ? cleanAlpha.slice(0, 5) : "",
          cleanAlpha.length >= 4 ? cleanAlpha.slice(0, 4) : ""
        ].filter((t) => t && t.length >= 4)
      )
    );
    for (const c of candidates) {
      const m = await Medicine.findOne({
        is_active: true,
        $or: [
          { brand_name: new RegExp(`^${c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\b|\\s|\\d|$)`, "i") },
          { generic_name: new RegExp(`^${c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\b|\\s|\\d|$)`, "i") }
        ]
      })
        .select("brand_name generic_name category dosage_form strength manufacturer unit image_url price_per_unit unit_price")
        .lean();
      if (m) return m;
    }
    return null;
  };

  if (!catalogMatch && words.length > 0) {
    for (const w of words.slice(0, 10)) {
      const m = await tryMatchWord(w);
      if (m) {
        catalogMatch = m;
        break;
      }
    }
  }

  return { catalogMatch };
}

/**
 * Normalize raw Vision/OCR extraction into verified UI form payload.
 */
function normalizeExtractionResult(raw, catalogMatch, imageUrls) {
  let brandName = sanitizeExtractedValue(raw.brandName);
  if (catalogMatch?.brand_name && (brandName === NOT_DETECTED || !brandName.toLowerCase().includes(catalogMatch.brand_name.toLowerCase().split(" ")[0]))) {
    brandName = catalogMatch.brand_name;
  }
  const genericName =
    sanitizeExtractedValue(raw.genericName) !== NOT_DETECTED
      ? sanitizeExtractedValue(raw.genericName)
      : (catalogMatch?.generic_name || NOT_DETECTED);
  const strength =
    sanitizeExtractedValue(raw.strength) !== NOT_DETECTED
      ? sanitizeExtractedValue(raw.strength)
      : (catalogMatch?.strength || NOT_DETECTED);
  const dosageForm =
    sanitizeExtractedValue(raw.dosageForm) !== NOT_DETECTED
      ? sanitizeExtractedValue(raw.dosageForm)
      : (catalogMatch?.dosage_form || NOT_DETECTED);
  const manufacturer =
    sanitizeExtractedValue(raw.manufacturer) !== NOT_DETECTED
      ? sanitizeExtractedValue(raw.manufacturer)
      : (catalogMatch?.manufacturer || NOT_DETECTED);
  const category =
    sanitizeExtractedValue(raw.category) !== NOT_DETECTED
      ? sanitizeExtractedValue(raw.category)
      : (catalogMatch?.category || "Other");

  const batchNumber = sanitizeExtractedValue(raw.batchNumber);
  const mfgRaw = sanitizeExtractedValue(raw.manufacturingDateRaw || raw.manufacturingDate);
  const expRaw = sanitizeExtractedValue(raw.expiryDateRaw || raw.expiryDate);

  const mfgParsed = mfgRaw !== NOT_DETECTED ? parseFlexibleMedicineDate(mfgRaw, { asEndOfMonth: false }) : null;
  const expParsed = expRaw !== NOT_DETECTED ? parseFlexibleMedicineDate(expRaw, { asEndOfMonth: true }) : null;

  const mrpNum = raw.mrp !== null && raw.mrp !== undefined && Number.isFinite(Number(raw.mrp)) && Number(raw.mrp) > 0
    ? Number(raw.mrp)
    : null;

  const barcode = sanitizeExtractedValue(raw.barcode);
  const otherInfo = sanitizeExtractedValue(raw.otherInfo);

  const conf = raw.confidence || {};
  const fieldConfidence = {
    brandName: brandName === NOT_DETECTED ? 0 : Number(conf.brandName ?? 0.85),
    genericName: genericName === NOT_DETECTED ? 0 : Number(conf.genericName ?? (catalogMatch?.generic_name ? 0.8 : 0.75)),
    manufacturer: manufacturer === NOT_DETECTED ? 0 : Number(conf.manufacturer ?? 0.8),
    batchNumber: batchNumber === NOT_DETECTED ? 0 : Number(conf.batchNumber ?? 0.8),
    manufacturingDate: mfgParsed ? Number(conf.manufacturingDate ?? 0.8) : 0,
    expiryDate: expParsed ? Number(conf.expiryDate ?? 0.8) : 0,
    mrp: mrpNum !== null ? Number(conf.mrp ?? 0.8) : 0
  };

  const overallConfidence = Number(
    raw.overallConfidence ??
      (
        Object.values(fieldConfidence).filter((v) => v > 0).reduce((a, b) => a + b, 0) /
        Math.max(1, Object.values(fieldConfidence).filter((v) => v > 0).length)
      ).toFixed(2)
  );

  const expiryUnclear = !expParsed || (fieldConfidence.expiryDate > 0 && fieldConfidence.expiryDate < 0.6);
  const warnings = [];
  if (expiryUnclear) {
    warnings.push(
      "Expiry date was not clearly detected. Please upload another clearer photo of the expiry stamp or enter it manually."
    );
  }
  if (batchNumber === NOT_DETECTED) {
    warnings.push("Batch/LOT number could not be confidently read. Please verify or enter manually.");
  }
  if (raw.multiplePackagesDetected) {
    warnings.push(
      "Multiple medicine packages detected in image. Please scan each package individually or review and confirm records one by one."
    );
  }

  const packages = Array.isArray(raw.packages)
    ? raw.packages.map((p) => {
        const pMfg = parseFlexibleMedicineDate(p.manufacturingDateRaw, { asEndOfMonth: false });
        const pExp = parseFlexibleMedicineDate(p.expiryDateRaw, { asEndOfMonth: true });
        return {
          brandName: sanitizeExtractedValue(p.brandName),
          genericName: sanitizeExtractedValue(p.genericName),
          strength: sanitizeExtractedValue(p.strength),
          dosageForm: sanitizeExtractedValue(p.dosageForm),
          manufacturer: sanitizeExtractedValue(p.manufacturer),
          batchNumber: sanitizeExtractedValue(p.batchNumber),
          manufacturingDate: pMfg ? pMfg.toISOString().slice(0, 10) : NOT_DETECTED,
          expiryDate: pExp ? pExp.toISOString().slice(0, 10) : NOT_DETECTED,
          mrp: p.mrp !== null && p.mrp !== undefined && Number.isFinite(Number(p.mrp)) ? Number(p.mrp) : null
        };
      })
    : [];

  return {
    scanId: `scan_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
    provider: raw._provider || "ocr",
    overallConfidence,
    confidence: fieldConfidence,
    expiryUnclear,
    multiplePackagesDetected: Boolean(raw.multiplePackagesDetected),
    warnings,
    imageUrl: imageUrls[0] || "",
    imageUrls,
    requiresOwnerVerification: true,
    extracted: {
      medicineName: brandName,
      brandName,
      genericName,
      strength,
      dosageForm,
      category,
      manufacturer,
      batchNumber,
      manufacturingDate: mfgParsed ? mfgParsed.toISOString().slice(0, 10) : NOT_DETECTED,
      manufacturingDateRaw: mfgRaw,
      expiryDate: expParsed ? expParsed.toISOString().slice(0, 10) : NOT_DETECTED,
      expiryDateRaw: expRaw,
      mrp: mrpNum,
      sellingPrice: mrpNum,
      barcode,
      otherInfo,
      matchedCatalogId: catalogMatch?._id || null
    },
    fieldSources: {
      medicineName: brandName === NOT_DETECTED ? "not_detected" : "ai_detected",
      genericName:
        sanitizeExtractedValue(raw.genericName) !== NOT_DETECTED
          ? "ai_detected"
          : catalogMatch?.generic_name
            ? "catalog_matched"
            : "not_detected",
      manufacturer:
        sanitizeExtractedValue(raw.manufacturer) !== NOT_DETECTED
          ? "ai_detected"
          : catalogMatch?.manufacturer
            ? "catalog_matched"
            : "not_detected",
      batchNumber: batchNumber === NOT_DETECTED ? "not_detected" : "ai_detected",
      manufacturingDate: mfgParsed ? "ai_detected" : "not_detected",
      expiryDate: expParsed ? "ai_detected" : "not_detected",
      mrp: mrpNum !== null ? "ai_detected" : "not_detected"
    },
    packages
  };
}

/**
 * Scan one or multiple packaging images and return structured editable extraction.
 * Preserves original images in permanent storage without auto-saving unverified inventory.
 */
async function scanMedicineImages(files = [], options = {}) {
  if (!Array.isArray(files) || files.length === 0) {
    const err = new Error("Please upload or capture at least one medicine package image.");
    err.statusCode = 422;
    throw err;
  }

  // Persist original packaging images unless caller requested zero-latency chat scan
  const imageUrls = [];
  if (!options.skipDiskStore) {
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const url = await storeMedicinePackagingImage(f.buffer, f.mimetype, `scan-${i + 1}`);
      if (url) imageUrls.push(url);
    }
  }

  let rawResult = null;

  // 1. Try Gemini Vision OCR when configured
  try {
    const visionJson = await scanWithGeminiVision(files, options);
    if (visionJson) {
      rawResult = { ...visionJson, _provider: "gemini_vision" };
    }
  } catch (err) {
    console.warn("[MedicineScanner] Gemini Vision fallback to Tesseract OCR:", err.message);
  }

  // 2. Fallback to warm singleton Tesseract OCR when Vision AI is unavailable
  if (!rawResult) {
    let combinedText = "";
    let totalConf = 0;
    let confCount = 0;

    for (const f of files) {
      try {
        if (!f?.buffer || f.buffer.length < 100) continue;
        const meta = await sharp(f.buffer).metadata().catch(() => null);
        if (!meta || (meta.width || 0) < 12 || (meta.height || 0) < 12) continue;

        const pre = await preprocessForOcr(f.buffer, Boolean(options.fastOcrMode));
        const pngBuffer = await sharp(pre).png().toBuffer().catch(() => null);
        if (!pngBuffer) continue;

        const worker = await getWarmTesseractWorker();
        const ocr = await worker.recognize(pngBuffer);
        if (ocr?.data?.text) combinedText += "\n" + ocr.data.text;
        if (typeof ocr?.data?.confidence === "number" && ocr.data.confidence > 0) {
          totalConf += ocr.data.confidence / 100;
          confCount++;
        }
      } catch (err) {
        console.warn("[MedicineScanner] Tesseract warning:", err?.message || err);
      }
    }

    const parsed = parseOcrTextConservatively(combinedText);
    rawResult = {
      ...parsed,
      imageType: parsed.brandName !== NOT_DETECTED ? "medicine_package" : (combinedText.trim() ? "document" : "unclear"),
      extractedText: combinedText.trim(),
      _ocrRawText: combinedText.trim(),
      overallConfidence: confCount > 0 ? Number((totalConf / confCount).toFixed(2)) : 0,
      _provider: "tesseract_ocr"
    };
  }

  const shouldMatchMedicine = !rawResult.imageType || rawResult.imageType === "medicine_package";
  const { catalogMatch } = shouldMatchMedicine ? await enrichFromMedicineCatalog(rawResult) : { catalogMatch: null };
  const normalized = normalizeExtractionResult(rawResult, catalogMatch, imageUrls);
  normalized.imageType = rawResult.imageType || (normalized.extracted?.brandName !== NOT_DETECTED ? "medicine_package" : "document");
  normalized.extractedText = String(rawResult.extractedText || rawResult._ocrRawText || "").trim();
  return normalized;
}

module.exports = {
  scanMedicineImages,
  parseOcrTextConservatively,
  normalizeExtractionResult,
  terminateWarmTesseractWorker,
  NOT_DETECTED
};
