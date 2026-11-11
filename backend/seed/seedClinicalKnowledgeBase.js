const mongoose = require("mongoose");
require("dotenv").config({ path: "./backend/.env" });

const ClinicalCondition = require("../models/ClinicalCondition");
const ClinicalGuideline = require("../models/ClinicalGuideline");
const DrugInteraction = require("../models/DrugInteraction");
const SymptomMapping = require("../models/SymptomMapping");

const CONDITIONS = [
  {
    name: "Acute Pharyngotonsillitis",
    name_bn: "তীব্র ফ্যারিঞ্জাইটিস / টনসিলাইটিস",
    slug: "acute-pharyngotonsillitis",
    icd11_code: "CA02",
    icd10_code: "J03.9",
    category: "ENT (Ear, Nose, Throat)",
    typical_symptoms: ["sore throat", "pain on swallowing", "fever", "tonsillar swelling", "malaise", "headache"],
    supporting_findings: ["tender anterior cervical lymph nodes", "tonsillar exudates", "absence of cough (Centor score criteria)"],
    conflicting_findings: ["marked rhinorrhea", "prominent conjunctivitis", "hoarseness without throat pain"],
    missing_info_checks: ["Tonsillar exudate examination", "Palpation of anterior cervical lymph nodes", "Assessment of oral hydration"],
    red_flags: ["stridor", "difficulty breathing", "trismus (inability to open mouth)", "drooling / unable to swallow saliva", "unilateral peritonsillar swelling (quinsy)"],
    recommended_investigations: ["Complete Blood Count (CBC) with ESR", "Throat Swab Culture (if recurrent/bacterial suspected)"],
    prevalence_tier: "common",
    evidence_quality: "DGHS National Guideline 2024 / NICE Clinical Knowledge Summary",
    source: "DGHS Bangladesh National Standard Treatment Guidelines & WHO",
    guideline: {
      guideline_title: "DGHS National Clinical Protocol for Upper Respiratory Infections",
      source_organization: "DGHS Bangladesh",
      publication_date: "2024",
      version: "v2.1",
      first_line_treatment: [
        {
          generic_name: "Paracetamol",
          dosage_form: "Tablet",
          strength: "500mg",
          standard_dose: "1 tablet (500mg - 1000mg)",
          standard_frequency: "Every 6-8 hours as needed (Max 4g/day)",
          standard_duration: "3-5 days",
          timing: "After meal",
          instructions: "Take with a full glass of water. Do not exceed 4g within 24 hours.",
          evidence_level: "DGHS Level 1 / Grade A"
        },
        {
          generic_name: "Phenoxymethylpenicillin (Penicillin V) or Amoxicillin",
          dosage_form: "Capsule",
          strength: "500mg",
          standard_dose: "500mg",
          standard_frequency: "3 times daily (8 hourly)",
          standard_duration: "7 days",
          timing: "Before or after meal",
          instructions: "Indicated only if Centor score >= 3 or bacterial etiology confirmed. Complete full 7-day course.",
          evidence_level: "DGHS Level 1 / Grade A"
        }
      ],
      alternative_treatment: [
        {
          generic_name: "Azithromycin",
          dosage_form: "Tablet",
          strength: "500mg",
          standard_dose: "500mg",
          standard_frequency: "Once daily",
          standard_duration: "3-5 days",
          timing: "1 hour before or 2 hours after meal",
          instructions: "First-line alternative for penicillin-allergic patients.",
          indication_note: "Penicillin allergy alternative"
        }
      ],
      supportive_management: [
        "Warm salt-water gargle (half teaspoon salt in warm water) 3-4 times daily",
        "Adequate fluid intake (minimum 2.5 Liters/day) with warm lemon-honey water",
        "Voice rest and avoidance of chilled beverages and irritants/smoke"
      ],
      precautions_and_warnings: [
        "Avoid empirical antibiotic prescription if Centor score < 3 (majority are viral self-limiting)",
        "Check history of penicillin allergy prior to administering beta-lactams"
      ],
      referral_criteria: [
        "Development of quinsy (peritonsillar abscess)",
        "Stridor, respiratory distress, or severe trismus"
      ]
    }
  },
  {
    name: "Essential Hypertension",
    name_bn: "উচ্চ রক্তচাপ (প্রাইমারি হাইপারটেনশন)",
    slug: "essential-hypertension",
    icd11_code: "BA00",
    icd10_code: "I10",
    category: "Cardiovascular",
    typical_symptoms: ["headache (occipital)", "dizziness", "palpitation", "fatigue", "often asymptomatic (silent)"],
    supporting_findings: ["Repeated clinic systolic BP >= 140 mmHg and/or diastolic BP >= 90 mmHg on two separate visits"],
    conflicting_findings: ["Severe postural drop in BP", "Young patient with abdominal bruit (secondary hypertension)"],
    missing_info_checks: ["Home BP diary / 24-hr ambulatory BP monitoring", "Serum creatinine & electrolytes", "Lipid profile & Urine routine"],
    red_flags: ["Hypertensive emergency (BP > 180/120 with target organ damage)", "Acute chest pain (ACS)", "Acute neurological deficits (Stroke/TIA)", "Papilledema / severe vision blur"],
    recommended_investigations: ["Serum Creatinine & eGFR", "Serum Electrolytes (Na+, K+)", "Fasting Lipid Profile", "ECG (12-Lead)", "Urine Routine & Microalbumin"],
    prevalence_tier: "common",
    evidence_quality: "DGHS Non-Communicable Disease (NCD) Protocol 2024 / WHO HEARTS Package",
    source: "DGHS Bangladesh NCD Guidelines & WHO HEARTS",
    guideline: {
      guideline_title: "DGHS Bangladesh National Hypertension Protocol (WHO HEARTS-based)",
      source_organization: "DGHS Bangladesh",
      publication_date: "2024",
      version: "v3.0",
      first_line_treatment: [
        {
          generic_name: "Amlodipine",
          dosage_form: "Tablet",
          strength: "5mg",
          standard_dose: "5mg",
          standard_frequency: "Once daily in the morning",
          standard_duration: "Long-term maintenance",
          timing: "Morning with or without food",
          instructions: "Monitor for ankle swelling. Measure BP weekly initially.",
          evidence_level: "DGHS Level 1 / Grade A"
        },
        {
          generic_name: "Losartan Potassium",
          dosage_form: "Tablet",
          strength: "50mg",
          standard_dose: "50mg",
          standard_frequency: "Once daily",
          standard_duration: "Long-term maintenance",
          timing: "Morning with or without food",
          instructions: "Contraindicated in pregnancy. Check baseline serum creatinine and potassium.",
          evidence_level: "DGHS Level 1 / Grade A"
        }
      ],
      alternative_treatment: [
        {
          generic_name: "Telmisartan",
          dosage_form: "Tablet",
          strength: "40mg",
          standard_dose: "40mg",
          standard_frequency: "Once daily",
          standard_duration: "Long-term maintenance",
          timing: "With or without food",
          instructions: "Cardioprotective and reno-protective ARB.",
          indication_note: "Alternative ARB"
        }
      ],
      supportive_management: [
        "Strict dietary sodium restriction: < 5g table salt per day (less than 1 level teaspoon)",
        "Daily brisk walking for minimum 30-45 minutes (at least 5 days a week)",
        "Smoking cessation and tobacco avoidance (including Zarda/Gul)",
        "Weight reduction for BMI > 23 kg/m² (Asian cut-off)"
      ],
      precautions_and_warnings: [
        "Never discontinue antihypertensive abruptly",
        "Monitor renal function when starting ACEi or ARBs"
      ],
      referral_criteria: [
        "Accelerated or malignant hypertension (BP > 180/120 mmHg)",
        "Refractory hypertension unresponsive to 3 optimized classes"
      ]
    }
  },
  {
    name: "Type 2 Diabetes Mellitus",
    name_bn: "টাইপ ২ ডায়াবেটিস",
    slug: "type-2-diabetes-mellitus",
    icd11_code: "5A11",
    icd10_code: "E11",
    category: "Endocrine & Metabolic",
    typical_symptoms: ["polyuria (increased urination)", "polydipsia (increased thirst)", "unexplained weight loss", "fatigue", "delayed wound healing"],
    supporting_findings: ["Fasting Plasma Glucose >= 7.0 mmol/L (126 mg/dL)", "HbA1c >= 6.5%", "2-hr post-load glucose >= 11.1 mmol/L"],
    conflicting_findings: ["Severe ketosis on presentation in thin adolescent (consider Type 1 DM)"],
    missing_info_checks: ["Fasting and 2-hr postprandial glucose", "HbA1c level", "Serum Creatinine", "Fasting Lipid Profile"],
    red_flags: ["Diabetic Ketoacidosis (DKA) or Hyperosmolar Hyperglycemic State (HHS)", "Severe Hypoglycemia (Blood glucose < 3.9 mmol/L with confusion)", "Acute diabetic foot ulcer with cellulitis / gangrene"],
    recommended_investigations: ["HbA1c (Glycated Hemoglobin)", "Fasting Blood Sugar (FBS) & 2h ABF", "Serum Creatinine", "Urine for Microalbumin", "Fasting Lipid Profile"],
    prevalence_tier: "common",
    evidence_quality: "BMA / BADAS (Diabetic Association of Bangladesh) & DGHS 2024",
    source: "BADAS & DGHS National Guidelines for Management of Diabetes Mellitus",
    guideline: {
      guideline_title: "BADAS & DGHS National Protocol for Management of Type 2 Diabetes",
      source_organization: "DGHS Bangladesh",
      publication_date: "2024",
      version: "v2.4",
      first_line_treatment: [
        {
          generic_name: "Metformin Hydrochloride",
          dosage_form: "Tablet",
          strength: "500mg or 850mg",
          standard_dose: "500mg twice daily with meals (titrate up to 2000mg/day)",
          standard_frequency: "2 times daily with main meals",
          standard_duration: "Long-term maintenance",
          timing: "With or immediately after meals",
          instructions: "Take with food to minimize GI side effects. Withhold 48h before IV iodinated radiocontrast procedures.",
          evidence_level: "DGHS Level 1 / Grade A"
        }
      ],
      alternative_treatment: [
        {
          generic_name: "Linagliptin",
          dosage_form: "Tablet",
          strength: "5mg",
          standard_dose: "5mg",
          standard_frequency: "Once daily",
          standard_duration: "Maintenance",
          timing: "Any time of day with or without food",
          instructions: "DPP-4 inhibitor safe in renal impairment without dose adjustment.",
          indication_note: "Safe in chronic kidney disease (CKD)"
        },
        {
          generic_name: "Empagliflozin",
          dosage_form: "Tablet",
          strength: "10mg",
          standard_dose: "10mg",
          standard_frequency: "Once daily in the morning",
          standard_duration: "Maintenance",
          timing: "Morning with or without food",
          instructions: "Cardiorenal protection. Ensure adequate hydration.",
          indication_note: "Cardiovascular & renal benefit"
        }
      ],
      supportive_management: [
        "Structured Medical Nutrition Therapy (MNT): portion control, complex carbohydrates, zero refined sugar",
        "Physical exercise: 150 minutes per week of moderate-intensity aerobic physical activity",
        "Daily foot inspection and appropriate footwear"
      ],
      precautions_and_warnings: [
        "Contraindicated in severe renal failure (eGFR < 30 mL/min/1.73m² for Metformin)",
        "Educate patient on symptoms and immediate management of hypoglycemia"
      ],
      referral_criteria: [
        "Diabetic foot ulcer or limb-threatening infection",
        "HbA1c > 10% requiring insulin initiation",
        "New onset vision impairment (diabetic retinopathy)"
      ]
    }
  },
  {
    name: "Acute Gastroenteritis",
    name_bn: "তীব্র পাতলা পায়খানা ও ডায়রিয়া",
    slug: "acute-gastroenteritis",
    icd11_code: "1A00",
    icd10_code: "A09",
    category: "Gastrointestinal",
    typical_symptoms: ["watery diarrhea", "abdominal cramps", "nausea", "vomiting", "mild fever", "thirst"],
    supporting_findings: ["Sudden onset loose stools >= 3 times in 24 hours", "Signs of mild to moderate dehydration (dry mouth, sunken eyes)"],
    conflicting_findings: ["Chronic loose stools > 4 weeks", "Isolated hematochezia without diarrhea"],
    missing_info_checks: ["Dehydration assessment (WHO scale)", "Duration and frequency of stools", "Presence of blood/mucus in stool"],
    red_flags: ["Severe dehydration (lethargy, unconsciousness, undetectable radial pulse)", "Rice-water watery stool with profound collapse (Cholera suspect)", "Grossly bloody stool with high toxic fever (Shigella / Amoebiasis)"],
    recommended_investigations: ["Stool Routine & Microscopic Examination (R/M/E)", "Serum Electrolytes (Na+, K+, Cl-, HCO3-)", "CBC with ESR"],
    prevalence_tier: "common",
    evidence_quality: "WHO / icddr,b & DGHS Clinical Diarrhea Protocol 2024",
    source: "icddr,b & DGHS Bangladesh National Diarrhoeal Disease Control Protocol",
    guideline: {
      guideline_title: "icddr,b & DGHS National Guidelines for Clinical Management of Diarrhoea",
      source_organization: "DGHS Bangladesh",
      publication_date: "2024",
      version: "v4.0",
      first_line_treatment: [
        {
          generic_name: "Oral Rehydration Salts (ORS)",
          dosage_form: "Sachet",
          strength: "Standard WHO Low-osmolarity formulation",
          standard_dose: "1/2 to 1 glass (100-200 mL) after each loose stool",
          standard_frequency: "After every loose watery bowel movement",
          standard_duration: "Continue until diarrhea stops",
          timing: "Frequent sips",
          instructions: "Dissolve entire packet in 500 mL clean drinking water. Do not boil prepared solution. Discard after 12 hours.",
          evidence_level: "DGHS Level 1 / WHO Gold Standard"
        },
        {
          generic_name: "Zinc Sulfate",
          dosage_form: "Tablet",
          strength: "20mg",
          standard_dose: "20mg once daily",
          standard_frequency: "Once daily",
          standard_duration: "10-14 consecutive days",
          timing: "After meal",
          instructions: "Significantly reduces duration and severity and prevents recurrences for 2-3 months.",
          evidence_level: "DGHS Level 1 / Grade A"
        }
      ],
      alternative_treatment: [
        {
          generic_name: "Ciprofloxacin",
          dosage_form: "Tablet",
          strength: "500mg",
          standard_dose: "500mg twice daily",
          standard_frequency: "2 times daily (12 hourly)",
          standard_duration: "3-5 days",
          timing: "1 hour before or 2 hours after meals",
          instructions: "STRICTLY INDICATED ONLY IF BLOODY DIARRHEA (Dysentery), high fever, or confirmed invasive bacterial infection. Routine watery diarrhea DOES NOT require antibiotics.",
          indication_note: "Strictly for Invasive Bacillary Dysentery only"
        }
      ],
      supportive_management: [
        "Continued oral feeding: khichuri, green coconut water, chira water, banana (rich in potassium)",
        "Never starve the patient; continued feeding promotes gut mucosal regeneration",
        "Strict hand hygiene with soap and water after latrine use and before preparing food"
      ],
      precautions_and_warnings: [
        "DO NOT use antimotility agents (Loperamide) in infectious or bloody diarrhea — risk of toxic megacolon",
        "Empirical antibiotics are harmful and contraindicated in uncomplicated watery viral gastroenteritis"
      ],
      referral_criteria: [
        "Signs of severe dehydration requiring immediate IV Ringer's Lactate / Cholera Saline resuscitation",
        "Inability to drink or retain oral fluids due to persistent vomiting",
        "Oliguria / anuria for > 8 hours"
      ]
    }
  },
  {
    name: "Peptic Ulcer Disease & GERD",
    name_bn: "পেপটিক আলসার ও গ্যাস্ট্রোইসোফেজিয়াল রিফ্লাক্স (গ্যাস্ট্রিক)",
    slug: "peptic-ulcer-disease-and-gerd",
    icd11_code: "DA42",
    icd10_code: "K27",
    category: "Gastrointestinal",
    typical_symptoms: ["epigastric burning pain", "heartburn", "acid regurgitation", "bloating", "early satiety"],
    supporting_findings: ["Epigastric tenderness on deep palpation", "Pain relieved by food or antacids (Duodenal) or aggravated by food (Gastric)"],
    conflicting_findings: ["Radiating crushing retrosternal pain with diaphoresis (rule out Acute Coronary Syndrome first!)"],
    missing_info_checks: ["History of NSAID, Aspirin, or Steroid use", "Duration of symptoms", "Presence of alarm signs (weight loss, dysphagia, hematemesis)"],
    red_flags: ["Hematemesis (vomiting blood / coffee ground emesis)", "Melena (black tarry sticky stools)", "Progressive dysphagia (difficulty swallowing)", "Unintentional significant weight loss", "Peritoneal signs indicating perforation"],
    recommended_investigations: ["Upper GI Endoscopy (UGIE) with H. pylori biopsy if alarm features or refractory", "Complete Blood Count (CBC) for anemia", "H. pylori stool antigen test"],
    prevalence_tier: "common",
    evidence_quality: "DGHS National Treatment Protocol & NICE Clinical Guidelines",
    source: "DGHS Bangladesh Gastrointestinal Care Protocol & NICE",
    guideline: {
      guideline_title: "DGHS Bangladesh Protocol for Dyspepsia, PUD and Acid-Peptic Disorders",
      source_organization: "DGHS Bangladesh",
      publication_date: "2024",
      version: "v2.0",
      first_line_treatment: [
        {
          generic_name: "Esomeprazole",
          dosage_form: "Capsule",
          strength: "20mg",
          standard_dose: "20mg or 40mg once to twice daily",
          standard_frequency: "1-2 times daily",
          standard_duration: "14-28 days",
          timing: "30-60 minutes before breakfast (and dinner if BID)",
          instructions: "Must be taken on an empty stomach for maximum acid suppression.",
          evidence_level: "DGHS Level 1 / Grade A"
        },
        {
          generic_name: "Antacid / Magnesium Hydroxide + Aluminium Hydroxide",
          dosage_form: "Suspension",
          strength: "Standard",
          standard_dose: "2 teaspoonfuls (10 mL)",
          standard_frequency: "3 times daily, 1 hour after meals and at bedtime",
          standard_duration: "As needed for breakthrough symptoms",
          timing: "1 hour after meals",
          instructions: "Provides rapid symptomatic relief while PPI achieves steady-state inhibition.",
          evidence_level: "DGHS Level 2"
        }
      ],
      alternative_treatment: [
        {
          generic_name: "Rabeprazole",
          dosage_form: "Tablet",
          strength: "20mg",
          standard_dose: "20mg once daily",
          standard_frequency: "Once daily before breakfast",
          standard_duration: "14-28 days",
          timing: "30 minutes before meal",
          instructions: "Fast onset PPI with minimal CYP2C19 dependency.",
          indication_note: "Alternative PPI"
        }
      ],
      supportive_management: [
        "Avoid heavy meals right before bedtime; maintain a 2-3 hour gap between dinner and sleeping",
        "Elevate head end of bed by 15 cm for nocturnal acid reflux symptoms",
        "Avoid trigger foods: deep-fried street foods, excessive red chili, caffeine, carbonated drinks, and tobacco"
      ],
      precautions_and_warnings: [
        "In patients > 45 years with new dyspepsia or any patient with alarm symptoms, prompt endoscopy is mandatory before long-term PPI suppression",
        "Review and withdraw ulcerogenic NSAIDs wherever possible"
      ],
      referral_criteria: [
        "Upper GI bleeding (Hematemesis or Melena)",
        "Persistent vomiting or palpable epigastric mass",
        "Progressive difficulty swallowing solid foods"
      ]
    }
  },
  {
    name: "Urinary Tract Infection (Uncomplicated Cystitis)",
    name_bn: "মূত্রনালীর সংক্রমণ (ইউরিনারি ট্র্যাক্ট ইনফেকশন - ইউটিআই)",
    slug: "urinary-tract-infection-uncomplicated-cystitis",
    icd11_code: "GC08",
    icd10_code: "N39.0",
    category: "Nephrology & Urology",
    typical_symptoms: ["dysuria (pain/burning during urination)", "increased urinary frequency", "urinary urgency", "suprapubic tenderness", "cloudy or foul-smelling urine"],
    supporting_findings: ["Urine routine showing pus cells > 5-10 / HPF", "Presence of microscopic hematuria and positive nitrites/leukocyte esterase"],
    conflicting_findings: ["High spiking fever with costovertebral angle loin tenderness (indicates Pyelonephritis!)"],
    missing_info_checks: ["Urine Routine & Microscopic Examination (R/M/E)", "Pregnancy status in females of reproductive age", "History of recurrent UTIs or catheterization"],
    red_flags: ["High fever with chills and severe loin/flank pain (Acute Pyelonephritis)", "Sepsis indicators (hypotension, altered sensorium, tachycardia)", "Gross painless hematuria in older adults (bladder neoplasm rule out)"],
    recommended_investigations: ["Urine Routine & Microscopic Examination (R/M/E)", "Urine Culture & Sensitivity (C/S) prior to starting antibiotics", "USG of KUB region with PVR (Post-void residual) if recurrent"],
    prevalence_tier: "common",
    evidence_quality: "DGHS Bangladesh Antimicrobial Guidelines 2024 / EAU Guidelines",
    source: "DGHS Bangladesh National Guidelines for Antibiotic Use & EAU",
    guideline: {
      guideline_title: "DGHS National Antimicrobial Protocol for Urinary Tract Infections",
      source_organization: "DGHS Bangladesh",
      publication_date: "2024",
      version: "v2.0",
      first_line_treatment: [
        {
          generic_name: "Nitrofurantoin",
          dosage_form: "Capsule",
          strength: "100mg",
          standard_dose: "100mg twice daily (Modified Release) or 50mg 4 times daily",
          standard_frequency: "2 times daily (12 hourly)",
          standard_duration: "5 days for acute uncomplicated cystitis in women",
          timing: "With food or milk",
          instructions: "Excellent urinary concentration with minimal systemic resistance. Take with food. May color urine dark yellow/brown.",
          evidence_level: "DGHS First-Line / Grade A"
        }
      ],
      alternative_treatment: [
        {
          generic_name: "Cefixime",
          dosage_form: "Capsule",
          strength: "200mg or 400mg",
          standard_dose: "200mg twice daily or 400mg once daily",
          standard_frequency: "2 times daily (12 hourly)",
          standard_duration: "5-7 days",
          timing: "After meal",
          instructions: "Safe in pregnancy and renal impairment. Reserve for culture-guided or nitrofurantoin-contraindicated cases.",
          indication_note: "Safe option in pregnancy"
        }
      ],
      supportive_management: [
        "Generous fluid hydration: 2.5 - 3 Liters water daily to promote mechanical flushing of bacteria",
        "Regular complete bladder emptying; avoid holding urine for prolonged hours",
        "Alkalinizing agent (Potassium citrate & Citric acid) for immediate relief of burning micturition"
      ],
      precautions_and_warnings: [
        "Nitrofurantoin is CONTRAINDICATED in severe renal impairment (eGFR < 30 mL/min) and at term pregnancy (weeks 38-42)",
        "Obtain urine culture before antibiotics whenever possible"
      ],
      referral_criteria: [
        "Suspected Acute Pyelonephritis (high fever, rigors, flank pain, vomiting)",
        "UTI in male patients (requires urological evaluation for obstruction/prostatitis)"
      ]
    }
  },
  {
    name: "Dengue Fever (Non-Severe)",
    name_bn: "ডেঙ্গু জ্বর (সাধারণ/নন-সিভিয়ার)",
    slug: "dengue-fever-non-severe",
    icd11_code: "1D20",
    icd10_code: "A97",
    category: "Infectious & Tropical",
    typical_symptoms: ["sudden high fever", "severe retro-orbital headache (behind eyes)", "severe myalgia and arthralgia (breakbone fever)", "nausea", "flushed skin / rash"],
    supporting_findings: ["Dengue NS1 Antigen positive (Day 1-5)", "Leukopenia (WBC < 4000) with progressive thrombocytopenia (Platelets < 150,000)", "Rising Hematocrit (HCT)"],
    conflicting_findings: ["Purulent productive sputum (indicates bacterial pneumonia)", "Marked meningismus without shock"],
    missing_info_checks: ["Daily Complete Blood Count (CBC) with Hematocrit and Platelet count", "Dengue NS1 Ag or IgM/IgG antibody", "Monitoring of warning signs (abdominal pain, vomiting, lethargy)"],
    red_flags: ["SEVERE DENGUE WARNING SIGNS: Persistent vomiting, severe abdominal pain, clinical fluid accumulation (pleural effusion/ascites), mucosal bleeding, lethargy, sudden drop in fever with cold clammy extremities (Dengue Shock Syndrome)"],
    recommended_investigations: ["Complete Blood Count (CBC) with Platelet Count & Hematocrit (Daily)", "Dengue NS1 Antigen (Day 1-5)", "Dengue IgM/IgG Antibody (from Day 5 onward)", "Serum ALT/AST", "Serum Creatinine"],
    prevalence_tier: "common",
    evidence_quality: "DGHS National Clinical Management Guidelines for Dengue 2024",
    source: "DGHS Bangladesh National Dengue Clinical Management Committee & WHO",
    guideline: {
      guideline_title: "DGHS National Guidelines for Clinical Management of Dengue Syndrome (6th Edition)",
      source_organization: "DGHS Bangladesh",
      publication_date: "2024",
      version: "v6.1",
      first_line_treatment: [
        {
          generic_name: "Paracetamol",
          dosage_form: "Tablet",
          strength: "500mg",
          standard_dose: "500mg - 1000mg (Max 4g/day for adults, 60mg/kg/day for children)",
          standard_frequency: "Every 6 hours as needed for fever > 100°F",
          standard_duration: "During febrile phase",
          timing: "After meal",
          instructions: "ONLY Paracetamol is permitted for fever control. Strict dose monitoring to avoid hepatotoxicity.",
          evidence_level: "DGHS Level 1 / Absolute Mandate"
        },
        {
          generic_name: "Oral Rehydration Salts (ORS) & Clear Fluids",
          dosage_form: "Oral solution",
          strength: "Balanced Electrolyte Fluid",
          standard_dose: "2500 - 3000 mL/day for average adult",
          standard_frequency: "Frequent sips throughout the day and night",
          standard_duration: "Throughout febrile and critical phase (Days 3-7)",
          timing: "Continuous throughout day",
          instructions: "Maintenance fluid balance: oral saline, green coconut water, fruit juice, soup. Maintain adequate urine output (> 0.5 mL/kg/hour).",
          evidence_level: "DGHS Level 1 / Critical Life-Saving"
        }
      ],
      alternative_treatment: [],
      supportive_management: [
        "Bed rest under a mosquito net to prevent transmission to family members",
        "Tepid water sponging with normal room-temperature water for temperature > 101°F",
        "Monitor urine output: must urinate at least once every 4-6 hours"
      ],
      precautions_and_warnings: [
        "ABSOLUTELY CONTRAINDICATED: Aspirin, Ibuprofen, Naproxen, Diclofenac, Ketorolac, and ALL OTHER NSAIDs or Steroids. They cause fatal gastric bleeding and precipitate Dengue Shock Syndrome!",
        "Antibiotics are entirely useless in viral dengue fever and must NOT be prescribed empirically"
      ],
      referral_criteria: [
        "ANY WARNING SIGN: Severe abdominal pain, persistent vomiting, bleeding from nose/gums/stool, sudden lethargy, drop in urine output",
        "Rapidly rising Hematocrit (> 20% rise) concurrent with rapid drop in platelet count (< 50,000)",
        "Dengue Shock Syndrome (narrow pulse pressure < 20 mmHg, cold clammy skin, systolic BP < 90)"
      ]
    }
  }
];

const DRUG_INTERACTIONS = [
  {
    drug_a: "ciprofloxacin",
    drug_b: "theophylline",
    severity: "critical",
    clinical_explanation: "Ciprofloxacin potently inhibits cytochrome P450 CYP1A2, drastically reducing theophylline clearance by up to 50%. This causes theophylline toxicity with cardiac arrhythmias, seizures, and potential fatality.",
    mechanism: "Competitive inhibition of hepatic CYP1A2 enzyme by fluoroquinolones.",
    recommended_action: "Avoid combination. If co-administration is unavoidable, reduce theophylline dosage by 50% and closely monitor serum theophylline levels.",
    source: "BNF 86 / DGDA Clinical Pharmacology"
  },
  {
    drug_a: "ciprofloxacin",
    drug_b: "antacid",
    severity: "high",
    clinical_explanation: "Divalent and trivalent cations (aluminium, magnesium, calcium) in antacids chelate ciprofloxacin in the gastrointestinal tract, reducing ciprofloxacin oral absorption by up to 90%.",
    mechanism: "Insoluble chelate complex formation in gut lumen.",
    recommended_action: "Separate administration: Take Ciprofloxacin at least 2 hours before or 4-6 hours after antacid ingestion.",
    source: "DGDA Formulary / BNF"
  },
  {
    drug_a: "warfarin",
    drug_b: "ciprofloxacin",
    severity: "critical",
    clinical_explanation: "Fluoroquinolones augment the anticoagulant action of warfarin, leading to extreme INR prolongation and life-threatening internal hemorrhage.",
    mechanism: "Inhibition of warfarin CYP-mediated metabolism and gut flora vitamin K synthesis.",
    recommended_action: "Avoid concurrent use or monitor INR within 2-3 days of starting antibiotic and adjust warfarin dose downwards.",
    source: "BNF / American College of Cardiology"
  },
  {
    drug_a: "metformin",
    drug_b: "contrast",
    severity: "critical",
    clinical_explanation: "Intravenous iodinated radiocontrast media in patients taking Metformin can precipitate contrast-induced acute renal failure, triggering fatal Metformin-associated lactic acidosis (MALA).",
    mechanism: "Accumulation of metformin during transient contrast nephropathy.",
    recommended_action: "Withhold Metformin 48 hours prior to and 48 hours after intravascular radiocontrast imaging. Resume only after verifying stable renal function.",
    source: "RCR / BADAS Clinical Diabetes Guidelines"
  },
  {
    drug_a: "clopidogrel",
    drug_b: "omeprazole",
    severity: "high",
    clinical_explanation: "Omeprazole inhibits CYP2C19, preventing metabolic bioactivation of the prodrug Clopidogrel to its active antiplatelet form. This significantly increases the risk of recurrent ischemic cardiac events and stent thrombosis.",
    mechanism: "Competitive CYP2C19 inhibition.",
    recommended_action: "Switch Omeprazole to Pantoprazole or Rabeprazole, which exhibit significantly less CYP2C19 inhibition.",
    source: "FDA Drug Safety Communication / DGHS Cardiology"
  },
  {
    drug_a: "losartan",
    drug_b: "spironolactone",
    severity: "high",
    clinical_explanation: "Concurrent use of Angiotensin Receptor Blockers (Losartan) with Potassium-sparing diuretics (Spironolactone) causes severe additive hyperkalemia, which can precipitate fatal cardiac conduction blocks.",
    mechanism: "Additive suppression of aldosterone-mediated renal potassium excretion.",
    recommended_action: "Monitor serum potassium and creatinine within 1-2 weeks of initiating combination. Do not prescribe potassium supplements.",
    source: "NICE Guidelines / DGHS Hypertension Protocol"
  },
  {
    drug_a: "paracetamol",
    drug_b: "paracetamol",
    severity: "critical",
    clinical_explanation: "Therapeutic duplication: Prescribing multiple combination products containing Paracetamol simultaneously risks exceeding the 4000mg/day ceiling, causing severe acute centrilobular hepatic necrosis.",
    mechanism: "Saturation of glucuronidation/sulfation pathways with accumulation of toxic NAPQI metabolite.",
    recommended_action: "Prescribe only one paracetamol-containing agent. Ensure total 24-hour dose does not exceed 4000 mg for adults.",
    source: "DGDA Safety Advisory / British Journal of Clinical Pharmacology"
  },
  {
    drug_a: "ibuprofen",
    drug_b: "aspirin",
    severity: "high",
    clinical_explanation: "Concurrent use of multiple non-steroidal anti-inflammatory drugs drastically compounds gastric mucosal ulceration risk and impairs platelet anti-aggregatory cardioprotection.",
    mechanism: "Synergistic inhibition of cyclooxygenase COX-1 and gastric protective prostaglandins.",
    recommended_action: "Do not combine NSAIDs. If cardioprotective low-dose aspirin is required, add a proton pump inhibitor (e.g. Esomeprazole).",
    source: "BNF / DGHS Internal Medicine"
  }
];

const SYMPTOM_MAPPINGS = [
  {
    symptom_key: "fever",
    canonical_name: "Fever / Pyrexia",
    name_bn: "জ্বর (Fever)",
    synonyms: ["fever", "pyrexia", "high temp", "temperature", "jor", "jhor", "gaye jor", "জ্বর", "গায়ে জ্বর", "জড়", "গায়ের তাপমাত্রা"],
    category: "General & Constitutional",
    emergency_level: 4,
    associated_conditions: ["Acute Pharyngotonsillitis", "Dengue Fever (Non-Severe)", "Acute Gastroenteritis", "Urinary Tract Infection (Uncomplicated Cystitis)"]
  },
  {
    symptom_key: "shortness_of_breath",
    canonical_name: "Shortness of Breath / Dyspnea",
    name_bn: "শ্বাসকষ্ট (Shortness of Breath)",
    synonyms: ["shortness of breath", "dyspnea", "breathlessness", "difficulty breathing", "shash kosto", "shashkoshtho", "hapan", "শ্বাসকষ্ট", "দম বন্ধ হওয়া", "হাঁপানি"],
    category: "Respiratory",
    emergency_level: 9,
    red_flag_alert: "🚨 EMERGENCY ALERT: Acute severe dyspnea requires immediate evaluation for Acute Pulmonary Edema, Severe Asthma/COPD, Pneumothorax, or Anaphylaxis. Check oxygen saturation and vitals immediately.",
    associated_conditions: ["Bronchial Asthma (Exacerbation)", "Community Acquired Pneumonia"]
  },
  {
    symptom_key: "chest_pain",
    canonical_name: "Chest Pain / Pressure",
    name_bn: "বুকে ব্যথা (Chest Pain)",
    synonyms: ["chest pain", "chest pressure", "chest tightness", "angina", "buk betha", "buker betha", "buke chap", "বুকে ব্যথা", "বুকে চাপ", "বুকে জ্বালা"],
    category: "Cardiovascular",
    emergency_level: 10,
    red_flag_alert: "🚨 CRITICAL EMERGENCY: Acute chest pain must be treated as potential Acute Coronary Syndrome (Myocardial Infarction), Aortic Dissection, or Pulmonary Embolism until ruled out with 12-lead ECG and Troponin.",
    associated_conditions: ["Essential Hypertension", "Peptic Ulcer Disease & GERD"]
  },
  {
    symptom_key: "sore_throat",
    canonical_name: "Sore Throat / Pharyngalgia",
    name_bn: "গলা ব্যথা (Sore Throat)",
    synonyms: ["sore throat", "throat pain", "pain on swallowing", "odynophagia", "gola betha", "gola khor khor", "গলা ব্যথা", "ঢোক গিলতে ব্যথা", "গলা খুসখুস"],
    category: "ENT (Ear, Nose, Throat)",
    emergency_level: 3,
    associated_conditions: ["Acute Pharyngotonsillitis"]
  },
  {
    symptom_key: "dysuria",
    canonical_name: "Dysuria / Painful Urination",
    name_bn: "প্রস্রাবে জ্বালাপোড়া ও ব্যথা",
    synonyms: ["dysuria", "painful urination", "burning urination", "prosrabe jala", "prosrabe betha", "প্রস্রাবে জ্বালাপোড়া", "প্রস্রাবে ব্যথা", "ঘন ঘন প্রস্রাব"],
    category: "Nephrology & Urology",
    emergency_level: 4,
    associated_conditions: ["Urinary Tract Infection (Uncomplicated Cystitis)"]
  },
  {
    symptom_key: "watery_diarrhea",
    canonical_name: "Watery Diarrhea / Loose Stools",
    name_bn: "পাতলা পায়খানা / ডায়রিয়া",
    synonyms: ["diarrhea", "loose motion", "watery stool", "patla paikhana", "patla paykhana", "diariya", "পাতলা পায়খানা", "ডায়রিয়া", "পেট নামা"],
    category: "Gastrointestinal",
    emergency_level: 6,
    associated_conditions: ["Acute Gastroenteritis"]
  },
  {
    symptom_key: "epigastric_pain",
    canonical_name: "Epigastric Pain / Heartburn",
    name_bn: "পেটের উপরিভাগে জ্বালা ও গ্যাস",
    synonyms: ["gastric", "acidity", "heartburn", "epigastric pain", "indigestion", "pet betha", "gaser betha", "buk jala", "পেট ব্যথা", "গ্যাস্ট্রিক", "বুকে জ্বালাপোড়া", "এসিডিটি"],
    category: "Gastrointestinal",
    emergency_level: 4,
    associated_conditions: ["Peptic Ulcer Disease & GERD"]
  },
  {
    symptom_key: "headache",
    canonical_name: "Headache / Cephalea",
    name_bn: "মাথা ব্যথা (Headache)",
    synonyms: ["headache", "migraine", "cephalea", "matha betha", "matha bhor", "মাথা ব্যথা", "মাথা ধরা", "অর্ধকপালি"],
    category: "Neurology",
    emergency_level: 4,
    associated_conditions: ["Essential Hypertension", "Dengue Fever (Non-Severe)", "Acute Pharyngotonsillitis"]
  },
  {
    symptom_key: "retro_orbital_pain",
    canonical_name: "Retro-orbital Eye Pain",
    name_bn: "চোখের পেছনে তীব্র ব্যথা",
    synonyms: ["eye pain", "pain behind eye", "retro orbital pain", "chokhe betha", "chokher pichone betha", "চোখের পেছনে ব্যথা", "চোখ ব্যথা"],
    category: "Infectious & Tropical",
    emergency_level: 6,
    associated_conditions: ["Dengue Fever (Non-Severe)"]
  }
];

async function seed() {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGO_URI not found in env");
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log("Connected to MongoDB Atlas for Clinical CDSS Knowledge Base seeding...");

  // 1. Seed Conditions & Guidelines
  for (const cond of CONDITIONS) {
    const { guideline, ...condData } = cond;
    const conditionDoc = await ClinicalCondition.findOneAndUpdate(
      { slug: condData.slug },
      { $set: condData },
      { upsert: true, new: true }
    );
    console.log(`✓ Condition seeded: ${conditionDoc.name} (${conditionDoc.icd11_code})`);

    if (guideline) {
      await ClinicalGuideline.findOneAndUpdate(
        { condition_name: conditionDoc.name, source_organization: guideline.source_organization },
        { 
          $set: {
            ...guideline,
            condition_id: conditionDoc._id,
            condition_name: conditionDoc.name
          } 
        },
        { upsert: true }
      );
      console.log(`  └─ Guideline seeded: ${guideline.guideline_title}`);
    }
  }

  // 2. Seed Drug Interactions
  for (const item of DRUG_INTERACTIONS) {
    await DrugInteraction.findOneAndUpdate(
      { drug_a: item.drug_a, drug_b: item.drug_b },
      { $set: item },
      { upsert: true }
    );
  }
  console.log(`✓ Seeded ${DRUG_INTERACTIONS.length} critical & high drug-drug interaction pairs.`);

  // 3. Seed Symptom Mappings
  for (const sm of SYMPTOM_MAPPINGS) {
    await SymptomMapping.findOneAndUpdate(
      { symptom_key: sm.symptom_key },
      { $set: sm },
      { upsert: true }
    );
  }
  console.log(`✓ Seeded ${SYMPTOM_MAPPINGS.length} multilingual symptom mappings.`);

  const [condCount, guideCount, interCount, sympCount] = await Promise.all([
    ClinicalCondition.countDocuments(),
    ClinicalGuideline.countDocuments(),
    DrugInteraction.countDocuments(),
    SymptomMapping.countDocuments()
  ]);

  console.log("\n=======================================================");
  console.log("CLINICAL DECISION SUPPORT KNOWLEDGE BASE SUMMARY");
  console.log(`Clinical Conditions (ICD-11): ${condCount}`);
  console.log(`Clinical Guidelines (DGHS/WHO): ${guideCount}`);
  console.log(`Drug-Drug Interactions: ${interCount}`);
  console.log(`Multilingual Symptom Mappings: ${sympCount}`);
  console.log("=======================================================\n");

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Clinical seeding failed:", err);
  process.exit(1);
});

