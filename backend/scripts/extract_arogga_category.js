const { chromium } = require('d:/Medi/frontend/node_modules/@playwright/test');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    headless: true
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

  console.log('Opening category page: https://www.arogga.com/category/medicine/6574/non-opioid-analgesics');
  await page.goto('https://www.arogga.com/category/medicine/6574/non-opioid-analgesics', {
    waitUntil: 'networkidle',
    timeout: 45000
  });

  // Scroll to load all cards
  let previousHeight = 0;
  for (let i = 0; i < 8; i++) {
    const h = await page.evaluate('document.body.scrollHeight');
    if (h === previousHeight && i > 3) break;
    previousHeight = h;
    await page.evaluate('window.scrollTo(0, document.body.scrollHeight)');
    await page.waitForTimeout(2000);
  }

  // Extract all cards
  const products = await page.evaluate(() => {
    const cardLinks = Array.from(document.querySelectorAll('a[href*="/product/"]'));
    const map = new Map();

    for (const a of cardLinks) {
      const url = a.href;
      if (!map.has(url)) {
        // Look inside the card
        const text = a.innerText || '';
        const lines = text.split('\n').map(s => s.trim()).filter(Boolean);
        
        // Image url
        const img = a.querySelector('img')?.src || '';

        map.set(url, {
          url,
          rawLines: lines,
          img
        });
      }
    }

    return Array.from(map.values());
  });

  console.log(`Discovered ${products.length} unique products on category page.`);

  // Parse fields
  const parsed = products.map((p, idx) => {
    // URL slug usually has name-dosage-strength, e.g. /product/12474/napa-500-tablet-500mg
    const urlMatch = p.url.match(/\/product\/(\d+)\/(.*)/);
    const id = urlMatch ? urlMatch[1] : String(idx + 1);
    const slug = urlMatch ? urlMatch[2] : '';

    // Find name and price from rawLines
    // Napa 500 500mg
    // or from slug
    return {
      id,
      slug,
      url: p.url,
      rawLines: p.rawLines,
      img: p.img
    };
  });

  fs.writeFileSync('d:/Medi/backend/scripts/arogga_catalog_extracted.json', JSON.stringify(parsed, null, 2));
  console.log('Saved catalog list to d:/Medi/backend/scripts/arogga_catalog_extracted.json');

  await browser.close();
})();
