const mongoose = require('mongoose');

const medicineReminderSchema = new mongoose.Schema({
  patient_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  medicine_name: {
    type: String,
    required: true,
    trim: true
  },
  medicine_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Medicine',
    default: null
  },
  dosage: {
    type: String,
    required: true,
    default: '1 Tablet',
    trim: true
  },
  frequency: {
    type: String,
    required: true,
    enum: [
      'Once daily',
      'Twice daily',
      'Three times daily',
      'Four times daily',
      'Every 8 hours',
      'Every 12 hours',
      'Weekly',
      'As needed'
    ],
    default: 'Once daily'
  },
  time_slots: [{
    type: String,
    trim: true // e.g. "08:00 AM", "08:00 PM"
  }],
  meal_timing: {
    type: String,
    enum: ['After meal', 'Before meal', 'With meal', 'Empty stomach', 'Anytime'],
    default: 'After meal'
  },
  start_date: {
    type: Date,
    default: Date.now
  },
  end_date: {
    type: Date,
    default: null
  },
  refill_date: {
    type: Date,
    default: null,
    index: true
  },
  refill_reminder_days: {
    type: Number,
    default: 3,
    min: 1,
    max: 14
  },
  current_supply_count: {
    type: Number,
    default: 30,
    min: 0
  },
  daily_consumption: {
    type: Number,
    default: 1,
    min: 1
  },
  notification_preferences: {
    in_app: { type: Boolean, default: true },
    email: { type: Boolean, default: true },
    sms: { type: Boolean, default: false }
  },
  is_active: {
    type: Boolean,
    default: true,
    index: true
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  }
}, { timestamps: true });

medicineReminderSchema.index({ patient_id: 1, is_active: 1, createdAt: -1 });

module.exports = mongoose.model('MedicineReminder', medicineReminderSchema);

