const multer = require('multer');
const { errorResponse, successResponse } = require('../utils/responseHelper');
const {
  extractDocumentText,
  parsePrescriptionLines,
  matchCandidatesToCatalog,
  findSafeAlternatives
} = require('../services/prescriptionOcrService');
const Medicine = require('../models/Medicine');

// In-memory Multer storage with strict 10MB limit and safe MIME filtering
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/jpg',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    if (allowedMimes.includes(file.mimetype.toLowerCase()) || file.originalname.match(/\.(pdf|jpe?g|png|webp|docx?)$/i)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Please upload a PDF, DOCX, JPG, or PNG document.'));
    }
  }
});

/**
 * POST /api/medicines/prescription/upload-scan
 * Uploads prescription and runs OCR / document extraction pipeline
 */
const uploadAndAnalyzePrescription = async (req, res, next) => {
  try {
    if (!req.file) {
      return errorResponse(res, 'Please upload a prescription document (PDF, DOCX, JPG, or PNG)', 400);
    }

    const { buffer, mimetype, originalname, size } = req.file;

    // 1. Text extraction (OCR / Selectable PDF / DOCX)
    const extractionResult = await extractDocumentText(buffer, mimetype, originalname);
    const rawText = extractionResult.text || '';

    // 2. Parse candidate medicine lines
    const parsedCandidates = parsePrescriptionLines(rawText);

    // 3. Match against MongoDB Medicine Catalog & check real pharmacy stock
    const matchedResults = await matchCandidatesToCatalog(parsedCandidates);

    return successResponse(res, {
      fileName: originalname,
      fileSize: size,
      method: extractionResult.method,
      confidence: extractionResult.confidence || null,
      rawTextSummary: rawText.slice(0, 300) + (rawText.length > 300 ? '...' : ''),
      note: extractionResult.note || null,
      detectedMedicines: matchedResults,
      totalDetected: matchedResults.length,
      matchedCount: matchedResults.filter(r => r.matchedMedicine).length,
      inStockCount: matchedResults.filter(r => r.inStock).length
    }, matchedResults.length > 0 ? 'Prescription analyzed successfully' : 'Prescription scanned, but no legible medicine names detected. Please review or add manually.');
  } catch (err) {
    console.error('[PrescriptionOCR Error]:', err.message);
    return errorResponse(res, err.message || 'Failed to process prescription document', 500);
  }
};

/**
 * POST /api/medicines/prescription/rematch
 * Re-evaluates custom edited/added medicines from user's review screen
 */
const rematchMedicines = async (req, res, next) => {
  try {
    const { medicines } = req.body;
    if (!Array.isArray(medicines) || medicines.length === 0) {
      return errorResponse(res, 'A list of medicine items is required for matching', 400);
    }

    const formattedCandidates = medicines.map(m => ({
      rawLine: m.rawLine || m.extractedName || '',
      extractedName: (m.extractedName || m.name || '').trim(),
      extractedStrength: m.extractedStrength || m.strength || null,
      dosageForm: m.dosageForm || null,
      frequency: m.frequency || '1+0+1',
      duration: m.duration || 'Course as directed',
      instructions: m.instructions || 'After meal'
    }));

    const matchedResults = await matchCandidatesToCatalog(formattedCandidates);

    return successResponse(res, {
      detectedMedicines: matchedResults,
      totalDetected: matchedResults.length,
      matchedCount: matchedResults.filter(r => r.matchedMedicine).length,
      inStockCount: matchedResults.filter(r => r.inStock).length
    }, 'Medicines re-matched with catalog and inventory');
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/medicines/:id/clinical-alternatives
 * Returns clinically verified, in-stock alternatives with identical generic and strength
 */
const getClinicalAlternatives = async (req, res, next) => {
  try {
    const targetMedicine = await Medicine.findById(req.params.id).lean();
    if (!targetMedicine) {
      return errorResponse(res, 'Medicine not found in catalog', 404);
    }

    const alternatives = await findSafeAlternatives(targetMedicine);

    return successResponse(res, {
      medicine: {
        _id: targetMedicine._id,
        brand_name: targetMedicine.brand_name,
        generic_name: targetMedicine.generic_name,
        strength: targetMedicine.strength,
        dosage_form: targetMedicine.dosage_form
      },
      alternatives,
      count: alternatives.length
    }, alternatives.length > 0 ? 'Clinical alternatives found' : 'No in-stock alternatives found with identical active ingredient');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  upload,
  uploadAndAnalyzePrescription,
  rematchMedicines,
  getClinicalAlternatives
};

