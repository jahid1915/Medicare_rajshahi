const http = require("http");

async function postJson(url, data) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const body = JSON.stringify(data);
    const req = http.request({
      hostname: u.hostname,
      port: u.port,
      path: u.pathname + u.search,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body)
      }
    }, res => {
      let raw = "";
      res.on("data", chunk => raw += chunk);
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(raw) });
        } catch (e) {
          resolve({ status: res.statusCode, raw });
        }
      });
    });
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

async function getJson(url) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = http.request({
      hostname: u.hostname,
      port: u.port,
      path: u.pathname + u.search,
      method: "GET"
    }, res => {
      let raw = "";
      res.on("data", chunk => raw += chunk);
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(raw) });
        } catch (e) {
          resolve({ status: res.statusCode, raw });
        }
      });
    });
    req.on("error", reject);
    req.end();
  });
}

async function runTests() {
  console.log("=== Testing Clinical Intelligence API Endpoints ===");

  // Test 1: Normalize Bangla / Banglish symptoms
  const normRes = await postJson("http://localhost:5000/api/clinical/normalize-symptoms", {
    text: "amar jor, shash kosto ar buke chap lagche"
  });
  console.log("Test 1 - Normalize Symptoms:", normRes.status === 200 ? "PASS" : "FAIL");
  console.log("Matched symptoms:", normRes.data?.data?.normalized?.map(s => s.name));
  console.log("Red flags detected:", normRes.data?.data?.redFlags?.map(r => r.alert));

  // Test 2: Full Differential Diagnosis Analysis
  const diagRes = await postJson("http://localhost:5000/api/clinical/analyze-symptoms", {
    symptoms: "jor, gola betha, kashi",
    patientContext: { age: 28, gender: "male" }
  });
  console.log("Test 2 - Differential Diagnosis:", diagRes.status === 200 ? "PASS" : "FAIL");
  const diagnoses = diagRes.data?.data?.differential_diagnoses || [];
  console.log("Suggested Diagnoses Count:", diagnoses.length);
  diagnoses.slice(0, 3).forEach(d => {
    console.log(`- [${d.icd11_code}] ${d.name} (${d.qualitative_tier}) Score: ${d.match_score}`);
  });

  // Test 3: Treatment Guidelines
  const guideRes = await getJson("http://localhost:5000/api/clinical/guidelines/Acute%20Pharyngotonsillitis");
  console.log("Test 3 - Treatment Guidelines:", guideRes.status === 200 ? "PASS" : "FAIL");
  console.log("Guideline:", guideRes.data?.data?.title, `(${guideRes.data?.data?.organization})`);
  console.log("First-line medicines count:", guideRes.data?.data?.first_line_treatment?.length);

  // Test 4: Generic to Brand Catalog
  const brandRes = await getJson("http://localhost:5000/api/clinical/generics/Paracetamol/brands");
  console.log("Test 4 - Generic to Brand:", brandRes.status === 200 ? "PASS" : "FAIL");
  const brands = brandRes.data?.data || [];
  console.log("Found Paracetamol Brands in MongoDB:", brands.length);
  console.log("Sample brands:", brands.slice(0, 4).map(b => `${b.brand_name} (${b.manufacturer})`));

  // Test 5: Medication Safety & Interaction Check
  const safetyRes = await postJson("http://localhost:5000/api/clinical/safety-check", {
    prescribedMedicines: [
      { medicine_name: "Ciprocin 500", generic_name: "ciprofloxacin" },
      { medicine_name: "Theopex 200", generic_name: "theophylline" }
    ],
    patientContext: { allergies: "penicillin, ciprofloxacin" }
  });
  console.log("Test 5 - Medication Safety Engine:", safetyRes.status === 200 ? "PASS" : "FAIL");
  console.log("Safety Status:", safetyRes.data?.data?.safety_status);
  console.log("Warnings count:", safetyRes.data?.data?.warning_count);
  (safetyRes.data?.data?.warnings || []).forEach(w => {
    console.log(`- [${w.severity.toUpperCase()}] ${w.title}: ${w.explanation.slice(0, 80)}...`);
  });
}

runTests().catch(console.error);

