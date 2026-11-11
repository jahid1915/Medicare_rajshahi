const connectDB = require('../config/db');
const Hospital = require('../models/Hospital');
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

(async () => {
  try {
    await connectDB();
    const total = await Hospital.countDocuments({ facility_type: 'diagnostic_center', is_active: true });
    const verified = await Hospital.countDocuments({ facility_type: 'diagnostic_center', is_active: true, is_verified: true });
    const withTests = await Hospital.countDocuments({ facility_type: 'diagnostic_center', is_active: true, 'diagnostic_tests.0': { $exists: true } });
    
    // Areas
    const areas = await Hospital.distinct('area', { facility_type: 'diagnostic_center', is_active: true });
    
    // Total diagnostic tests across all centers
    const centers = await Hospital.find({ facility_type: 'diagnostic_center', is_active: true }).lean();
    let totalTests = 0;
    const testNames = new Set();
    const categoriesFound = new Set();

    centers.forEach(c => {
      (c.diagnostic_tests || []).forEach(t => {
        totalTests++;
        testNames.add(t.name);
      });
      (c.imaging_diagnostic_services || []).forEach(s => categoriesFound.add(s));
      (c.services || []).forEach(s => categoriesFound.add(s));
    });

    console.log(JSON.stringify({
      totalDiagnosticCenters: total,
      verified,
      withTests,
      totalTestsCount: totalTests,
      distinctTestNamesCount: testNames.size,
      areas: areas.filter(Boolean),
      sampleTests: Array.from(testNames).slice(0, 20),
      services: Array.from(categoriesFound).slice(0, 20),
      sampleCenters: centers.slice(0, 3).map(s => ({
        id: s._id,
        name: s.name,
        area: s.area,
        phone: s.phone,
        google_rating: s.google_rating,
        google_review_count: s.google_review_count,
        testsCount: s.diagnostic_tests?.length || 0,
        sampleTestFees: (s.diagnostic_tests || []).slice(0, 3)
      }))
    }, null, 2));

    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();

