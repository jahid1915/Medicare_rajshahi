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

async function verifyAll() {
  console.log("=== Verifying Python FastAPI AI Microservice (Port 8000) ===");

  // 1. Health check
  const health = await getJson("http://127.0.0.1:8000/ai/v1/health");
  console.log("1. Microservice Health Check:", health.status === 200 ? "PASS" : "FAIL");
  console.log("   Loaded Models:", health.data.loaded_models);

  // 2. CKD Early Risk Screening
  const ckd = await postJson("http://127.0.0.1:8000/ai/v1/clinical/risk-screening", {
    age: 62,
    systolic_bp: 155,
    diastolic_bp: 95,
    bmi: 28.0,
    fasting_blood_glucose: 8.8,
    urine_albumin_dipstick: 2,
    serum_creatinine: 1.8,
    history_hypertension: 1
  });
  console.log("2. CKD Risk Screening:", ckd.status === 200 ? "PASS" : "FAIL");
  console.log(`   Calculated Risk: ${ckd.data.percentage} (${ckd.data.risk_tier})`);
  console.log(`   Clinical Action: ${ckd.data.clinical_action}`);

  // 3. Hospital Capacity Forecasting
  const ops = await postJson("http://127.0.0.1:8000/ai/v1/ops/forecast-capacity", {
    current_occupied_beds: 410,
    current_occupied_icu: 32
  });
  console.log("3. Hospital Bed Capacity Forecast:", ops.status === 200 ? "PASS" : "FAIL");
  console.log(`   Peak General Rate: ${ops.data.peak_general_occupancy_rate} | Peak ICU: ${ops.data.peak_icu_occupancy_rate}`);
  console.log(`   Surge Status: ${ops.data.surge_status}`);

  // 4. Pharmacy Demand & Stock-Out Prediction
  const pharma = await postJson("http://127.0.0.1:8000/ai/v1/pharmacy/forecast-demand", {
    medicine_name: "Seclo 20mg Capsule",
    current_stock_units: 35,
    daily_dispensed_history: [15, 18, 12, 16, 20, 14, 18],
    lead_time_days: 4
  });
  console.log("4. Pharmacy Demand Prediction:", pharma.status === 200 ? "PASS" : "FAIL");
  console.log(`   Days of Stock Remaining: ${pharma.data.days_of_stock_remaining} days`);
  console.log(`   Stock-out Risk: ${pharma.data.stock_out_risk_level}`);
  console.log(`   Recommended Order Qty: ${pharma.data.recommended_order_quantity} units`);

  // 5. ECG Rhythm & DSP Processing
  // Generate 2500 samples of synthetic ECG
  const samples = [];
  for (let i = 0; i < 2500; i++) {
    const t = i / 500.0;
    // P-QRS-T approximation
    let v = 0.05 * Math.sin(2 * Math.PI * 0.2 * t);
    // Beats every 0.8s (75 bpm)
    const phase = (t % 0.8);
    if (phase > 0.18 && phase < 0.24) {
      v += 1.2 * Math.exp(-Math.pow((phase - 0.21) / 0.02, 2));
    }
    samples.push(v);
  }

  const ecg = await postJson("http://127.0.0.1:8000/ai/v1/signal/ecg/analyze", {
    sampling_rate_hz: 500,
    lead_ii_samples: samples
  });
  console.log("5. ECG DSP & Rhythm Analysis:", ecg.status === 200 ? "PASS" : "FAIL");
  console.log(`   Calculated Heart Rate: ${ecg.data.heart_rate_bpm} bpm | SDNN: ${ecg.data.sdnn_ms} ms`);
  console.log(`   Rhythm Classification: ${ecg.data.predicted_rhythm} (Confidence: ${ecg.data.confidence_score})`);
}

verifyAll().catch(console.error);

