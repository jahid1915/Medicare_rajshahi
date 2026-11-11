const { chromium } = require('../../frontend/node_modules/playwright');

(async () => {
  console.log('Resolving short link: https://maps.app.goo.gl/nLTTdMX7am98h6k3A');
  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true
  });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    locale: 'en-US'
  });
  const page = await context.newPage();
  
  try {
    await page.goto('https://maps.app.goo.gl/nLTTdMX7am98h6k3A', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(3000);
    const resolvedUrl = page.url();
    const title = await page.title();
    console.log('Resolved URL:', resolvedUrl);
    console.log('Page Title:', title);
  } catch (err) {
    console.error('Error resolving URL:', err.message);
  } finally {
    await browser.close();
  }
})();
