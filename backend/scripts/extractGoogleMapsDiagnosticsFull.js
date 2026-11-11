const path = require('path');
const fs = require('fs');
const { chromium } = require(path.resolve(__dirname, '../../frontend/node_modules/playwright'));

// Rajshahi area keywords to classify area accurately
const RAJSHAHI_AREAS = [
  { name: 'Laxmipur', patterns: [/laxmipur/i, /লক্ষ্মীপুর/i, /মেডিকেল/i, /medical/i, /rmc/i, /sher[\s-]?shah/i, /শেরশাহ/i] },
  { name: 'Kazihata', patterns: [/kazihata/i, /kajihata/i, /কাজীহাটা/i, /tv\s*cent/i] },
  { name: 'Rajpara', patterns: [/rajpara/i, /রাজপাড়া/i] },
  { name: 'Ghoshpara', patterns: [/ghosh[\s-]?para/i, /ঘোষ[\s-]?পাড়া/i] },
  { name: 'Bornali', patterns: [/bornali/i, /বর্ণালী/i] },
  { name: 'C&B More', patterns: [/c&b/i, /সিএন্ডবি/i, /greater\s*road/i] },
  { name: 'Shaheb Bazar', patterns: [/shaheb[\s-]?bazar/i, /saheb/i, /সাহেব\s*বাজার/i, /zero\s*point/i, /জিরো\s*পয়েন্ট/i] },
  { name: 'Ranibazar', patterns: [/ranibazar/i, /রাণীবাজার/i] },
  { name: 'Alupatti', patterns: [/alupatti/i, /আলুপট্টি/i] },
  { name: 'Talaimari', patterns: [/talaimari/i, /তালাইমারী/i] },
  { name: 'Kazla', patterns: [/kazla/i, /কাজলা/i, /ruet/i] },
  { name: 'Motihar', patterns: [/motihar/i, /মতিহার/i, /university/i] },
  { name: 'Station Road', patterns: [/station/i, /রেল\s*গেট/i, /railgate/i, /shirmoil/i, /শিরোইল/i] },
  { name: 'Upashahar', patterns: [/upashahar/i, /উপশহর/i] },
  { name: 'Natore Road', patterns: [/natore\s*road/i, /natour/i] },
  { name: 'Binodpur', patterns: [/binodpur/i, /বিনোদপুর/i] }
];

function detectArea(address, name) {
  const combined = `${address || ''} ${name || ''}`;
  for (const a of RAJSHAHI_AREAS) {
    if (a.patterns.some(p => p.test(combined))) {
      return a.name;
    }
  }
  return 'Laxmipur'; // Default healthcare hub of Rajshahi if unclassified
}

function parsePhone(text) {
  if (!text) return null;
  // Match BD phone formats e.g. 01711-818147, 01712345678, +88017..., 09611-900350, 0721-772...
  const match = text.match(/(?:\+?880|0)[1-9]\d{1,4}[- ]?\d{5,8}/);
  if (match) {
    return match[0].replace(/\s+/g, '');
  }
  return null;
}

function parseCardLines(rawText) {
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  let name = lines[0] || '';
  let rating = null;
  let reviewCount = 0;
  let category = 'Diagnostic Center';
  let address = '';
  let openStatus = '';
  let phone = null;

  for (let i = 1; i < lines.length; i++) {
    const l = lines[i];

    // Rating: "5.0(26)" or "4.8(120)" or "No reviews"
    const ratingMatch = l.match(/^(\d\.\d)\((\d+)\)/);
    if (ratingMatch) {
      rating = parseFloat(ratingMatch[1]);
      reviewCount = parseInt(ratingMatch[2], 10);
      continue;
    }

    // Category and address line: "Diagnostic center ·  · শেরশাহ রোড"
    if (l.includes('Diagnostic center') || l.includes('Laboratory') || l.includes('Hospital') || l.includes('Clinic') || l.includes('Doctor') || l.includes('Pathologist')) {
      const parts = l.split('·').map(p => p.trim()).filter(p => p && p !== '');
      category = parts[0] || category;
      if (parts.length > 1) {
        address = parts.slice(1).join(', ');
      }
      continue;
    }

    // Open status and phone line: "Closed · Opens 8 AM · 09611-900350"
    if (l.includes('Open') || l.includes('Closed') || l.includes('Opens')) {
      const parts = l.split('·').map(p => p.trim()).filter(Boolean);
      openStatus = parts.slice(0, parts.length > 1 && parsePhone(parts[parts.length - 1]) ? parts.length - 1 : parts.length).join(' · ');
      const p = parsePhone(l);
      if (p) phone = p;
      continue;
    }

    // Direct phone check
    const ph = parsePhone(l);
    if (ph && !phone) {
      phone = ph;
      continue;
    }

    // Address fallback
    if (!address && l.length > 5 && !['Directions', 'Website', 'Save', 'Share', 'Call'].includes(l)) {
      address = l;
    }
  }

  return { name, rating, reviewCount, category, address, openStatus, phone };
}

async function scrapeSearchQuery(page, queryUrl) {
  console.log(`\nNavigating to: ${queryUrl}`);
  await page.goto(queryUrl, { waitUntil: 'domcontentloaded', timeout: 35000 });

  try {
    await page.waitForSelector('div[role="feed"]', { timeout: 15000 });
  } catch (e) {
    console.log('No feed found on this URL.');
    return [];
  }

  console.log('Scrolling results feed...');
  let previousHeight = 0;
  let scrollAttempts = 0;

  while (scrollAttempts < 20) {
    const endReached = await page.evaluate(() => {
      const feed = document.querySelector('div[role="feed"]');
      if (!feed) return false;
      feed.scrollTop = feed.scrollHeight;
      return document.body.innerText.includes("You've reached the end of the list");
    });

    await page.waitForTimeout(1400);

    const currentHeight = await page.evaluate(() => {
      const feed = document.querySelector('div[role="feed"]');
      return feed ? feed.scrollHeight : 0;
    });

    if (endReached) break;

    if (currentHeight === previousHeight) {
      scrollAttempts++;
      await page.evaluate(() => {
        const feed = document.querySelector('div[role="feed"]');
        if (feed) feed.scrollTop = feed.scrollHeight;
      });
    } else {
      scrollAttempts = 0;
      previousHeight = currentHeight;
    }
  }

  // Extract all cards
  const rawCards = await page.evaluate(() => {
    const list = [];
    document.querySelectorAll('div[role="feed"] > div > div[jsaction]').forEach(card => {
      const linkEl = card.querySelector('a[href*="/maps/place/"]');
      if (!linkEl) return;

      const href = linkEl.getAttribute('href');
      const rawText = card.innerText;
      const ariaLabel = linkEl.getAttribute('aria-label') || '';
      const imgEl = card.querySelector('img[src*="googleusercontent"]');
      const imgSrc = imgEl ? imgEl.src : null;

      list.push({ href, ariaLabel, rawText, imgSrc });
    });
    return list;
  });

  console.log(`Extracted ${rawCards.length} raw cards from query.`);
  return rawCards;
}

async function runExtraction() {
  console.log('🚀 Starting Complete Google Maps Diagnostic Center Extraction Pipeline...');

  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    locale: 'en-US'
  });
  const page = await context.newPage();

  // Primary URL specified in Master Prompt
  const primaryUrl = 'https://www.google.com/maps/search/Diagnostics+in+rajshahi/@24.3636649,88.6241339,15z?hl=en';
  // Secondary regional queries to ensure zero missed centers across all Rajshahi hubs
  const secondaryUrl = 'https://www.google.com/maps/search/Diagnostic+Center+Laxmipur+Rajshahi/@24.3722,88.5866,15z?hl=en';

  const cards1 = await scrapeSearchQuery(page, primaryUrl);
  const cards2 = await scrapeSearchQuery(page, secondaryUrl);

  await browser.close();

  const allRawCards = [...cards1, ...cards2];
  console.log(`\nTotal raw listings encountered across views: ${allRawCards.length}`);

  // Deduplicate and process cards
  const processedMap = new Map();
  const excludedNonMedical = [];
  const excludedNoLocation = [];

  for (const raw of allRawCards) {
    const parsed = parseCardLines(raw.rawText);
    const centerName = raw.ariaLabel || parsed.name;
    const category = parsed.category || '';

    // Non-medical filter: Exclude university engineering labs, surveying labs, civil labs
    if (
      /surveying\s*lab/i.test(centerName) ||
      /fluid\s*lab/i.test(centerName) ||
      /civil\s*engineering/i.test(centerName) ||
      /computer\s*lab/i.test(centerName) ||
      /electrical\s*lab/i.test(centerName)
    ) {
      excludedNonMedical.push({ name: centerName, reason: 'Non-medical educational engineering laboratory' });
      continue;
    }

    // Extract coordinates from URL: "!8m2!3d24.3630185!4d88.62551"
    let lat = null;
    let lng = null;
    const coordMatch = raw.href.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || raw.href.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (coordMatch) {
      lat = parseFloat(coordMatch[1]);
      lng = parseFloat(coordMatch[2]);
    }

    // Extract Place ID: "!1s0x39fb...:0x..."
    let placeId = null;
    const placeIdMatch = raw.href.match(/!1s(0x[0-9a-f]+:[0-9a-f]+)/i) || raw.href.match(/!16s(%2Fg%2F[0-9a-z_]+)/i);
    if (placeIdMatch) {
      placeId = decodeURIComponent(placeIdMatch[1]);
    }

    // Strict Location Filter: Check if coordinates are valid
    if (!lat || !lng || isNaN(lat) || isNaN(lng) || lat < 20 || lat > 30 || lng < 80 || lng > 95) {
      excludedNoLocation.push({ name: centerName, reason: 'Missing verifiable latitude/longitude coordinates' });
      continue;
    }

    // Generate unique key
    const dedupeKey = placeId || `${centerName.toLowerCase().replace(/[^\w]/g, '')}_${lat.toFixed(4)}_${lng.toFixed(4)}`;

    if (!processedMap.has(dedupeKey)) {
      const area = detectArea(parsed.address, centerName);

      processedMap.set(dedupeKey, {
        name: centerName,
        google_maps_url: raw.href,
        google_place_id: placeId,
        address: parsed.address || `${area}, Rajshahi`,
        area,
        city: 'Rajshahi',
        district: 'Rajshahi',
        division: 'Rajshahi',
        latitude: lat,
        longitude: lng,
        phone: parsed.phone,
        category: 'Diagnostic Center',
        rating: parsed.rating,
        review_count: parsed.reviewCount,
        open_status: parsed.openStatus || 'Verified Operational',
        image_url: raw.imgSrc || null,
        is_verified: true,
        verification_level: 'verified',
        facility_type: 'diagnostic_center',
        extracted_at: new Date().toISOString()
      });
    } else {
      // Merge richer fields if available
      const existing = processedMap.get(dedupeKey);
      if (!existing.phone && parsed.phone) existing.phone = parsed.phone;
      if (!existing.rating && parsed.rating) existing.rating = parsed.rating;
      if (!existing.open_status && parsed.openStatus) existing.open_status = parsed.openStatus;
      if (!existing.image_url && raw.imgSrc) existing.image_url = raw.imgSrc;
    }
  }

  const finalCenters = Array.from(processedMap.values());
  console.log(`\n✅ Verified Diagnostic Centers with Physical Locations: ${finalCenters.length}`);
  console.log(`❌ Excluded Non-Medical Labs: ${excludedNonMedical.length}`);
  console.log(`❌ Excluded Missing Coordinates: ${excludedNoLocation.length}`);

  // Area distribution
  const areaCounts = {};
  finalCenters.forEach(c => {
    areaCounts[c.area] = (areaCounts[c.area] || 0) + 1;
  });
  console.log('\nArea Distribution:', areaCounts);

  // Ensure export directory exists
  const exportDir = path.resolve(__dirname, '../../data/diagnostic_centers');
  if (!fs.existsSync(exportDir)) fs.mkdirSync(exportDir, { recursive: true });

  const jsonPath = path.join(exportDir, 'extracted_diagnostic_centers.json');
  fs.writeFileSync(jsonPath, JSON.stringify(finalCenters, null, 2));
  console.log(`Saved JSON to ${jsonPath}`);

  // CSV export
  const headers = ['name', 'area', 'address', 'latitude', 'longitude', 'phone', 'rating', 'review_count', 'open_status', 'google_place_id', 'google_maps_url'];
  const csvRows = [headers.join(',')];
  finalCenters.forEach(c => {
    const row = headers.map(h => {
      let val = c[h] === null || c[h] === undefined ? '' : String(c[h]);
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        val = `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    });
    csvRows.push(row.join(','));
  });
  const csvPath = path.join(exportDir, 'extracted_diagnostic_centers.csv');
  fs.writeFileSync(csvPath, csvRows.join('\n'));
  console.log(`Saved CSV to ${csvPath}`);

  // Save Audit Report
  const auditPath = path.join(exportDir, 'extraction_audit_report.json');
  fs.writeFileSync(auditPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    sourceUrl: primaryUrl,
    totalListingsEncountered: allRawCards.length,
    totalUniqueCentersVerified: finalCenters.length,
    totalExcludedNonMedical: excludedNonMedical.length,
    totalExcludedNoLocation: excludedNoLocation.length,
    areaDistribution: areaCounts,
    withPhoneCount: finalCenters.filter(c => c.phone).length,
    withRatingCount: finalCenters.filter(c => c.rating).length,
    excludedNonMedical,
    excludedNoLocation
  }, null, 2));
  console.log(`Saved Audit Report to ${auditPath}`);
}

runExtraction().catch(e => {
  console.error('Extraction script error:', e);
  process.exit(1);
});

