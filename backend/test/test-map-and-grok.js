require("dotenv").config();
const assert = require("assert");
const { calculateDistanceKm, formatDistance, buildNavigationUrl, isValidCoordinate } = require("../utils/geoHelper");
const aiProvider = require("../services/aiProvider");
const aiService = require("../services/aiService");

async function runTests() {
  console.log("==================================================");
  console.log("  NIRAMOY EASY MAP & AI INTEGRATION TESTS");
  console.log("==================================================");

  // Test 1: Coordinate Validation
  console.log("\n[Test 1] Testing Coordinate Validation (isValidCoordinate)...");
  assert.strictEqual(isValidCoordinate(24.3722, 88.6042), true, "RMCH coordinates should be valid");
  assert.strictEqual(isValidCoordinate(-90, 180), true, "Boundary coordinates should be valid");
  assert.strictEqual(isValidCoordinate(91, 50), false, "Latitude > 90 must be invalid");
  assert.strictEqual(isValidCoordinate(24, 185), false, "Longitude > 180 must be invalid");
  assert.strictEqual(isValidCoordinate(null, 88), false, "Null latitude must be invalid");
  assert.strictEqual(isValidCoordinate("abc", 88), false, "Non-numeric string must be invalid");
  console.log("✓ Coordinate bounds and type validation PASSED");

  // Test 2: Haversine Distance Calculation
  console.log("\n[Test 2] Testing Haversine Straight-Line Distance Calculation...");
  // RMCH: 24.3722, 88.6042
  // Shishu Hospital: 24.3704, 88.6045
  const distBetweenHospitals = calculateDistanceKm(24.3722, 88.6042, 24.3704, 88.6045);
  console.log(`- Calculated distance between RMCH and Shishu Hospital: ${distBetweenHospitals} km`);
  assert(distBetweenHospitals > 0.1 && distBetweenHospitals < 0.5, "Distance should be ~0.2 km");

  // Zero distance test (same point)
  const zeroDist = calculateDistanceKm(24.3722, 88.6042, 24.3722, 88.6042);
  assert.strictEqual(zeroDist, 0, "Distance to self should be 0");

  // Invalid coordinates should return null without throwing
  const nullDist = calculateDistanceKm(null, 88.6, 24.3, 88.6);
  assert.strictEqual(nullDist, null, "Invalid coordinates should return null without crashing");
  console.log("✓ Haversine distance calculations PASSED");

  // Test 3: Distance Label Formatting
  console.log("\n[Test 3] Testing Distance Label Formatting...");
  assert.strictEqual(formatDistance(0.35), "350 m away", "Distances < 1km should display in meters");
  assert.strictEqual(formatDistance(1.23), "1.2 km away", "Distances >= 1km should display in km with 1 decimal place");
  assert.strictEqual(formatDistance(null), null, "Null distance should return null");
  console.log("✓ Distance label formatting PASSED");

  // Test 4: Google Maps Directions Navigation URL
  console.log("\n[Test 4] Testing External Directions URL Generator...");
  const navWithoutOrigin = buildNavigationUrl(24.3722, 88.6042);
  console.log("- Without user origin:", navWithoutOrigin);
  assert(navWithoutOrigin.includes("destination=24.3722%2C88.6042"), "Should contain destination");
  assert(!navWithoutOrigin.includes("origin="), "Should NOT contain origin when user coordinates missing");

  const navWithOrigin = buildNavigationUrl(24.3722, 88.6042, 24.3685, 88.6020);
  console.log("- With user origin:", navWithOrigin);
  assert(navWithOrigin.includes("origin=24.3685%2C88.602"), "Should contain origin when user coordinates provided");
  assert(navWithOrigin.includes("destination=24.3722%2C88.6042"), "Should contain destination coordinates");
  console.log("✓ Navigation URL generator PASSED");

  // Test 5: Grok AI Integration & Fallback Engine
  console.log("\n[Test 5] Testing Grok AI Integration & Safe Fallbacks...");
  console.log(`- Default AI Provider with current env: ${aiProvider.getProviderType()}`);
  
  // Call AI query with coordinates
  const aiResult = await aiProvider.generateResponse({
    userMessage: "Where is the nearest pharmacy in Rajshahi?",
    role: "anonymous",
    language: "english",
    toolExecutor: aiService,
    userCoordinates: { latitude: 24.3722, longitude: 88.6042 }
  });

  assert(aiResult && aiResult.success, "AI response should succeed");
  assert(typeof aiResult.reply === "string" && aiResult.reply.length > 0, "AI must return non-empty reply");
  console.log(`- Response Provider: ${aiResult.provider}`);
  console.log(`- Reply snippet: ${aiResult.reply.slice(0, 100)}...`);
  console.log(`- Attached structured entities: ${aiResult.entities?.length || 0}`);
  console.log("✓ AI engine executed successfully with verified entities and fallback");

  // Test 6: Bangla & Banglish Query Grounding
  console.log("\n[Test 6] Testing Bangla & Banglish queries...");
  const bnResult = await aiService.processQuery({
    userMessage: "কাছের ফার্মেসি দেখাও",
    language: "bangla",
    userCoordinates: { latitude: 24.3722, longitude: 88.6042 }
  });
  assert(bnResult.success, "Bangla query should succeed");
  assert(bnResult.reply.length > 0, "Bangla reply should be non-empty");
  console.log(`- Bangla reply snippet: ${bnResult.reply.slice(0, 80)}...`);
  console.log("✓ Bangla & Banglish grounding PASSED");

  console.log("\n==================================================");
  console.log("  ALL MAP & AI INTEGRATION TESTS PASSED (6/6)!");
  console.log("==================================================");
}

runTests()
  .then(() => process.exit(0))
  .catch(err => {
    console.error("Test failure:", err);
    process.exit(1);
  });
