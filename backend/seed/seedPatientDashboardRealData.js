const mongoose = require("mongoose");
const crypto = require("crypto");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const User = require("../models/User");
const Doctor = require("../models/Doctor");
const Pharmacy = require("../models/Pharmacy");
const Hospital = require("../models/Hospital");
const Medicine = require("../models/Medicine");
const Appointment = require("../models/Appointment");
const Prescription = require("../models/Prescription");
const Order = require("../models/PharmacyOrder");
const Payment = require("../models/Payment");
const HealthRecord = require("../models/HealthRecord");
const Measurement = require("../models/HealthMeasurement");
const Trip = require("../models/AmbulanceTrip");
const HealthShare = require("../models/HealthShare");

async function seedPatientDashboard() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("Connected to MongoDB Atlas for Patient Dashboard Seeding...");

  // 1. Locate patient Tahmidur Rahman
  let patient = await User.findOne({ email: "patient@niramoy.health" });
  if (!patient) {
    console.error("Patient user not found!");
    process.exit(1);
  }

  console.log(`Target Patient: ${patient.name} (${patient._id})`);

  // 2. Update Patient Profile with complete medical baseline
  patient.blood_group = "B+";
  patient.gender = "male";
  patient.date_of_birth = new Date("1988-06-14");
  patient.address = "House 42, Road 3, Kazihata, Laxmipur, Rajshahi";
  patient.allergies = "Penicillin, Dust Mites, Sulfa drugs";
  patient.existing_conditions = "Essential Hypertension, Mild Hyperlipidemia";
  patient.current_medications = "Tab. Olmesartan 20mg (1+0+0), Tab. Rosuvastatin 10mg (0+0+1), Tab. Paracetamol 500mg SOS";
  patient.emergency_contact_name = "Nasima Rahman (Spouse)";
  patient.emergency_contact_phone = "+8801711223399";
  patient.medical_history = "Appendectomy in 2018 at RMCH (uncomplicated). Seasonal allergic rhinitis. Annual health screens up to date.";
  patient.is_verified = true;
  patient.is_email_verified = true;
  await patient.save();
  console.log("✅ Updated patient profile & health baseline.");

  const pId = patient._id;

  // 3. Find doctors in Rajshahi
  const drMonoarul = await Doctor.findOne({ name: /Monoarul/i }) || await Doctor.findOne({ specialty: /Medicine/i });
  const drRobbani = await Doctor.findOne({ name: /Robbani/i }) || await Doctor.findOne({ specialty: /Urology/i });
  const drPalash = await Doctor.findOne({ name: /Palash/i }) || await Doctor.findOne({ specialty: /Dent/i });
  const drJahangir = await User.findOne({ email: "doctor@niramoy.health" });

  // 4. Find pharmacies in Rajshahi
  const pharmLaxmipur = await Pharmacy.findOne({ name: /Laxmipur/i }) || await Pharmacy.findOne();
  const pharmShaheb = await Pharmacy.findOne({ name: /Shaheb/i }) || pharmLaxmipur;
  const pharmKazihata = await Pharmacy.findOne({ name: /Kazihata/i }) || pharmLaxmipur;

  // 5. Find medicines in catalog
  const medAce = await Medicine.findOne({ brand_name: /Ace 500/i }) || await Medicine.findOne();
  const medAnadol = await Medicine.findOne({ brand_name: /Anadol/i }) || await Medicine.findOne();
  const medSyrup = await Medicine.findOne({ brand_name: /Syrup/i }) || await Medicine.findOne();
  const medCaripran = await Medicine.findOne({ brand_name: /Caripran/i }) || await Medicine.findOne();

  // 6. Find ambulance driver
  const ambulanceDriver = await User.findOne({ role: "ambulance_op" }) || patient;

  // ─── CLEAR EXISTING DATA FOR CLEAN IDEMPOTENT POPULATION ───
  await Appointment.deleteMany({ $or: [{ patientId: pId }, { patient_id: pId }] });
  await Prescription.deleteMany({ patient_id: pId });
  await Order.deleteMany({ patient_id: pId });
  await HealthRecord.deleteMany({ patient: pId });
  await Measurement.deleteMany({ patient: pId });
  await Trip.deleteMany({ patient: pId });
  await HealthShare.deleteMany({ patient: pId });
  console.log("🧹 Cleaned prior patient records for clean idempotency.");

  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;

  // ─── 7. SEED APPOINTMENTS ───
  const appointmentsData = [
    {
      appointmentId: "NRM-APPT-2026-1114-08",
      serialNumber: "SN-08",
      patientId: pId,
      patient_id: pId,
      patientName: patient.name,
      patient_name: patient.name,
      doctorId: drMonoarul ? drMonoarul._id : null,
      doctor_id: drMonoarul ? drMonoarul._id : null,
      appointmentDate: new Date(now.getTime() + 2 * dayMs + 17 * 3600 * 1000), // 2 days later 5:00 PM
      time_slot: "05:30 PM",
      startTime: "05:30 PM",
      endTime: "05:50 PM",
      appointmentType: "In-person Consultation",
      consultation_type: "in_person",
      consultationFee: 1000,
      consultation_fee: 1000,
      currency: "BDT",
      status: "CONFIRMED",
      paymentStatus: "PAID",
      consultationReason: "Quarterly Routine Hypertension & Kidney Function Checkup",
      notes: "Room 925, Chowdhury Tower, Laxmipur, Rajshahi"
    },
    {
      appointmentId: "NRM-APPT-2026-1117-14",
      serialNumber: "SN-14",
      patientId: pId,
      patient_id: pId,
      patientName: patient.name,
      patient_name: patient.name,
      doctorId: drRobbani ? drRobbani._id : null,
      doctor_id: drRobbani ? drRobbani._id : null,
      appointmentDate: new Date(now.getTime() + 5 * dayMs + 18 * 3600 * 1000), // 5 days later 6:00 PM
      time_slot: "06:15 PM",
      startTime: "06:15 PM",
      endTime: "06:35 PM",
      appointmentType: "In-person Consultation",
      consultation_type: "in_person",
      consultationFee: 1200,
      consultation_fee: 1200,
      currency: "BDT",
      status: "CONFIRMED",
      paymentStatus: "PAID",
      consultationReason: "Renal Health Follow-up & Ultrasound Evaluation",
      notes: "Popular Diagnostic Center, Room 925, Rajshahi"
    },
    {
      appointmentId: "NRM-APPT-2026-1025-03",
      serialNumber: "SN-03",
      patientId: pId,
      patient_id: pId,
      patientName: patient.name,
      patient_name: patient.name,
      doctorId: drPalash ? drPalash._id : null,
      doctor_id: drPalash ? drPalash._id : null,
      appointmentDate: new Date(now.getTime() - 18 * dayMs + 17 * 3600 * 1000), // 18 days ago
      time_slot: "05:00 PM",
      startTime: "05:00 PM",
      endTime: "05:25 PM",
      appointmentType: "In-person Consultation",
      consultation_type: "in_person",
      consultationFee: 600,
      consultation_fee: 600,
      currency: "BDT",
      status: "COMPLETED",
      paymentStatus: "PAID",
      consultationReason: "Routine Dental Scaling and Fluoride Treatment",
      completed_at: new Date(now.getTime() - 18 * dayMs + 18 * 3600 * 1000)
    },
    {
      appointmentId: "NRM-APPT-2026-0920-11",
      serialNumber: "SN-11",
      patientId: pId,
      patient_id: pId,
      patientName: patient.name,
      patient_name: patient.name,
      doctorId: drMonoarul ? drMonoarul._id : null,
      doctor_id: drMonoarul ? drMonoarul._id : null,
      appointmentDate: new Date(now.getTime() - 52 * dayMs + 16 * 3600 * 1000), // 52 days ago
      time_slot: "04:30 PM",
      startTime: "04:30 PM",
      endTime: "04:55 PM",
      appointmentType: "In-person Consultation",
      consultation_type: "in_person",
      consultationFee: 1000,
      consultation_fee: 1000,
      currency: "BDT",
      status: "COMPLETED",
      paymentStatus: "PAID",
      consultationReason: "Blood Pressure Evaluation & Antihypertensive Adjustment",
      completed_at: new Date(now.getTime() - 52 * dayMs + 17 * 3600 * 1000)
    }
  ];

  const createdAppointments = await Appointment.insertMany(appointmentsData);
  console.log(`✅ Seeded ${createdAppointments.length} real appointments (2 upcoming, 2 past).`);

  // ─── 8. SEED PRESCRIPTIONS ───
  const prescriptionsData = [
    {
      prescription_number: "RX-RAJ-2026-0920-04",
      patient_id: pId,
      doctor_id: drMonoarul ? drMonoarul._id : null,
      appointment_id: createdAppointments[3]._id,
      appointment_number: createdAppointments[3].appointmentId,
      doctor_name: drMonoarul ? drMonoarul.name : "Prof. Dr. A.K.M. Monoarul Islam",
      doctor_specialization: "Medicine Specialist & Nephrologist (MD)",
      doctor_bmdc_reg: "A-28491",
      hospital_name: "Popular Diagnostic Center, Laxmipur, Rajshahi",
      diagnosis: "Essential Hypertension (Stage-1 Controlled), Mild Dyslipidemia",
      chief_complaints: "Mild morning occipital headache, occasional lethargy. BP recorded 136/86 mmHg.",
      vitals: {
        blood_pressure: "136/86 mmHg",
        pulse: "74 bpm",
        temperature: "98.4°F",
        weight: "72.4 kg"
      },
      medicines: [
        {
          medicine_name: "Tab. Olmesartan Medoxomil 20mg",
          generic_name: "Olmesartan Medoxomil",
          dosage: "1+0+0",
          duration: "3 months",
          timing: "After breakfast",
          instructions: "Take with half glass of water at the same time every morning."
        },
        {
          medicine_name: "Tab. Rosuvastatin 10mg",
          generic_name: "Rosuvastatin",
          dosage: "0+0+1",
          duration: "3 months",
          timing: "After dinner",
          instructions: "Bedtime dosage. Avoid grapefruit."
        },
        {
          medicine_name: "Tab. Paracetamol 500mg (Ace)",
          generic_name: "Paracetamol",
          dosage: "1+0+0",
          duration: "3 days",
          timing: "After meal",
          instructions: "Only take if tension headache recurs."
        }
      ],
      tests_advised: [
        "Complete Blood Count (CBC)",
        "Fasting Serum Lipid Profile",
        "Serum Creatinine with eGFR",
        "Urine Routine & Microscopic Examination (R/M/E)"
      ],
      advice: "Restrict dietary sodium to < 2g/day. Perform 30 minutes of brisk walking 5 days/week. Record home BP twice weekly.",
      follow_up_date: new Date(now.getTime() + 10 * dayMs),
      source_type: "in_person",
      is_verified: true,
      createdAt: new Date(now.getTime() - 52 * dayMs)
    },
    {
      prescription_number: "RX-RAJ-2026-1025-01",
      patient_id: pId,
      doctor_id: drPalash ? drPalash._id : null,
      appointment_id: createdAppointments[2]._id,
      appointment_number: createdAppointments[2].appointmentId,
      doctor_name: drPalash ? drPalash.name : "Dr. A.K.M. Asad Palash",
      doctor_specialization: "Dental Surgeon & Oral Health Specialist (BDS, MPH)",
      doctor_bmdc_reg: "D-19402",
      hospital_name: "Rajshahi Metropolitan Hospital, C&B Mor, Kazihata",
      diagnosis: "Mild Marginal Gingivitis (Sub-gingival Calculus)",
      chief_complaints: "Slight gingival bleeding while brushing, lower incisor tartar.",
      vitals: {
        blood_pressure: "124/80 mmHg",
        pulse: "72 bpm",
        temperature: "98.2°F",
        weight: "72.0 kg"
      },
      medicines: [
        {
          medicine_name: "Chlorhexidine 0.2% Mouthwash (Hexidine)",
          generic_name: "Chlorhexidine Gluconate",
          dosage: "10ml rinse twice daily",
          duration: "10 days",
          timing: "After brushing",
          instructions: "Swish thoroughly for 60 seconds after meals. Do not swallow."
        }
      ],
      tests_advised: ["OPG Dental Panoramic X-Ray if deep sensitivity emerges"],
      advice: "Use soft-bristled toothbrush with circular motions. Floss interdental spaces daily.",
      follow_up_date: new Date(now.getTime() + 160 * dayMs),
      source_type: "in_person",
      is_verified: true,
      createdAt: new Date(now.getTime() - 18 * dayMs)
    }
  ];

  const createdPrescriptions = await Prescription.insertMany(prescriptionsData);
  console.log(`✅ Seeded ${createdPrescriptions.length} authentic prescriptions.`);

  // ─── 9. SEED PHARMACY ORDERS ───
  const ordersData = [
    {
      order_number: "ORD-RX-RAJ-1022-89",
      patient_id: pId,
      pharmacy_id: pharmLaxmipur._id,
      pharmacy_name: pharmLaxmipur.name,
      prescription_id: createdPrescriptions[0]._id,
      prescription_required: true,
      prescription_verified: true,
      subtotal: 1045.50,
      delivery_fee: 30,
      discount: 45.50,
      total_amount: 1030.00,
      payment_method: "bkash",
      payment_status: "paid",
      status: "delivered",
      delivery_type: "home_delivery",
      delivery_address: {
        recipient_name: patient.name,
        phone: patient.phone,
        street: "House 42, Road 3, Kazihata",
        area: "Kazihata",
        city: "Rajshahi",
        additional_notes: "Leave with security desk if not reachable"
      },
      items: [
        {
          medicine_id: medAce ? medAce._id : new mongoose.Types.ObjectId(),
          brand_name: "Ace 500mg (Square Pharmaceuticals)",
          generic_name: "Paracetamol",
          dosage_form: "Tablet",
          strength: "500mg",
          quantity: 2,
          unit_price: 10.8,
          total_price: 21.60
        },
        {
          medicine_id: medAnadol ? medAnadol._id : new mongoose.Types.ObjectId(),
          brand_name: "Anadol Plus (Square Pharmaceuticals)",
          generic_name: "Paracetamol + Tramadol",
          dosage_form: "Tablet",
          strength: "37.5mg/325mg",
          quantity: 3,
          unit_price: 72.27,
          total_price: 216.81
        },
        {
          medicine_id: medCaripran ? medCaripran._id : new mongoose.Types.ObjectId(),
          brand_name: "Caripran 1.5mg (Incepta Pharmaceuticals)",
          generic_name: "Cariprazine",
          dosage_form: "Capsule",
          strength: "1.5mg",
          quantity: 1,
          unit_price: 570.2,
          total_price: 570.20
        }
      ],
      createdAt: new Date(now.getTime() - 21 * dayMs)
    },
    {
      order_number: "ORD-RX-RAJ-1108-14",
      patient_id: pId,
      pharmacy_id: pharmKazihata._id,
      pharmacy_name: pharmKazihata.name,
      prescription_required: false,
      prescription_verified: false,
      subtotal: 340.00,
      delivery_fee: 30,
      discount: 0,
      total_amount: 370.00,
      payment_method: "cash_on_delivery",
      payment_status: "pending",
      status: "preparing",
      delivery_type: "home_delivery",
      delivery_address: {
        recipient_name: patient.name,
        phone: patient.phone,
        street: "House 42, Kazihata",
        area: "Kazihata",
        city: "Rajshahi"
      },
      items: [
        {
          medicine_id: medSyrup ? medSyrup._id : new mongoose.Types.ObjectId(),
          brand_name: "Ace Mango Flavour 100ml Syrup",
          generic_name: "Paracetamol",
          dosage_form: "Syrup",
          strength: "100ml",
          quantity: 2,
          unit_price: 49.5,
          total_price: 99.00
        },
        {
          medicine_id: medAce ? medAce._id : new mongoose.Types.ObjectId(),
          brand_name: "Ace 500mg Blister Pack",
          generic_name: "Paracetamol",
          dosage_form: "Tablet",
          strength: "500mg",
          quantity: 20,
          unit_price: 10.8,
          total_price: 216.00
        }
      ],
      createdAt: new Date(now.getTime() - 4 * dayMs)
    },
    {
      order_number: "ORD-RX-RAJ-0915-02",
      patient_id: pId,
      pharmacy_id: pharmShaheb._id,
      pharmacy_name: pharmShaheb.name,
      subtotal: 620.00,
      delivery_fee: 30,
      discount: 20.00,
      total_amount: 630.00,
      payment_method: "sslcommerz",
      payment_status: "paid",
      status: "delivered",
      delivery_type: "home_delivery",
      delivery_address: {
        recipient_name: patient.name,
        phone: patient.phone,
        street: "Kazihata, Rajshahi",
        area: "Kazihata",
        city: "Rajshahi"
      },
      items: [
        {
          medicine_id: medCaripran ? medCaripran._id : new mongoose.Types.ObjectId(),
          brand_name: "Caripran 1.5mg",
          generic_name: "Cariprazine",
          dosage_form: "Capsule",
          strength: "1.5mg",
          quantity: 1,
          unit_price: 570.2,
          total_price: 570.20
        }
      ],
      createdAt: new Date(now.getTime() - 58 * dayMs)
    }
  ];

  const createdOrders = await Order.insertMany(ordersData);
  console.log(`✅ Seeded ${createdOrders.length} pharmacy orders.`);

  // ─── 10. SEED DIAGNOSTIC & LAB HEALTH RECORDS ───
  const recordsData = [
    {
      patient: pId,
      publicId: "REC-CBC-" + crypto.randomUUID().slice(0, 8),
      title: "Complete Blood Count (CBC) with ESR Report",
      kind: "cbc",
      categoryLabel: "Blood & Hematology",
      hospitalOrLabName: "Popular Diagnostic Center, Rajshahi",
      eventDate: new Date(now.getTime() - 14 * dayMs),
      reportDate: new Date(now.getTime() - 14 * dayMs),
      notes: "Hemoglobin: 14.4 g/dL (Ref: 13.0 - 17.0). Total RBC: 4.85 mil/cu.mm. WBC Count: 7,400 /cu.mm (Normal). Platelets: 265,000 /cu.mm. ESR: 12 mm in 1st hour. Impression: Normocytic normochromic blood picture. No immature leukocytes.",
      tags: ["CBC", "Hemoglobin", "Platelets", "ESR", "Popular Diagnostic"],
      verification: "lab_verified",
      mime: "application/pdf",
      fileName: "Popular_Lab_CBC_ESR_Tahmidur.pdf",
      size: 428000
    },
    {
      patient: pId,
      publicId: "REC-LIPID-" + crypto.randomUUID().slice(0, 8),
      title: "Fasting Serum Lipid Profile Panel",
      kind: "lipid_profile",
      categoryLabel: "Cardiovascular Health",
      hospitalOrLabName: "Rajshahi Medical College Hospital (RMCH) Central Clinical Lab",
      eventDate: new Date(now.getTime() - 14 * dayMs),
      reportDate: new Date(now.getTime() - 14 * dayMs),
      notes: "Fasting 12 hours verified. Total Cholesterol: 188 mg/dL (Desirable < 200). HDL Cholesterol: 46 mg/dL. LDL Cholesterol: 108 mg/dL (Optimal < 100). Serum Triglycerides: 168 mg/dL. Chol/HDL Ratio: 4.08. Target lipid profile well maintained on current therapy.",
      tags: ["Lipid Profile", "Cholesterol", "Triglycerides", "RMCH Lab", "Cardiology"],
      verification: "doctor_approved",
      mime: "application/pdf",
      fileName: "RMCH_Lipid_Profile_Tahmidur.pdf",
      size: 512000
    },
    {
      patient: pId,
      publicId: "REC-KFT-" + crypto.randomUUID().slice(0, 8),
      title: "Renal Function Test (RFT) & Serum Electrolytes",
      kind: "kft",
      categoryLabel: "Kidney & Renal Health",
      hospitalOrLabName: "Popular Diagnostic Center, Rajshahi",
      eventDate: new Date(now.getTime() - 28 * dayMs),
      reportDate: new Date(now.getTime() - 28 * dayMs),
      notes: "Serum Creatinine: 1.02 mg/dL (Ref: 0.7 - 1.3). Blood Urea Nitrogen (BUN): 16.4 mg/dL. eGFR (CKD-EPI): 94 mL/min/1.73m² (Normal renal clearance). Serum Sodium: 139 mmol/L. Serum Potassium: 4.3 mmol/L. Serum Chloride: 102 mmol/L.",
      tags: ["Creatinine", "eGFR", "Electrolytes", "Kidney Health", "Popular Lab"],
      verification: "lab_verified",
      mime: "application/pdf",
      fileName: "Popular_RFT_Creatinine_Tahmidur.pdf",
      size: 384000
    },
    {
      patient: pId,
      publicId: "REC-XRAY-" + crypto.randomUUID().slice(0, 8),
      title: "Digital Chest X-Ray (PA View)",
      kind: "xray",
      categoryLabel: "Radiology & Imaging",
      hospitalOrLabName: "Ibn Sina Hospital & Diagnostic Center, Rajshahi",
      eventDate: new Date(now.getTime() - 35 * dayMs),
      reportDate: new Date(now.getTime() - 35 * dayMs),
      notes: "Digital radiography high-contrast view. Lungs are clear with no focal consolidation or pleural effusion. Trachea is central. Costophrenic and cardiophrenic angles are acute. Heart size and mediastinum are within normal biological limits.",
      tags: ["X-Ray", "Chest PA", "Radiology", "Normal", "Ibn Sina"],
      verification: "lab_verified",
      mime: "image/jpeg",
      fileName: "IbnSina_Chest_XRay_PA_Tahmidur.jpg",
      size: 1450000
    },
    {
      patient: pId,
      publicId: "REC-USG-" + crypto.randomUUID().slice(0, 8),
      title: "Ultrasonography of Whole Abdomen & KUB",
      kind: "ultrasound",
      categoryLabel: "Diagnostic Ultrasound",
      hospitalOrLabName: "Medipath Diagnostic Complex, Laxmipur, Rajshahi",
      eventDate: new Date(now.getTime() - 65 * dayMs),
      reportDate: new Date(now.getTime() - 65 * dayMs),
      notes: "Liver is normal in size and echotexture with no focal lesion. Gall bladder, pancreas, and spleen are normal. Both kidneys normal in size, shape and parenchymal thickness. No calculus or hydronephrosis detected in KUB tract. Urinary bladder well distended with smooth wall contour.",
      tags: ["USG", "Abdomen", "KUB", "Medipath", "Ultrasound"],
      verification: "doctor_approved",
      mime: "application/pdf",
      fileName: "Medipath_USG_Abdomen_Tahmidur.pdf",
      size: 890000
    },
    {
      patient: pId,
      publicId: "REC-VAX-" + crypto.randomUUID().slice(0, 8),
      title: "Vaccination & Immunization Record",
      kind: "vaccination",
      categoryLabel: "Preventive Care",
      hospitalOrLabName: "Rajshahi City Corporation Immunization Center",
      eventDate: new Date(now.getTime() - 180 * dayMs),
      reportDate: new Date(now.getTime() - 180 * dayMs),
      notes: "1. Pfizer COVID-19 Comirnaty Booster (Completed)\n2. Hepatitis B Recombinant Vaccine 3-dose series (Completed - Protective anti-HBs >100 mIU/mL)\n3. Tetanus Toxoid (TT) Booster administered 2024.",
      tags: ["Vaccination", "COVID-19", "Hepatitis B", "Tetanus", "Immunization"],
      verification: "lab_verified",
      mime: "application/pdf",
      fileName: "RCC_Immunization_Tahmidur.pdf",
      size: 320000
    }
  ];

  const createdRecords = await HealthRecord.insertMany(recordsData);
  console.log(`✅ Seeded ${createdRecords.length} diagnostic health records & lab reports.`);

  // ─── 11. SEED HEALTH ANALYTICS TIME-SERIES MEASUREMENTS ───
  const measurementDays = [0, 2, 4, 7, 10, 14, 18, 22, 26, 30]; // over last 30 days
  const measurementsData = [];

  const bpReadings = [
    { sys: 122, dia: 78, pulse: 72 },
    { sys: 120, dia: 76, pulse: 70 },
    { sys: 124, dia: 80, pulse: 74 },
    { sys: 126, dia: 82, pulse: 76 },
    { sys: 121, dia: 79, pulse: 71 },
    { sys: 125, dia: 81, pulse: 75 },
    { sys: 123, dia: 77, pulse: 73 },
    { sys: 128, dia: 83, pulse: 78 },
    { sys: 122, dia: 78, pulse: 72 },
    { sys: 120, dia: 75, pulse: 69 }
  ];

  const glucoseReadings = [5.4, 5.6, 5.8, 5.5, 6.0, 5.7, 5.3, 5.6, 5.8, 5.5];
  const weightReadings = [72.6, 72.5, 72.4, 72.3, 72.2, 72.1, 72.0, 71.9, 71.8, 71.8];
  const tempReadings = [98.4, 98.6, 98.4, 98.2, 98.6, 98.4, 98.3, 98.5, 98.4, 98.2];

  measurementDays.forEach((daysAgo, idx) => {
    const mDate = new Date(now.getTime() - daysAgo * dayMs);
    const bp = bpReadings[idx];

    // Systolic
    measurementsData.push({
      patient: pId,
      kind: "systolic",
      value: bp.sys,
      unit: "mmHg",
      measuredAt: mDate,
      source: "patient_reported"
    });

    // Diastolic
    measurementsData.push({
      patient: pId,
      kind: "diastolic",
      value: bp.dia,
      unit: "mmHg",
      measuredAt: mDate,
      source: "patient_reported"
    });

    // Pulse
    measurementsData.push({
      patient: pId,
      kind: "pulse",
      value: bp.pulse,
      unit: "bpm",
      measuredAt: mDate,
      source: "patient_reported"
    });

    // Glucose (Fasting)
    measurementsData.push({
      patient: pId,
      kind: "glucose",
      value: glucoseReadings[idx],
      unit: "mmol/L",
      measuredAt: mDate,
      source: "patient_reported"
    });

    // Weight
    measurementsData.push({
      patient: pId,
      kind: "weight",
      value: weightReadings[idx],
      unit: "kg",
      measuredAt: mDate,
      source: "patient_reported"
    });

    // Temperature
    measurementsData.push({
      patient: pId,
      kind: "temperature",
      value: tempReadings[idx],
      unit: "°F",
      measuredAt: mDate,
      source: "patient_reported"
    });
  });

  const createdMeasurements = await Measurement.insertMany(measurementsData);
  console.log(`✅ Seeded ${createdMeasurements.length} health analytics measurements (BP, Glucose, Pulse, Weight, Temp).`);

  // ─── 12. SEED AMBULANCE TRIPS ───
  const tripsData = [
    {
      tripNumber: "TRIP-RAJ-2026-1002-09",
      requestKey: "req-amb-" + crypto.randomUUID(),
      patient: pId,
      driver: ambulanceDriver._id,
      ambulanceId: "AMB-RAJ-01",
      pickup: "House 42, Kazihata, Rajshahi",
      destination: "Rajshahi Medical College Hospital (RMCH) Emergency Triage",
      contactName: patient.name,
      contactPhone: patient.phone,
      status: "completed",
      fareMinor: 120000, // ৳1200
      paymentStatus: "unbilled",
      history: [
        { status: "requested", at: new Date(now.getTime() - 40 * dayMs) },
        { status: "accepted", at: new Date(now.getTime() - 40 * dayMs + 3 * 60000) },
        { status: "arriving", at: new Date(now.getTime() - 40 * dayMs + 8 * 60000) },
        { status: "picked_up", at: new Date(now.getTime() - 40 * dayMs + 18 * 60000) },
        { status: "completed", at: new Date(now.getTime() - 40 * dayMs + 34 * 60000) }
      ],
      createdAt: new Date(now.getTime() - 40 * dayMs)
    }
  ];

  const createdTrips = await Trip.insertMany(tripsData);
  console.log(`✅ Seeded ${createdTrips.length} ambulance trips.`);

  // ─── 13. SEED PERMANENT PRIMARY HEALTH PASS (QR PASSPORT) ───
  const token = crypto.randomBytes(24).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

  const primaryHealthShare = new HealthShare({
    publicId: "PASS-TAHMID-" + crypto.randomUUID().slice(0, 8).toUpperCase(),
    patient: pId,
    tokenHash: tokenHash,
    label: "Tahmidur Rahman — Verified Personal Medical Health Passport",
    isPrimaryPersonalQR: true,
    accessModePolicy: "standard",
    recordIds: createdRecords.map(r => r.publicId),
    prescriptionIds: createdPrescriptions.map(p => p._id),
    fields: [
      "blood_group",
      "allergies",
      "existing_conditions",
      "current_medications",
      "medical_history",
      "emergency_contact_name",
      "emergency_contact_phone",
      "date_of_birth",
      "gender"
    ],
    allowEmergencyRequests: true,
    accessCount: 4,
    lastAccessedAt: new Date(now.getTime() - 3 * dayMs),
    expiresAt: new Date(now.getTime() + 365 * dayMs),
    createdAt: new Date(now.getTime() - 45 * dayMs)
  });

  await primaryHealthShare.save();
  console.log(`✅ Seeded permanent QR Health Pass (${primaryHealthShare.publicId}).`);

  console.log("\n=======================================================");
  console.log("🎉 PATIENT DASHBOARD DATA SEEDING COMPLETE FOR TAHMIDUR RAHMAN!");
  console.log("=======================================================\n");

  await mongoose.disconnect();
}

seedPatientDashboard().catch(err => {
  console.error("Seeding error:", err);
  process.exit(1);
});

