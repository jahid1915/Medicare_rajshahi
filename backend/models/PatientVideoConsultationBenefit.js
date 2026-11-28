const mongoose = require("mongoose");

const patientVideoConsultationBenefitSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true
    },
    // Benefit status:
    // AVAILABLE: Free consultation is available to be used.
    // RESERVED: Currently booked for an upcoming scheduled consultation.
    // CONSUMED: Consultation was completed successfully. Free benefit is permanently spent.
    freeBenefitStatus: {
      type: String,
      enum: ["AVAILABLE", "RESERVED", "CONSUMED"],
      default: "AVAILABLE",
      index: true
    },
    reservedConsultationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "VideoConsultation",
      default: null
    },
    consumedConsultationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "VideoConsultation",
      default: null
    },
    reservedAt: {
      type: Date,
      default: null
    },
    consumedAt: {
      type: Date,
      default: null
    },
    totalPaidConsultations: {
      type: Number,
      default: 0
    },
    history: [
      {
        action: { type: String }, // 'INITIALIZED' | 'RESERVED' | 'RELEASED' | 'CONSUMED'
        consultationId: { type: mongoose.Schema.Types.ObjectId, ref: "VideoConsultation" },
        timestamp: { type: Date, default: Date.now },
        note: { type: String }
      }
    ]
  },
  { timestamps: true }
);

/**
 * Atomically get or initialize benefit for a patient.
 */
patientVideoConsultationBenefitSchema.statics.getOrCreate = async function (patientId) {
  let benefit = await this.findOne({ patientId });
  if (!benefit) {
    try {
      benefit = await this.create({
        patientId,
        freeBenefitStatus: "AVAILABLE",
        history: [{ action: "INITIALIZED", note: "One-time free video consultation granted" }]
      });
    } catch (err) {
      if (err.code === 11000) {
        benefit = await this.findOne({ patientId });
      } else {
        throw err;
      }
    }
  }
  return benefit;
};

/**
 * Atomically reserve the free consultation for a booking attempt.
 * Returns true if successfully reserved, false if already reserved or consumed.
 */
patientVideoConsultationBenefitSchema.statics.reserveBenefit = async function (patientId, consultationId, session = null) {
  await this.getOrCreate(patientId);

  const query = {
    patientId,
    freeBenefitStatus: "AVAILABLE"
  };

  const update = {
    $set: {
      freeBenefitStatus: "RESERVED",
      reservedConsultationId: consultationId,
      reservedAt: new Date()
    },
    $push: {
      history: {
        action: "RESERVED",
        consultationId,
        timestamp: new Date(),
        note: "Reserved for scheduled video consultation"
      }
    }
  };

  const opts = session ? { session, new: true } : { new: true };
  const updated = await this.findOneAndUpdate(query, update, opts);
  return !!updated;
};

/**
 * Atomically release a reserved benefit if booking is cancelled or failed.
 */
patientVideoConsultationBenefitSchema.statics.releaseBenefit = async function (patientId, consultationId, reason = "Booking cancelled") {
  const query = {
    patientId,
    freeBenefitStatus: "RESERVED",
    reservedConsultationId: consultationId
  };

  const update = {
    $set: {
      freeBenefitStatus: "AVAILABLE",
      reservedConsultationId: null,
      reservedAt: null
    },
    $push: {
      history: {
        action: "RELEASED",
        consultationId,
        timestamp: new Date(),
        note: reason
      }
    }
  };

  return await this.findOneAndUpdate(query, update, { new: true });
};

/**
 * Atomically consume the benefit once consultation is successfully COMPLETED.
 */
patientVideoConsultationBenefitSchema.statics.consumeBenefit = async function (patientId, consultationId) {
  const query = {
    patientId,
    freeBenefitStatus: { $in: ["AVAILABLE", "RESERVED"] }
  };

  const update = {
    $set: {
      freeBenefitStatus: "CONSUMED",
      consumedConsultationId: consultationId,
      consumedAt: new Date(),
      reservedConsultationId: null
    },
    $push: {
      history: {
        action: "CONSUMED",
        consultationId,
        timestamp: new Date(),
        note: "Consultation successfully completed. Free benefit consumed."
      }
    }
  };

  return await this.findOneAndUpdate(query, update, { new: true });
};

module.exports = mongoose.model("PatientVideoConsultationBenefit", patientVideoConsultationBenefitSchema);
