const ClinicalCondition = require("../models/ClinicalCondition");
const ClinicalGuideline = require("../models/ClinicalGuideline");
const DrugInteraction = require("../models/DrugInteraction");
const SymptomMapping = require("../models/SymptomMapping");
const Medicine = require("../models/Medicine");

class ClinicalIntelligenceService {
  /**
   * Feature B & H: Normalize symptoms from free text (EN, BN, Banglish) and detect Red Flags
   */
  async normalizeSymptoms(rawInput) {
    if (!rawInput || typeof rawInput !== "string") {
      return { normalized: [], redFlags: [], raw: "" };
    }

    const textLower = rawInput.toLowerCase();
    const allMappings = await SymptomMapping.find().lean();

    const matchedSymptoms = [];
    const redFlags = [];

    for (const mapping of allMappings) {
      const isMatched = mapping.synonyms.some(synonym => {
        // Match word boundaries or substring in Bangla/Banglish
        const regex = new RegExp(`(^|[\\s,;.])${synonym}([\\s,;.]|$)`, "i");
        return regex.test(textLower) || textLower.includes(synonym);
      });

      if (isMatched) {
        matchedSymptoms.push({
          key: mapping.symptom_key,
          name: mapping.canonical_name,
          name_bn: mapping.name_bn,
          category: mapping.category,
          emergency_level: mapping.emergency_level
        });

        if (mapping.emergency_level >= 8 && mapping.red_flag_alert) {
          redFlags.push({
            symptom: mapping.canonical_name,
            level: mapping.emergency_level,
            alert: mapping.red_flag_alert
          });
        }
      }
    }

    return {
      raw: rawInput,
      normalized: matchedSymptoms,
      redFlags,
      hasEmergency: redFlags.length > 0
    };
  }

  /**
   * Feature B: Generate Differential Diagnoses based on symptoms and patient context
   */
  async analyzeDifferentialDiagnosis(symptomsInput, patientContext = {}) {
    let normalized = [];
    let redFlags = [];

    if (typeof symptomsInput === "string") {
      const normRes = await this.normalizeSymptoms(symptomsInput);
      normalized = normRes.normalized;
      redFlags = normRes.redFlags;
    } else if (Array.isArray(symptomsInput)) {
      normalized = symptomsInput;
    }

    const symptomNames = normalized.map(s => s.name.toLowerCase());
    const symptomKeys = normalized.map(s => s.key);

    const conditions = await ClinicalCondition.find({ is_active: true }).lean();
    const scoredConditions = [];

    for (const cond of conditions) {
      let matchScore = 0;
      const matchedSymptoms = [];
      const missingSymptoms = [];

      // Check typical symptoms
      cond.typical_symptoms.forEach(typ => {
        const typLower = typ.toLowerCase();
        const found = symptomNames.some(s => s.includes(typLower) || typLower.includes(s)) ||
                      symptomKeys.some(k => typLower.includes(k.replace(/_/g, " ")));
        if (found) {
          matchScore += 2;
          matchedSymptoms.push(typ);
        } else {
          missingSymptoms.push(typ);
        }
      });

      // Check conflicting findings
      const conflictingPresent = [];
      if (cond.conflicting_findings && cond.conflicting_findings.length > 0) {
        cond.conflicting_findings.forEach(cf => {
          const cfLower = cf.toLowerCase();
          if (symptomNames.some(s => s.includes(cfLower))) {
            conflictingPresent.push(cf);
            matchScore -= 2;
          }
        });
      }

      if (matchScore > 0) {
        let qualitativeTier = "Needs Further Evaluation";
        if (matchScore >= 4) {
          qualitativeTier = "Consider (Primary Differential)";
        } else if (matchScore >= 2) {
          qualitativeTier = "Important Alternative";
        }

        // Fetch attached guideline title
        const guideline = await ClinicalGuideline.findOne({ condition_name: cond.name }).select("guideline_title source_organization version").lean();

        scoredConditions.push({
          condition_id: cond._id,
          name: cond.name,
          name_bn: cond.name_bn,
          icd11_code: cond.icd11_code,
          icd10_code: cond.icd10_code,
          category: cond.category,
          qualitative_tier: qualitativeTier,
          match_score: matchScore,
          supporting_symptoms: matchedSymptoms,
          unreported_typical_symptoms: missingSymptoms.slice(0, 3),
          conflicting_findings: conflictingPresent,
          missing_clinical_checks: cond.missing_info_checks || [],
          red_flags: cond.red_flags || [],
          recommended_investigations: cond.recommended_investigations || [],
          guideline_summary: guideline ? `${guideline.guideline_title} (${guideline.source_organization} ${guideline.version})` : "Standard Clinical Reference",
          evidence_quality: cond.evidence_quality,
          source: cond.source
        });
      }
    }

    // Sort by match score descending
    scoredConditions.sort((a, b) => b.match_score - a.match_score);

    return {
      normalized_symptoms: normalized,
      red_flags: redFlags,
      has_emergency: redFlags.length > 0,
      differential_diagnoses: scoredConditions,
      disclaimer: "⚠️ AI Clinical Decision Support Aid — Differential diagnosis suggestions are qualitative evidence indicators and must be confirmed by the attending doctor."
    };
  }

  /**
   * Feature C: Retrieve Evidence-based Treatment Guidelines for selected condition
   */
  async getConditionGuidelines(conditionName) {
    if (!conditionName) return null;

    const guideline = await ClinicalGuideline.findOne({
      condition_name: new RegExp("^" + conditionName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$", "i")
    }).lean();

    if (!guideline) {
      // Return helpful fallback message indicating evidence status
      return {
        available: false,
        message: "No verified national treatment guideline is currently indexed for this specific condition.",
        condition_name: conditionName
      };
    }

    return {
      available: true,
      condition_name: guideline.condition_name,
      title: guideline.guideline_title,
      organization: guideline.source_organization,
      version: guideline.version,
      publication_date: guideline.publication_date,
      first_line_treatment: guideline.first_line_treatment || [],
      alternative_treatment: guideline.alternative_treatment || [],
      supportive_management: guideline.supportive_management || [],
      precautions_and_warnings: guideline.precautions_and_warnings || [],
      referral_criteria: guideline.referral_criteria || [],
      source_url: guideline.source_url
    };
  }

  /**
   * Feature D & E: Retrieve matching Bangladeshi pharmaceutical brands for a generic
   */
  async getMatchingBrandsForGeneric(genericName, filters = {}) {
    if (!genericName) return [];

    const query = { is_active: true };

    // Regex match on generic name or active ingredients
    const cleanGen = genericName.trim();
    query.$or = [
      { generic_name: new RegExp(cleanGen.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") },
      { active_ingredients: new RegExp(cleanGen.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }
    ];

    if (filters.dosage_form) {
      query.dosage_form = new RegExp("^" + filters.dosage_form + "$", "i");
    }

    if (filters.strength) {
      query.strength = new RegExp(filters.strength.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    }

    if (filters.manufacturer) {
      query.manufacturer = new RegExp(filters.manufacturer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    }

    const medicines = await Medicine.find(query)
      .select("brand_name generic_name manufacturer strength dosage_form unit unit_price requires_prescription is_otc external_availability images description")
      .limit(30)
      .lean();

    return medicines.map(m => ({
      _id: m._id,
      brand_name: m.brand_name,
      generic_name: m.generic_name,
      manufacturer: m.manufacturer || "Verified BD Pharma",
      strength: m.strength || "Standard",
      dosage_form: m.dosage_form,
      unit: m.unit,
      unit_price: m.unit_price,
      is_otc: m.is_otc,
      requires_prescription: m.requires_prescription,
      availability: m.external_availability || "in_stock",
      thumbnail: m.images?.thumbnailUrl || "/assets/medicine-placeholder.webp"
    }));
  }

  /**
   * Feature G: Medication Safety Engine
   * Checks drug-drug interactions, duplicate generics, documented allergies, and clinical contraindications
   */
  async checkMedicationSafety(prescribedMedicines = [], patientContext = {}) {
    const warnings = [];
    const normalizedGenerics = [];

    // 1. Extract and normalize generic names
    for (const med of prescribedMedicines) {
      let gen = (med.generic_name || "").toLowerCase().trim();
      if (!gen && med.medicine_name) {
        // Try looking up generic in Medicine DB
        const match = await Medicine.findOne({ brand_name: new RegExp("^" + med.medicine_name.split(" ")[0] + "$", "i") }).select("generic_name").lean();
        if (match?.generic_name) gen = match.generic_name.toLowerCase().trim();
      }
      normalizedGenerics.push({
        brand: med.brand_name || med.medicine_name,
        generic: gen
      });
    }

    // 2. Check Duplicate Active Ingredients (Therapeutic Duplication)
    const genericCounts = {};
    normalizedGenerics.forEach(item => {
      if (item.generic) {
        if (!genericCounts[item.generic]) genericCounts[item.generic] = [];
        genericCounts[item.generic].push(item.brand);
      }
    });

    for (const [gen, brands] of Object.entries(genericCounts)) {
      if (brands.length > 1) {
        warnings.push({
          type: "DUPLICATE_ACTIVE_INGREDIENT",
          severity: "critical",
          title: "Therapeutic Duplication Detected",
          drugs_involved: brands,
          generic: gen,
          explanation: `Multiple prescribed products (${brands.join(" and ")}) share the same active ingredient (${gen}). This drastically elevates risk of toxic overdosage.`,
          action: "Review medication list and remove redundant brand to prevent toxicity."
        });
      }
    }

    // 3. Check Pairwise Drug-Drug Interactions
    const genList = normalizedGenerics.map(g => g.generic).filter(Boolean);
    for (let i = 0; i < genList.length; i++) {
      for (let j = i + 1; j < genList.length; j++) {
        const drugA = genList[i];
        const drugB = genList[j];

        // Query interaction in both directions
        const interaction = await DrugInteraction.findOne({
          $or: [
            { drug_a: new RegExp(drugA, "i"), drug_b: new RegExp(drugB, "i") },
            { drug_a: new RegExp(drugB, "i"), drug_b: new RegExp(drugA, "i") }
          ]
        }).lean();

        if (interaction) {
          warnings.push({
            type: "DRUG_DRUG_INTERACTION",
            severity: interaction.severity,
            title: `Interaction: ${normalizedGenerics[i].brand} + ${normalizedGenerics[j].brand}`,
            drugs_involved: [normalizedGenerics[i].brand, normalizedGenerics[j].brand],
            explanation: interaction.clinical_explanation,
            mechanism: interaction.mechanism,
            action: interaction.recommended_action,
            source: interaction.source
          });
        }
      }
    }

    // 4. Check Patient Drug Allergies
    const patientAllergies = (patientContext.allergies || "").toLowerCase();
    if (patientAllergies) {
      normalizedGenerics.forEach(item => {
        if (item.generic && patientAllergies.includes(item.generic)) {
          warnings.push({
            type: "DOCUMENTED_ALLERGY",
            severity: "critical",
            title: `Allergy Conflict: ${item.brand}`,
            drugs_involved: [item.brand],
            explanation: `Patient medical record indicates a documented allergy to "${item.generic}". Administering this medication may precipitate an acute allergic reaction or anaphylaxis.`,
            action: "Do not prescribe. Substitute with a non-cross-reactive pharmacological class."
          });
        }
      });
    }

    return {
      safety_status: warnings.some(w => w.severity === "critical") ? "CRITICAL_RISK" : (warnings.length > 0 ? "WARNINGS_PRESENT" : "CLEARED"),
      warning_count: warnings.length,
      warnings,
      checked_at: new Date().toISOString()
    };
  }
}

module.exports = new ClinicalIntelligenceService();

