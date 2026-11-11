const {chromium,expect}=require('@playwright/test');
const path=require('path');
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1440,height:1000}});
    await page.addInitScript(()=>localStorage.setItem('niramoy_language','en'));
    await page.goto('http://localhost:3000/medicines?source=arogga');
    await expect(page.locator('.p-product')).toHaveCount(24);
    await page.screenshot({path:path.resolve('../docs/medicine-catalog-desktop.png')});
    await page.goto('http://localhost:3000/medicines/12474?source=arogga');
    await expect(page.getByRole('heading',{name:'Napa 500',exact:true})).toBeVisible();
    await expect(page.locator('.medicine-summary')).toContainText('Paracetamol');
    await page.screenshot({path:path.resolve('../docs/medicine-details-desktop.png')});
    await page.screenshot({path:path.resolve('../docs/medicine-details-full.png'),fullPage:true});
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:path.resolve('../docs/medicine-details-mobile.png'),fullPage:true});
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('Detail overflows on mobile');
    await page.getByRole('link',{name:'Back to medicines'}).click();
    await expect(page.locator('.p-product')).toHaveCount(24);
    await page.screenshot({path:path.resolve('../docs/medicine-catalog-mobile.png')});
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('Catalog overflows on mobile');
    console.log('Desktop/mobile catalog and Napa detail layout verified; screenshots saved.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
