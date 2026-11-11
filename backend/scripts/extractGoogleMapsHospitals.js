const { chromium } = require('../../frontend/node_modules/playwright');
const fs = require('fs');
const path = require('path');

const OUTPUT_DIR = path.join(__dirname, '../../data/hospitals');
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

function parseCoordinatesFromUrl(url) {
  if (!url) return { lat: null, lng: null };
  const match = url.match(/!3d([-0-9.]+)!4d([-0-9.]+)/);
  if (match) {
    return {
      lat: parseFloat(match[1]),
      lng: parseFloat(match[2])
    };
  }
  const atMatch = url.match(/@([-0-9.]+),([-0-9.]+)/);
  if (atMatch) {
    return {
      lat: parseFloat(atMatch[1]),
      lng: parseFloat(atMatch[2])
    };
  }
  return { lat: null, lng: null };
}

function parsePlaceId(url) {
  if (!url) return null;
  const match = url.match(/(0x[0-9a-fA-F]+:0x[0-9a-fA-F]+)/);
  return match ? match[1] : null;
}

function determineArea(address, name) {
  const text = (address + ' ' + name).toLowerCase();
  if (text.includes('laxmipur') || text.includes('lakshmipur')) return 'Laxmipur';
  if (text.includes('kazihata')) return 'Kazihata';
  if (text.includes('boalia')) return 'Boalia';
  if (text.includes('rajpara')) return 'Rajpara';
  if (text.includes('motihar')) return 'Motihar';
  if (text.includes('kazla') || text.includes('ruet')) return 'Kazla';
  if (text.includes('station') || text.includes('railway') || text.includes('sirole')) return 'Station Road';
  if (text.includes('c&b') || text.includes('c & b')) return 'C&B More';
  if (text.includes('ghoshpara') || text.includes('ghosh para')) return 'Ghoshpara';
  if (text.includes('nawdapara') || text.includes('aerodrome')) return 'Nawdapara';
  if (text.includes('court') || text.includes('harian')) return 'Court Area';
  if (text.includes('greater road')) return 'Greater Road';
  if (text.includes('alupatti')) return 'Alupatti';
  if (text.includes('shaheb bazar') || text.includes('saheb bazar')) return 'Saheb Bazar';
  return 'Rajshahi City';
}

function isStrictHospital(name, category, address) {
  const full = (name + ' ' + category).toLowerCase();
  
  // Exclusions:
  // Exclude non-hospitals: pure diagnostic centers, pathology labs, pharmacies, optical shops
  if (full.includes('diagnostic') && !full.includes('hospital') && !full.includes('medical college')) return false;
  if (full.includes('pharmacy') || full.includes('pharma') || full.includes('drug') || full.includes('medicine shop')) return false;
  if (full.includes('pathology') || full.includes('scan') || full.includes('x-ray') || full.includes('ultrasound')) {
    if (!full.includes('hospital') && !full.includes('medical college')) return false;
  }
  if (full.includes('dental care') || full.includes('dental clinic') || full.includes('eye care center')) {
    if (!full.includes('hospital')) return false;
  }
  if (full.includes('engineering') || full.includes('surveying') || full.includes('fluid lab') || full.includes('laboratory')) {
    if (!full.includes('hospital')) return false;
  }
  if (full.includes('physiotherapy center') || full.includes('physiotherapy clinic')) {
    if (!full.includes('hospital')) return false;
  }
  if (full.includes('veterinary') || full.includes('animal')) return false;
  
  // Must indicate hospital or specialized medical center/inpatient hospital
  const isHospitalName = full.includes('hospital') ||
    full.includes('medical college') ||
    full.includes('হাসপাতাল') ||
    full.includes('general hospital') ||
    full.includes('shishu hospital') ||
    full.includes('eye hospital') ||
    full.includes('mission hospital') ||
    full.includes('maternity hospital') ||
    full.includes('specialized hospital');
    
  return isHospitalName;
}

async function scrapeHospitals() {
  console.log('🚀 Starting Playwright Google Maps Hospital Scraper...');
  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true
  });
  
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    locale: 'en-US'
  });
  
  const page = await context.newPage();
  
  const targetUrls = [
    'https://www.google.com/maps/search/hospital+in+rajshahi/@24.36368,88.5932338,13z?hl=en',
    'https://www.google.com/maps/search/Hospitals+in+Laxmipur+Rajshahi/@24.3725,88.5865,15z?hl=en'
  ];
  
  const rawListings = new Map();
  
  for (const url of targetUrls) {
    console.log(`Navigating to ${url}...`);
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 35000 });
      await page.waitForTimeout(4000);
      
      const feedSelector = 'div[role="feed"]';
      try {
        await page.waitForSelector(feedSelector, { timeout: 10000 });
      } catch (e) {
        console.log('Feed selector not immediately found, checking body...');
      }
      
      // Scroll the feed to load all items
      let previousCount = 0;
      let sameCountIterations = 0;
      
      for (let scrollStep = 0; scrollStep < 25; scrollStep++) {
        const items = await page.evaluate(() => {
          const feed = document.querySelector('div[role="feed"]') || document.body;
          const links = Array.from(feed.querySelectorAll('a[href*="/maps/place/"]'));
          return links.map(a => {
            const container = a.closest('div.Nv2PK') || a.parentElement;
            const fullText = container ? container.innerText : a.innerText;
            const href = a.href;
            const ariaLabel = a.getAttribute('aria-label') || '';
            return { href, fullText, ariaLabel };
          });
        });
        
        console.log(`Step ${scrollStep + 1}: Found ${items.length} items`);
        
        items.forEach(item => {
          if (item.href && !rawListings.has(item.href)) {
            rawListings.set(item.href, item);
          }
        });
        
        if (items.length === previousCount) {
          sameCountIterations++;
          if (sameCountIterations >= 3) {
            console.log('No new items found after 3 scrolls. Reached end of feed.');
            break;
          }
        } else {
          sameCountIterations = 0;
        }
        previousCount = items.length;
        
        await page.evaluate(() => {
          const feed = document.querySelector('div[role="feed"]');
          if (feed) {
            feed.scrollTop += 2500;
          } else {
            window.scrollBy(0, 2500);
          }
        });
        await page.waitForTimeout(1500);
      }
    } catch (err) {
      console.error(`Error scraping ${url}:`, err.message);
    }
  }
  
  await browser.close();
  console.log(`Total raw listings gathered: ${rawListings.size}`);
  
  // Parse and sanitize listings
  const parsedHospitals = [];
  const excludedItems = [];
  const seenPlaceIds = new Set();
  const seenNameCoords = new Set();
  
  for (const [href, item] of rawListings.entries()) {
    const lines = item.fullText.split('\n').map(l => l.trim()).filter(Boolean);
    const name = item.ariaLabel || lines[0] || 'Unknown Hospital';
    const coords = parseCoordinatesFromUrl(href);
    const placeId = parsePlaceId(href);
    
    // Extract rating, reviews, category, address, phone
    let rating = null;
    let reviewCount = 0;
    let category = 'Hospital';
    let address = 'Rajshahi';
    let phone = null;
    let openStatus = 'Open 24 hours';
    
    for (const line of lines) {
      // Rating match: e.g. "4.2", "4.8"
      const ratingMatch = line.match(/^([1-5]\.[0-9])\s*(?:\(([\d,]+)\))?/);
      if (ratingMatch && !rating) {
        rating = parseFloat(ratingMatch[1]);
        if (ratingMatch[2]) {
          reviewCount = parseInt(ratingMatch[2].replace(/,/g, ''), 10);
        }
      }
      
      // Category detection
      if (/hospital|clinic|medical center|health|specialist/i.test(line) && !line.includes('·') && line.length < 50) {
        category = line;
      }
      
      // Phone match
      const phoneMatch = line.match(/(?:\+?880|0)1[3-9]\d{8}/);
      if (phoneMatch && !phone) {
        phone = phoneMatch[0];
      }
      
      // Open status
      if (/open 24 hours|open now|closed/i.test(line)) {
        openStatus = line;
      }
      
      // Address cues
      if (line.includes('Rajshahi') || line.includes('Road') || line.includes('Laxmipur') || line.includes('Kazihata') || line.includes('Boalia')) {
        address = line;
      }
    }
    
    // Strict hospital check
    if (!isStrictHospital(name, category, address)) {
      excludedItems.push({ name, category, reason: 'Not a hospital (diagnostic center, pharmacy, or non-hospital clinic)' });
      continue;
    }
    
    // Must have coordinates
    if (!coords.lat || !coords.lng) {
      excludedItems.push({ name, category, reason: 'No physical GPS coordinates verifiable' });
      continue;
    }
    
    // Deduplication check
    const dedupKey = `${name.toLowerCase().replace(/[^a-z0-9]/g, '')}_${coords.lat.toFixed(4)}_${coords.lng.toFixed(4)}`;
    if (seenNameCoords.has(dedupKey) || (placeId && seenPlaceIds.has(placeId))) {
      excludedItems.push({ name, category, reason: 'Duplicate listing' });
      continue;
    }
    if (placeId) seenPlaceIds.add(placeId);
    seenNameCoords.add(dedupKey);
    
    const area = determineArea(address, name);
    
    parsedHospitals.push({
      name,
      category,
      address,
      area,
      latitude: coords.lat,
      longitude: coords.lng,
      google_place_id: placeId,
      google_maps_url: href,
      google_rating: rating,
      google_review_count: reviewCount,
      phone,
      open_status: openStatus
    });
  }
  
  console.log(`✅ Successfully filtered & verified: ${parsedHospitals.length} hospitals`);
  console.log(`⛔ Excluded listings: ${excludedItems.length}`);
  
  // Save files
  fs.writeFileSync(path.join(OUTPUT_DIR, 'raw_hospitals_extracted.json'), JSON.stringify(parsedHospitals, null, 2));
  fs.writeFileSync(path.join(OUTPUT_DIR, 'excluded_listings.json'), JSON.stringify(excludedItems, null, 2));
  
  console.log('Sample verified hospitals:');
  parsedHospitals.slice(0, 10).forEach(h => {
    console.log(`- ${h.name} (${h.area}) | ★ ${h.google_rating} (${h.google_review_count}) | Phone: ${h.phone || 'N/A'}`);
  });
}

scrapeHospitals().catch(err => {
  console.error('Fatal scrape error:', err);
  process.exit(1);
});

