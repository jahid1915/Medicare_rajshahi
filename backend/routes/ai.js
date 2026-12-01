const express = require("express");
const router = express.Router();
router.use(require('./aiAgent'));
const multer = require("multer");
const { optionalAuth, protect, authorize } = require("../middleware/auth");
const User = require("../models/User");
const aiService = require("../services/aiService");
const aiProvider = require("../services/aiProvider");
const { successResponse, errorResponse } = require("../utils/responseHelper");

// Multer memory storage with 5MB limit and strict MIME validation
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only JPEG, PNG, and WebP images are supported."));
    }
  }
});

/**
 * @route   GET /api/ai/health
 * @desc    Health check for AI Assistant service
 * @access  Public
 */
router.get("/health", (req, res) => {
  return res.json({
    success: true,
    status: "operational",
    service: "niramoy_ai",
    provider: aiProvider.getProviderType(),
    n8nWebhookUrl: aiProvider.getWebhookUrl()
  });
});

/**
 * @route   GET /api/ai/n8n/status
 * @desc    Probe and verify connection to configured n8n webhook
 * @access  Public
 */
router.get("/n8n/status", async (req, res) => {
  const webhookUrl = aiProvider.getWebhookUrl();
  const provider = aiProvider.getProviderType();
  if (!webhookUrl) {
    return res.json({ configured: false, message: "No N8N_WEBHOOK_URL set in environment" });
  }

  try {
    const testResult = await aiProvider.callN8n({
      userMessage: "Test connectivity probe from Niramoy",
      role: "diagnostic_probe",
      language: "en",
      toolExecutor: aiService
    });
    return res.json({
      configured: true,
      active: true,
      webhookUrl,
      provider,
      testResult
    });
  } catch (err) {
    return res.json({
      configured: true,
      active: false,
      webhookUrl,
      provider,
      error: err.message,
      status: err.response?.status,
      responseData: err.response?.data
    });
  }
});

/**
 * @route   POST /api/ai/chat
 * @desc    Process natural language query with Niramoy AI Assistant & safe tool calls
 * @access  Public (Guest) or Authenticated Patient/Doctor
 */
router.post("/chat", optionalAuth, async (req, res, next) => {
  try {
    const { message, text, language, history, coordinates, userCoordinates, latitude, longitude, sessionId } = req.body;
    const userMessage = message || text || "";

    const userCoords = userCoordinates || coordinates || (latitude && longitude ? { latitude, longitude } : null);

    let authenticatedUser = null;
    if (req.user && (req.user.id || req.user._id)) {
      const uid = req.user.id || req.user._id;
      authenticatedUser = await User.findById(uid).select("-password -password_hash").lean();
    }

    const lang = language === "bn" ? "bangla" : (language === "en" ? "english" : (language === "banglish" ? "banglish" : undefined));

    const result = await aiProvider.generateResponse({
      userMessage,
      history: Array.isArray(history) ? history : [],
      user: authenticatedUser,
      role: authenticatedUser ? authenticatedUser.role : "anonymous",
      language: lang,
      toolExecutor: aiService,
      userCoordinates: userCoords,
      sessionId: sessionId || req.headers["x-session-id"] || null
    });

    return res.json(result);
  } catch (err) {
    console.error("[AI Route Error]:", err);
    return res.status(500).json({
      success: false,
      reply: "I couldn't retrieve the latest Niramoy healthcare data right now. Please try again or open the relevant directory.",
      entities: [],
      suggestedActions: [
        { label: "Find Doctors", link: "/doctors" },
        { label: "Emergency Ambulance", link: "/ambulance" }
      ]
    });
  }
});

/**
 * @route   POST /api/ai/analyze-medicine-image (and alias /api/ai/analyze-image)
 * @desc    OCR and Vision analysis for photographed medicine packaging, prescriptions, lab reports, or notes
 * @access  Public (Guest or Patient)
 */
router.post(["/analyze-medicine-image", "/analyze-image"], optionalAuth, upload.single("image"), async (req, res, next) => {
  try {
    let buffer = null;
    let mimeType = "image/jpeg";
    let filename = "medicine-scan.jpg";

    if (req.file) {
      buffer = req.file.buffer;
      mimeType = req.file.mimetype;
      filename = req.file.originalname;
    } else if (req.body.imageBase64) {
      const base64Data = req.body.imageBase64.replace(/^data:image\/\w+;base64,/, "");
      buffer = Buffer.from(base64Data, "base64");
      filename = req.body.fileName || "camera-capture.jpg";
    } else {
      return errorResponse(res, "No image uploaded. Please provide an image file or base64 stream.", 400);
    }

    const question = req.body?.question || req.body?.message || "";
    const language = req.body?.language || "";
    const result = await aiService.analyzeMedicineImage(buffer, mimeType, filename, {
      question,
      language,
      user: req.user || null,
      role: req.user?.role || "anonymous"
    });
    return res.json(result);
  } catch (err) {
    console.error("[AI Image Analysis Error]:", err);
    return res.status(500).json({
      success: false,
      identified: false,
      reply: err.message || "Failed to analyze image. Please take a clearer photo with proper lighting.",
      disclaimer: "⚠️ AI image analysis is an identification aid, not a prescription."
    });
  }
});

/**
 * @route   GET /api/ai/clinical-summary/:appointmentId
 * @desc    Doctor AI Copilot: SOAP Clinical note outline and patient history summary
 * @access  Protected (Doctor / Specialist)
 */
router.get("/clinical-summary/:appointmentId", protect, authorize("doctor", "specialist_doctor", "super_admin"), async (req, res, next) => {
  try {
    const summary = await aiService.getDoctorClinicalSummary(req.params.appointmentId, req.user);
    return successResponse(res, summary, "Clinical summary prepared");
  } catch (err) {
    return errorResponse(res, err.message, err.statusCode || 400);
  }
});

/**
 * @route   POST /api/ai/suggest-prescription
 * @desc    Doctor AI Copilot: Suggests first-line medicines & tests based on diagnosis
 * @access  Protected (Doctor / Specialist)
 */
router.post("/suggest-prescription", protect, authorize("doctor", "specialist_doctor", "super_admin"), async (req, res, next) => {
  try {
    const { diagnosis, symptoms } = req.body;
    const suggestion = await aiService.suggestPrescriptionDraft(diagnosis, symptoms);
    return successResponse(res, suggestion, "Prescription suggestions generated");
  } catch (err) {
    return errorResponse(res, err.message, 400);
  }
});

module.exports = router;
