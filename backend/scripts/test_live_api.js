async function testEndpoints() {
  const metaRes = await fetch('http://localhost:5000/api/doctors/meta');
  const meta = await metaRes.json();
  console.log('✅ /api/doctors/meta stats:', meta.data.stats);
  console.log('✅ /api/doctors/meta specialties count:', meta.data.specialties.length);
  console.log('   Top 10 specialties:');
  meta.data.specialties.slice(0, 10).forEach(s => console.log(`     - ${s.specialty}: ${s.count}`));

  const docsRes = await fetch('http://localhost:5000/api/doctors?limit=5');
  const docs = await docsRes.json();
  console.log('\n✅ /api/doctors total count:', docs.pagination.total);
  console.log('   First 5 doctors:');
  docs.data.forEach(d => console.log(`     - ${d.name} | ${d.specialty} | Chambers: ${d.chambers?.length}`));

  const lovelyRes = await fetch('http://localhost:5000/api/doctors?q=Lovely');
  const lovely = await lovelyRes.json();
  console.log('\n✅ Query "Lovely":', lovely.data.length, 'records found (Expect exactly 1):');
  lovely.data.forEach(d => console.log(`     - ${d.name} | ${d.specialty} | Chambers: ${d.chambers?.length}`));

  const mamunRes = await fetch('http://localhost:5000/api/doctors?q=Abdullah+Al+Mamun');
  const mamun = await mamunRes.json();
  console.log('\n✅ Query "Abdullah Al Mamun":', mamun.data.length, 'distinct doctors found:');
  mamun.data.forEach(d => console.log(`     - ${d.name} | ${d.specialty} | Chambers: ${d.chambers?.length}`));

  const iqbalRes = await fetch('http://localhost:5000/api/doctors?q=Ashik+Iqbal');
  const iqbal = await iqbalRes.json();
  console.log('\n✅ Query "Ashik Iqbal":', iqbal.data.length, 'records found (Expect exactly 1):');
  iqbal.data.forEach(d => console.log(`     - ${d.name} | ${d.specialty} | Chambers: ${d.chambers?.length}`));

  process.exit(0);
}

testEndpoints().catch(err => {
  console.error(err);
  process.exit(1);
});

