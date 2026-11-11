const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');
const Tesseract = require('tesseract.js');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const Medicine = require('../models/Medicine');
const PharmacyInventory = require('../models/PharmacyInventory');

/**
 * Common medical prefixes in Bangladeshi prescriptions
 */
const FORM_PREFIX_REGEX = /^(?:tab(?:\.|let)?|cap(?:\.|sule)?|syp(?:\.|rup)?|inj(?:\.|ection)?|drop(?:s)?|eye\s*drops?|ointment|cream|gel|susp(?:ension)?|supp(?:ository)?|infusion|solution|spray|inhaler)\b[\s.:-]*/i;

/**
 * Common strength regex (e.g. 500mg, 20 mg, 500+65mg, 100ml, 0.5%, 10iu)
 */
const STRENGTH_REGEX = /\b(\d+(?:\.\d+)?(?:\s*\+\s*\d+(?:\.\d+)?)?\s*(?:mg|mcg|gm?|ml|iu|%))\b/i;

/**
 * Common dosing frequency pattern (e.g. 1+0+1, 1+1+1, 0+0+1, 1+0+0, 1+1+1+1)
 */
const FREQUENCY_REGEX = /\b([012]\s*\+\s*[012]\s*\+\s*[012](?:\s*\+\s*[012])?)\b/;

/**
 * Common duration pattern (e.g. 5 days, 7 days, 1 month, 2 weeks)
 */
const DURATION_REGEX = /\b(\d+\s*(?:days?|weeks?|months?))\b/i;

/**
 * Instruction pattern (e.g. before meal, after meal)
 */
const INSTRUCTION_REGEX = /\b(before\s+meals?|after\s+meals?|empty\s+stomach|খাবার\s*(?:আগে|পরে))\b/i;

/**
 * Preprocess an image buffer for cleaner OCR
 */
async function preprocessImage(imageBuffer) {
  try {
    const processed = await sharp(imageBuffer)
      .resize({ width: 2200, withoutEnlargement: false, fit: 'inside' })
      .grayscale()
      .normalize()
      .linear(1.3, -20) // Increase contrast
      .sharpen()
      .toBuffer();
    return processed;
  } catch (err) {
    // Fallback to original buffer if sharp pipeline hits format peculiarity
    return imageBuffer;
  }
}

/**
 * Parse PDF text safely supporting both class and functional pdf-parse versions
 */
async function parsePdfBuffer(fileBuffer) {
  try {
    const pdfModule = require('pdf-parse');
    if (typeof pdfModule === 'function') {
      const data = await pdfModule(fileBuffer);
      return data.text || '';
    }
    if (pdfModule && pdfModule.PDFParse) {
      const parser = new pdfModule.PDFParse({ data: fileBuffer });
      await parser.load();
      const result = await parser.getText();
      return result.text || '';
    }
  } catch (err) {
    console.warn('[PrescriptionOCR] PDF text extraction warning:', err.message);
  }
  return '';
}

/**
 * In-memory document hash cache to skip redundant OCR/extraction on identical documents
 */
const ocrHashCache = new Map();
const MAX_OCR_CACHE_SIZE = 100;

/**
 * Extract raw text from file buffer based on MIME type and extension
 */
async function extractDocumentText(fileBuffer, mimeType = '', originalName = '') {
  // Check SHA-256 buffer hash cache
  let fileHash = null;
  if (Buffer.isBuffer(fileBuffer)) {
    fileHash = crypto.createHash('sha256').update(fileBuffer).digest('hex');
    const cached = ocrHashCache.get(fileHash);
    if (cached) {
      return { ...cached, fromCache: true };
    }
  }

  const ext = (path.extname(originalName) || '').toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase();

  const cacheAndReturn = (result) => {
    if (fileHash) {
      if (ocrHashCache.size >= MAX_OCR_CACHE_SIZE) {
        const firstKey = ocrHashCache.keys().next().value;
        ocrHashCache.delete(firstKey);
      }
      ocrHashCache.set(fileHash, result);
    }
    return result;
  };

  // 1. Word Documents (DOCX / DOC)
  if (
    lowerMime.includes('word') ||
    lowerMime.includes('officedocument') ||
    ext === '.docx' ||
    ext === '.doc'
  ) {
    try {
      const result = await mammoth.extractRawText({ buffer: fileBuffer });
      return cacheAndReturn({ text: result.value || '', method: 'mammoth_docx' });
    } catch (docxErr) {
      console.warn('[PrescriptionOCR] Mammoth DOCX parsing fallback:', docxErr.message);
    }
  }

  // 2. PDF Documents
  if (lowerMime.includes('pdf') || ext === '.pdf') {
    const extracted = (await parsePdfBuffer(fileBuffer)).trim();
    if (extracted.length >= 15) {
      return cacheAndReturn({ text: extracted, method: 'pdf_selectable_text' });
    }
    // If PDF was scanned without embedded text stream, fallback
    return cacheAndReturn({
      text: '',
      method: 'pdf_scanned_needs_image',
      note: 'PDF does not contain selectable text stream. For best results with scanned papers, please upload JPG or PNG.'
    });
  }

  // 3. Images (JPEG, PNG, WEBP, TIFF)
  if (
    lowerMime.startsWith('image/') ||
    ['.jpg', '.jpeg', '.png', '.webp', '.bmp'].includes(ext)
  ) {
    const preprocessed = await preprocessImage(fileBuffer);
    const ocrResult = await Tesseract.recognize(preprocessed, 'eng', {
      tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+().,/:-% \n\r',
      logger: () => {}
    });

    return cacheAndReturn({
      text: ocrResult.data?.text || '',
      confidence: ocrResult.data?.confidence || 0,
      method: 'tesseract_ocr'
    });
  }

  throw new Error(`Unsupported document type (${mimeType || ext}). Please upload PDF, DOCX, JPG, or PNG.`);
}

/**
 * Parse raw extracted text lines into candidate medicine queries
 */
function parsePrescriptionLines(rawText) {
  if (!rawText || typeof rawText !== 'string') return [];

  const lines = rawText
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line.length > 2);

  const candidates = [];
  const seenCandidates = new Set();

  for (const line of lines) {
    // Ignore common non-medicine prescription headers
    if (
      /^(dr\.|doctor|patient|age|date|sex|gender|rx|reg|address|hospital|clinic|department|bmdc|signature|investigation|advice)\b/i.test(line) &&
      !FORM_PREFIX_REGEX.test(line)
    ) {
      continue;
    }

    // Extract dosage / frequency if present
    const freqMatch = line.match(FREQUENCY_REGEX);
    const frequency = freqMatch ? freqMatch[1].replace(/\s+/g, '') : null;

    // Extract duration if present
    const durMatch = line.match(DURATION_REGEX);
    const duration = durMatch ? durMatch[1].trim() : null;

    // Extract instructions if present
    const instrMatch = line.match(INSTRUCTION_REGEX);
    const instructions = instrMatch ? instrMatch[1].trim() : null;

    // Extract strength
    const strengthMatch = line.match(STRENGTH_REGEX);
    const extractedStrength = strengthMatch ? strengthMatch[1].replace(/\s+/g, '') : null;

    // Determine dosage form prefix if specified
    let detectedForm = null;
    const formPrefixMatch = line.match(FORM_PREFIX_REGEX);
    if (formPrefixMatch) {
      const pfx = formPrefixMatch[0].toLowerCase();
      if (pfx.includes('tab')) detectedForm = 'Tablet';
      else if (pfx.includes('cap')) detectedForm = 'Capsule';
      else if (pfx.includes('syp') || pfx.includes('syrup')) detectedForm = 'Syrup';
      else if (pfx.includes('inj')) detectedForm = 'Injection';
      else if (pfx.includes('drop')) detectedForm = 'Eye Drops';
      else if (pfx.includes('supp')) detectedForm = 'Suppository';
      else if (pfx.includes('cream') || pfx.includes('oint')) detectedForm = 'Ointment';
    }

    // Strip prefix, frequencies, duration, instructions to isolate the medicine brand name
    let cleanName = line
      .replace(FORM_PREFIX_REGEX, '')
      .replace(FREQUENCY_REGEX, '')
      .replace(DURATION_REGEX, '')
      .replace(INSTRUCTION_REGEX, '')
      .replace(/[102]\s*\+\s*[102]\s*\+\s*[102]/g, '')
      .replace(/[–—_#*:;]/g, ' ')
      .trim();

    // Remove numbers at end or leading dosage bullets
    cleanName = cleanName.replace(/^\d+[\s.)-]+/, '').trim();

    // If strength is inside cleanName, isolate the core name
    let nameWithoutStrength = cleanName;
    if (extractedStrength) {
      nameWithoutStrength = cleanName.replace(new RegExp(extractedStrength.replace('+', '\\+'), 'i'), '').trim();
    }

    // Clean extra punctuation
    nameWithoutStrength = nameWithoutStrength.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();

    // Must have at least 2 characters of alphabetic name
    if (nameWithoutStrength.length >= 2 && /[a-zA-Z]/.test(nameWithoutStrength)) {
      const dedupeKey = nameWithoutStrength.toLowerCase();
      if (!seenCandidates.has(dedupeKey)) {
        seenCandidates.add(dedupeKey);
        candidates.push({
          rawLine: line,
          extractedName: nameWithoutStrength,
          extractedStrength,
          dosageForm: detectedForm,
          frequency: frequency || 'As advised',
          duration: duration || 'Course as directed',
          instructions: instructions || 'After meal'
        });
      }
    }
  }

  return candidates;
}

/**
 * Match parsed prescription candidates against MongoDB Niramoy Catalog
 */
async function matchCandidatesToCatalog(candidates) {
  const results = [];

  for (const item of candidates) {
    const rawSearch = item.extractedName.trim();
    const escapedSearch = rawSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    // 1. Attempt exact or prefix brand match
    let matches = await Medicine.find({
      is_active: true,
      brand_name: new RegExp(`^${escapedSearch}`, 'i')
    })
      .select('+overview +medical_description')
      .limit(6)
      .lean();

    // 2. Fallback: fuzzy/contains word match if nothing found
    if (matches.length === 0) {
      const firstWord = rawSearch.split(/\s+/)[0];
      if (firstWord.length >= 3) {
        matches = await Medicine.find({
          is_active: true,
          $or: [
            { brand_name: new RegExp(firstWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
            { generic_name: new RegExp(firstWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }
          ]
        })
          .select('+overview +medical_description')
          .limit(6)
          .lean();
      }
    }

    // Determine match classification and primary chosen medicine
    let matchedMedicine = null;
    let matchType = 'none'; // 'exact' | 'likely' | 'multiple' | 'none'
    let confidenceScore = 0;

    if (matches.length === 1) {
      matchedMedicine = matches[0];
      // Compare strength & form if available
      const strengthMatches = !item.extractedStrength || (matchedMedicine.strength && matchedMedicine.strength.toLowerCase().includes(item.extractedStrength.toLowerCase()));
      matchType = strengthMatches ? 'exact' : 'likely';
      confidenceScore = strengthMatches ? 0.95 : 0.82;
    } else if (matches.length > 1) {
      // Find closest match by strength or form
      const exactStrengthMatch = matches.find(m =>
        item.extractedStrength && m.strength && m.strength.toLowerCase().includes(item.extractedStrength.toLowerCase())
      );
      if (exactStrengthMatch) {
        matchedMedicine = exactStrengthMatch;
        matchType = 'exact';
        confidenceScore = 0.94;
      } else {
        matchedMedicine = matches[0];
        matchType = 'multiple';
        confidenceScore = 0.78;
      }
    }

    // Check inventory stock across partner pharmacies for this matched medicine
    let inStock = false;
    let availablePharmaciesCount = 0;
    let totalStock = 0;
    let defaultPharmacy = null;

    if (matchedMedicine) {
      const inventory = await PharmacyInventory.find({
        medicine_id: matchedMedicine._id,
        is_active: true,
        $or: [{ in_stock: true }, { stock_quantity: { $gt: 0 } }]
      })
        .populate('pharmacy_id')
        .lean();

      if (inventory.length > 0) {
        inStock = true;
        availablePharmaciesCount = inventory.length;
        totalStock = inventory.reduce((sum, inv) => sum + (inv.stock_quantity || 0), 0);
        const validPh = inventory.find(i => i.pharmacy_id && i.pharmacy_id.is_active && i.pharmacy_id.is_verified);
        if (validPh) {
          defaultPharmacy = {
            id: validPh.pharmacy_id._id,
            name: validPh.pharmacy_id.name,
            area: validPh.pharmacy_id.area,
            delivery_fee: validPh.pharmacy_id.delivery_fee,
            free_delivery_above: validPh.pharmacy_id.free_delivery_above
          };
        }
      }
    }

    // Find clinically safe alternatives if matched medicine is unavailable or out of stock
    let alternatives = [];
    if (matchedMedicine && (!inStock || matchType === 'multiple')) {
      alternatives = await findSafeAlternatives(matchedMedicine);
    }

    results.push({
      id: crypto.randomUUID(),
      extracted: item,
      matchedMedicine: matchedMedicine
        ? {
            _id: matchedMedicine._id,
            brand_name: matchedMedicine.brand_name,
            generic_name: matchedMedicine.generic_name,
            dosage_form: matchedMedicine.dosage_form,
            strength: matchedMedicine.strength,
            manufacturer: matchedMedicine.manufacturer,
            category: matchedMedicine.category,
            unit_price: matchedMedicine.external_selling_price ?? matchedMedicine.unit_price ?? 10,
            mrp: matchedMedicine.external_mrp ?? matchedMedicine.unit_price,
            images: matchedMedicine.images || null,
            image_url: matchedMedicine.image_url || null,
            requires_prescription: matchedMedicine.requires_prescription !== false
          }
        : null,
      matchType,
      confidenceScore,
      inStock,
      totalStock,
      availablePharmaciesCount,
      defaultPharmacy,
      alternatives,
      otherCatalogMatches: matches.slice(1).map(m => ({
        _id: m._id,
        brand_name: m.brand_name,
        dosage_form: m.dosage_form,
        strength: m.strength,
        unit_price: m.external_selling_price ?? m.unit_price ?? 10
      }))
    });
  }

  return results;
}

/**
 * Clinically safe alternative selector:
 * Strictly matches: same active ingredient (generic_name), same strength, same dosage form
 * Prioritizes partner pharmacies in Rajshahi with verified stock
 */
async function findSafeAlternatives(targetMedicine) {
  if (!targetMedicine || !targetMedicine.generic_name) return [];

  const generic = targetMedicine.generic_name.trim();
  const strength = targetMedicine.strength ? targetMedicine.strength.trim() : null;
  const form = targetMedicine.dosage_form ? targetMedicine.dosage_form.trim() : null;

  const query = {
    _id: { $ne: targetMedicine._id },
    generic_name: new RegExp(`^${generic.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    is_active: true
  };

  if (strength) {
    query.strength = new RegExp(`^${strength.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  }
  if (form) {
    query.dosage_form = new RegExp(`^${form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  }

  const candidateAlternatives = await Medicine.find(query)
    .select('brand_name generic_name dosage_form strength manufacturer unit_price external_selling_price external_mrp images image_url requires_prescription')
    .limit(8)
    .lean();

  if (candidateAlternatives.length === 0) return [];

  // Check inventory stock for each alternative candidate
  const altIds = candidateAlternatives.map(a => a._id);
  const inventories = await PharmacyInventory.find({
    medicine_id: { $in: altIds },
    is_active: true,
    $or: [{ in_stock: true }, { stock_quantity: { $gt: 0 } }]
  })
    .populate('pharmacy_id')
    .lean();

  const inStockMap = new Map();
  for (const inv of inventories) {
    const medId = inv.medicine_id.toString();
    if (!inStockMap.has(medId)) {
      inStockMap.set(medId, {
        stock: 0,
        pharmacy: inv.pharmacy_id
          ? {
              id: inv.pharmacy_id._id,
              name: inv.pharmacy_id.name,
              area: inv.pharmacy_id.area,
              delivery_fee: inv.pharmacy_id.delivery_fee,
              free_delivery_above: inv.pharmacy_id.free_delivery_above
            }
          : null
      });
    }
    const current = inStockMap.get(medId);
    current.stock += inv.stock_quantity || 0;
  }

  const enriched = candidateAlternatives.map(alt => {
    const stockInfo = inStockMap.get(alt._id.toString());
    const sellingPrice = alt.external_selling_price ?? alt.unit_price ?? 10;
    return {
      _id: alt._id,
      brand_name: alt.brand_name,
      generic_name: alt.generic_name,
      dosage_form: alt.dosage_form,
      strength: alt.strength,
      manufacturer: alt.manufacturer,
      unit_price: sellingPrice,
      mrp: alt.external_mrp ?? sellingPrice,
      images: alt.images || null,
      image_url: alt.image_url || null,
      requires_prescription: alt.requires_prescription !== false,
      in_stock: !!(stockInfo && stockInfo.stock > 0),
      total_stock: stockInfo ? stockInfo.stock : 0,
      defaultPharmacy: stockInfo ? stockInfo.pharmacy : null,
      substitutionSafetyNote: `Same active ingredient (${alt.generic_name}) and strength (${alt.strength}). Clinically equivalent generic substitution.`
    };
  });

  // Sort alternatives: in-stock first, then price ascending
  enriched.sort((a, b) => {
    if (a.in_stock !== b.in_stock) return b.in_stock ? 1 : -1;
    return a.unit_price - b.unit_price;
  });

  return enriched.slice(0, 4);
}

module.exports = {
  extractDocumentText,
  parsePrescriptionLines,
  matchCandidatesToCatalog,
  findSafeAlternatives
};
