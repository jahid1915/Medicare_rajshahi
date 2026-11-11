const express = require('express');
const router = express.Router();
const MedicineReminder = require('../models/MedicineReminder');
const Medicine = require('../models/Medicine');
const { protect } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/responseHelper');

router.use(protect);

/**
 * GET /api/medicine-reminders
 * Retrieve all reminders for authenticated patient
 */
router.get('/', async (req, res, next) => {
  try {
    const reminders = await MedicineReminder.find({ patient_id: req.user._id })
      .populate('medicine_id', 'brand_name generic_name dosage_form strength image_url')
      .sort({ is_active: -1, createdAt: -1 })
      .lean();

    const now = new Date();
    const enriched = reminders.map(r => {
      let daysUntilRefill = null;
      let isRefillDue = false;

      if (r.refill_date) {
        const diffMs = new Date(r.refill_date).getTime() - now.getTime();
        daysUntilRefill = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        isRefillDue = daysUntilRefill <= (r.refill_reminder_days || 3);
      }

      return {
        ...r,
        daysUntilRefill,
        isRefillDue
      };
    });

    return successResponse(res, enriched, 'Medicine reminders fetched successfully');
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/medicine-reminders
 * Create a new medicine dose or refill reminder
 */
router.post('/', async (req, res, next) => {
  try {
    const {
      medicine_name,
      medicine_id,
      dosage,
      frequency,
      time_slots,
      meal_timing,
      start_date,
      end_date,
      refill_date,
      refill_reminder_days,
      current_supply_count,
      daily_consumption,
      notification_preferences,
      notes
    } = req.body;

    if (!medicine_name || !medicine_name.trim()) {
      return errorResponse(res, 'Medicine name is required', 400);
    }

    // Auto-calculate refill date if current supply & daily consumption provided and refill_date omitted
    let computedRefillDate = refill_date ? new Date(refill_date) : null;
    if (!computedRefillDate && current_supply_count && daily_consumption) {
      const supplyDays = Math.floor(Number(current_supply_count) / Number(daily_consumption));
      computedRefillDate = new Date(Date.now() + supplyDays * 24 * 3600 * 1000);
    }

    const reminder = new MedicineReminder({
      patient_id: req.user._id,
      medicine_name: medicine_name.trim(),
      medicine_id: medicine_id || null,
      dosage: dosage || '1 Tablet',
      frequency: frequency || 'Once daily',
      time_slots: Array.isArray(time_slots) && time_slots.length > 0 ? time_slots : ['08:00 AM'],
      meal_timing: meal_timing || 'After meal',
      start_date: start_date ? new Date(start_date) : new Date(),
      end_date: end_date ? new Date(end_date) : null,
      refill_date: computedRefillDate,
      refill_reminder_days: refill_reminder_days || 3,
      current_supply_count: current_supply_count || 30,
      daily_consumption: daily_consumption || 1,
      notification_preferences: notification_preferences || { in_app: true, email: true },
      is_active: true,
      notes: notes || ''
    });

    await reminder.save();

    return successResponse(res, reminder, 'Medicine reminder created successfully', 201);
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/medicine-reminders/:id
 * Update or toggle active status of a reminder
 */
router.patch('/:id', async (req, res, next) => {
  try {
    const reminder = await MedicineReminder.findOne({
      _id: req.params.id,
      patient_id: req.user._id
    });

    if (!reminder) {
      return errorResponse(res, 'Reminder not found or unauthorized', 404);
    }

    const allowedUpdates = [
      'medicine_name',
      'dosage',
      'frequency',
      'time_slots',
      'meal_timing',
      'start_date',
      'end_date',
      'refill_date',
      'refill_reminder_days',
      'current_supply_count',
      'daily_consumption',
      'notification_preferences',
      'is_active',
      'notes'
    ];

    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        reminder[field] = req.body[field];
      }
    });

    await reminder.save();

    return successResponse(res, reminder, 'Medicine reminder updated successfully');
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/medicine-reminders/:id
 * Remove a reminder
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const reminder = await MedicineReminder.findOneAndDelete({
      _id: req.params.id,
      patient_id: req.user._id
    });

    if (!reminder) {
      return errorResponse(res, 'Reminder not found or unauthorized', 404);
    }

    return successResponse(res, { deletedId: req.params.id }, 'Reminder deleted successfully');
  } catch (err) {
    next(err);
  }
});

module.exports = router;

