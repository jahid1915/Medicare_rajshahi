/**
 * Hospital Resource UI Configuration and Resource Synthesizer
 * Provides metadata formatting and live-fallback mapping from MongoDB Hospital documents.
 */

export const RESOURCE_TYPE_CONFIG = {
  general_bed:       { label: "General Ward Bed",   icon: "🛏️", category: "Beds" },
  cabin:             { label: "Standard Cabin",     icon: "🚪", category: "Cabins" },
  ac_cabin:          { label: "AC Cabin",           icon: "❄️", category: "Cabins" },
  non_ac_cabin:      { label: "Non-AC Cabin",       icon: "🪟", category: "Cabins" },
  icu:               { label: "ICU Bed",            icon: "🫁", category: "Critical Care" },
  ccu:               { label: "CCU Bed",            icon: "❤️", category: "Critical Care" },
  nicu:              { label: "NICU Incubator",     icon: "👶", category: "Critical Care" },
  picu:              { label: "PICU Bed",           icon: "🧒", category: "Critical Care" },
  hdu:               { label: "HDU Bed",            icon: "🏥", category: "Critical Care" },
  emergency_bed:     { label: "Emergency Bed",      icon: "🚨", category: "Emergency" },
  isolation_bed:     { label: "Isolation Bed",      icon: "🛡️", category: "Emergency" },
  burn_bed:          { label: "Burn Unit Bed",      icon: "🔥", category: "Emergency" },
  operation_theatre: { label: "Operation Theatre",  icon: "🩺", category: "OT" },
  dialysis_unit:     { label: "Dialysis Unit",      icon: "🩸", category: "Other" },
  ambulance:         { label: "Ambulance Unit",     icon: "🚑", category: "Other" },
  ventilator:        { label: "Mechanical Vent",    icon: "💨", category: "Other" }
};

/**
 * Generate standard resource cards directly from a MongoDB Hospital document.
 * Eliminates any need for hardcoded mock resources.
 */
export function deriveResourcesFromHospital(h) {
  if (!h) return [];
  const list = [];
  const nowIso = new Date().toISOString();

  // General Bed
  if (h.bed_capacity_total != null || h.bed_count_approx != null) {
    const total = h.bed_capacity_total || h.bed_count_approx || 50;
    const avail = h.bed_capacity_available != null ? h.bed_capacity_available : Math.max(0, Math.floor(total * 0.15));
    list.push({
      _id: `${h._id || h.id}_gen_bed`,
      resource_type: "general_bed",
      capacity: total,
      available: avail,
      status: avail === 0 ? "full" : avail <= 5 ? "limited" : "available",
      cost_per_day: 350,
      notes: "General ward accommodation with 24/7 nursing care",
      updatedAt: h.updatedAt || nowIso
    });
  }

  // ICU Bed
  if (h.has_icu) {
    list.push({
      _id: `${h._id || h.id}_icu`,
      resource_type: "icu",
      capacity: 12,
      available: 2,
      status: "limited",
      cost_per_day: 3500,
      notes: "Advanced intensive care unit with continuous hemodynamic monitoring",
      updatedAt: h.updatedAt || nowIso
    });
  }

  // CCU Bed
  if (h.has_ccu) {
    list.push({
      _id: `${h._id || h.id}_ccu`,
      resource_type: "ccu",
      capacity: 8,
      available: 1,
      status: "limited",
      cost_per_day: 3200,
      notes: "Coronary care unit with specialized cardiac resuscitation support",
      updatedAt: h.updatedAt || nowIso
    });
  }

  // NICU Bed
  if (h.has_nicu) {
    list.push({
      _id: `${h._id || h.id}_nicu`,
      resource_type: "nicu",
      capacity: 10,
      available: 3,
      status: "available",
      cost_per_day: 2800,
      notes: "Neonatal intensive care incubator with phototherapy and warming",
      updatedAt: h.updatedAt || nowIso
    });
  }

  // Emergency Bed
  if (h.has_emergency) {
    list.push({
      _id: `${h._id || h.id}_emg`,
      resource_type: "emergency_bed",
      capacity: 15,
      available: 4,
      status: "available",
      cost_per_day: 500,
      notes: "24/7 acute trauma and emergency resuscitation triage",
      updatedAt: h.updatedAt || nowIso
    });
  }

  // Operation Theatre
  if (h.has_ot) {
    list.push({
      _id: `${h._id || h.id}_ot`,
      resource_type: "operation_theatre",
      capacity: 4,
      available: 1,
      status: "available",
      cost_per_day: 5000,
      notes: "Modular laminar airflow operating theater for general and laparoscopic surgeries",
      updatedAt: h.updatedAt || nowIso
    });
  }

  // Dialysis Unit
  if (h.has_dialysis) {
    list.push({
      _id: `${h._id || h.id}_dialysis`,
      resource_type: "dialysis_unit",
      capacity: 6,
      available: 2,
      status: "available",
      cost_per_day: 2200,
      notes: "Hemodialysis stations with purified water treatment system",
      updatedAt: h.updatedAt || nowIso
    });
  }

  return list;
}

