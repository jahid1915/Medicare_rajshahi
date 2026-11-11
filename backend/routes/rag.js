const express = require('express');
const router = express.Router();
const ragKnowledgeService = require('../services/ragKnowledgeService');
const catalog = require('../services/aiAgent/catalog');
const aiService = require('../services/aiService');
const Appointment = require('../models/Appointment');
const { optionalAuth, protect } = require('../middleware/auth');

/**
 * Middleware: Verify n8n webhook secret or internal token
 */
function verifyN8nOrAdmin(req, res, next) {
  const incomingSecret = req.headers['x-n8n-webhook-secret'] || req.headers['x-api-key'] || req.query.secret;
  const configuredSecret = process.env.N8N_WEBHOOK_SECRET || 'niramoy_secure_webhook_secret_2026';
  
  if (incomingSecret === configuredSecret || (req.user && req.user.role === 'admin')) {
    return next();
  }
  return res.status(403).json({ success: false, message: 'Unauthorized n8n or admin request' });
}

/**
 * @route   GET /api/rag/stats
 * @desc    Get counts and health of indexed RAG knowledge chunks
 * @access  Public
 */
router.get('/stats', async (req, res) => {
  try {
    const stats = await ragKnowledgeService.getStats();
    res.json({ success: true, ...stats });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * @route   POST /api/rag/query
 * @desc    Semantic and hybrid RAG search across indexed healthcare documents
 * @access  Public / n8n Webhook
 */
router.post('/query', async (req, res) => {
  try {
    const { query, entityType, limit = 5, minScore = 0.1 } = req.body;
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ success: false, message: 'Search query is required' });
    }

    const results = await ragKnowledgeService.search(query, {
      entityType,
      limit: Math.min(Number(limit) || 5, 20),
      minScore: Number(minScore) || 0.1
    });

    res.json({
      success: true,
      query,
      count: results.length,
      results
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * @route   POST /api/rag/sync
 * @desc    Trigger document ingestion and synchronization
 * @access  Admin / Protected with Secret
 */
router.post('/sync', verifyN8nOrAdmin, async (req, res) => {
  try {
    const { force = false, category = 'all' } = req.body;
    let result;

    if (category === 'doctors') result = await ragKnowledgeService.ingestDoctors({ force });
    else if (category === 'hospitals') result = await ragKnowledgeService.ingestHospitals({ force });
    else if (category === 'diagnostics') result = await ragKnowledgeService.ingestDiagnostics({ force });
    else if (category === 'medicines') result = await ragKnowledgeService.ingestMedicines({ force });
    else if (category === 'pharmacies') result = await ragKnowledgeService.ingestPharmacies({ force });
    else if (category === 'ambulances') result = await ragKnowledgeService.ingestAmbulances({ force });
    else if (category === 'faqs') result = await ragKnowledgeService.ingestPlatformGuidance({ force });
    else result = await ragKnowledgeService.ingestAll({ force });

    res.json({ success: true, syncResult: result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * @route   POST /api/rag/tools/execute
 * @desc    Standardized live database tool execution endpoint for the n8n AI Agent
 * @access  Verified n8n Webhook Secret
 */
router.post('/tools/execute', verifyN8nOrAdmin, async (req, res) => {
  try {
    const { tool, params = {}, userContext = {} } = req.body;
    if (!tool) {
      return res.status(400).json({ success: false, message: 'Tool name is required' });
    }

    let result = null;
    let widget = null;

    switch (tool) {
      case 'searchDoctors': {
        const doctors = await catalog.searchDoctors({
          specialty: params.specialty,
          city: params.city,
          mode: params.mode,
          maxFee: params.maxFee,
          date: params.date
        });
        widget = 'DOCTOR_CARDS';
        result = doctors;
        break;
      }

      case 'queryHospitalsAndBeds': {
        const hospitals = await catalog.queryHospitalsAndBeds({
          city: params.city,
          facility: params.facility || 'General',
          emergencyOnly: params.emergencyOnly || false,
          latitude: params.latitude,
          longitude: params.longitude
        });
        widget = 'HOSPITAL_CARDS';
        result = hospitals;
        break;
      }

      case 'compareDiagnosticTests': {
        const tests = await catalog.compareDiagnosticTests({
          query: params.query || 'CBC',
          city: params.city
        });
        widget = 'DIAGNOSTIC_CARDS';
        result = tests;
        break;
      }

      case 'searchMedicines': {
        const medicines = await catalog.searchMedicines({
          query: params.query || '',
          alternativeTo: params.alternativeTo
        });
        widget = 'MEDICINE_CARDS';
        result = medicines;
        break;
      }

      case 'searchAmbulances': {
        const ambulances = await catalog.ambulances({
          vehicleType: params.vehicleType,
          latitude: params.latitude,
          longitude: params.longitude
        });
        widget = 'AMBULANCE_CARDS';
        result = ambulances;
        break;
      }

      case 'checkAppointments': {
        const patientId = userContext.id || userContext._id;
        if (!patientId) {
          return res.json({
            success: false,
            message: 'User identity required. Patient is currently browsing as a guest. Please sign in to view upcoming appointments.',
            widget: 'APPOINTMENT_RESULT_WIDGET',
            count: 0,
            data: []
          });
        }
        const appointments = await Appointment.find({ patient: patientId })
          .populate('doctor', 'name specialty workplace')
          .populate('branch', 'name address')
          .sort({ appointmentDate: -1 })
          .limit(10)
          .lean();
        widget = 'APPOINTMENT_RESULT_WIDGET';
        result = appointments;
        break;
      }

      case 'queryKnowledge': {
        const items = catalog.knowledge.filter(k => 
          !params.query || `${k.name} ${k.text}`.toLowerCase().includes(params.query.toLowerCase())
        );
        widget = 'KNOWLEDGE_CARDS';
        result = items.length ? items : catalog.knowledge;
        break;
      }

      default:
        return res.status(404).json({ success: false, message: `Unknown tool: ${tool}` });
    }

    res.json({
      success: true,
      tool,
      widget,
      count: Array.isArray(result) ? result.length : 1,
      data: result
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;

