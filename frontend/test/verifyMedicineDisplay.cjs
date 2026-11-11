// Read-only verification against the user's running app. No catalog or inventory writes.
const {chromium,expect}=require('@playwright/test');
const fs=require('fs'),path=require('path');
async function main(){
  const browser=await chromium.launch({channel:'msedge',headless:true});
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  await context.addInitScript(()=>localStorage.setItem('niramoy_language','en'));
  const page=await context.newPage(), seen=new Map(), report={pages:0,card_links_checked:0,detail_clicks:0,errors:[]};
  page.on('pageerror',e=>report.errors.push(e.message));
  try{
    await page.goto('http://localhost:3000/medicines?source=arogga');
    await expect(page.locator('.p-product')).toHaveCount(24);
    await expect(page.locator('.medicine-results')).toContainText('325 matching results');
    await page.screenshot({path:path.resolve('../docs/medicine-catalog-desktop.png'),fullPage:false});
    for(let p=1;p<=14;p++){
      await expect(page.locator('.medicine-results')).toContainText(`Showing ${(p-1)*24+1}–`);
      const cards=page.locator('.p-product');
      await expect(cards).toHaveCount(p===14?13:24);
      const items=await cards.evaluateAll(nodes=>nodes.map(n=>({id:n.dataset.medicineId,name:n.querySelector('h2').textContent,href:n.querySelector('a').getAttribute('href'),placeholder:!!n.querySelector('[role="img"]')})));
      for(const item of items){if(seen.has(item.id))throw Error('Duplicate paginated record');if(!item.href.startsWith(`/medicines/${item.id}?`))throw Error('Incorrect card identity');if(!item.placeholder)throw Error('Missing product visual');seen.set(item.id,item);}
      await cards.first().locator('a').click();
      await expect(page.getByRole('heading',{name:items[0].name,exact:true})).toBeVisible();
      await expect(page.locator('.p-product')).toHaveCount(0);
      report.detail_clicks++;
      if(p===1)await page.screenshot({path:path.resolve('../docs/medicine-details-desktop.png'),fullPage:false});
      await page.getByRole('link',{name:'Back to medicines'}).click();
      await expect(page.locator('.p-product').first()).toHaveAttribute('data-medicine-id',items[0].id);
      report.pages++;
      console.log(`Verified catalog page ${p}/14 and its detail navigation`);
      if(p<14)await page.getByRole('button',{name:'Next page',exact:true}).click();
    }
    await expect(page.getByRole('button',{name:'Next page',exact:true})).toBeDisabled();
    report.card_links_checked=seen.size;
    if(seen.size!==325)throw Error(`Expected 325 unique cards, got ${seen.size}`);
    await page.reload(); await expect(page.locator('.p-product')).toHaveCount(13);
    await page.getByPlaceholder('Search name, generic, manufacturer or category…').fill('Napa');
    await expect(page).toHaveURL(/q=Napa/);
    await expect(page.locator('.p-product').first()).toBeVisible();
    await page.getByRole('combobox',{name:'Sort medicines'}).selectOption('name_desc');
    await expect(page).toHaveURL(/sort=name_desc/);
    const first=page.locator('.p-product').first(), id=await first.getAttribute('data-medicine-id');
    await first.locator('a').click();await expect(page.locator('.medicine-detail-layout h1')).toBeVisible();
    await page.reload();await expect(page.locator('.medicine-detail-layout h1')).toBeVisible();
    await page.getByRole('link',{name:'Back to medicines'}).click();
    await expect(page.getByPlaceholder('Search name, generic, manufacturer or category…')).toHaveValue('Napa');
    await expect(page.getByRole('combobox',{name:'Sort medicines'})).toHaveValue('name_desc');
    await page.setViewportSize({width:390,height:844});
    await expect(page.locator('.p-product').first()).toBeVisible();
    await page.screenshot({path:path.resolve('../docs/medicine-catalog-mobile.png'),fullPage:false});
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('Mobile horizontal overflow');
    report.search_sort_refresh_back_mobile='passed';report.status='passed';
  }catch(e){report.status='failed';report.errors.push(e.message);throw e;}
  finally{fs.writeFileSync(path.resolve('../docs/medicine-live-browser-report.json'),JSON.stringify(report,null,2));await browser.close();console.log(JSON.stringify(report));}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
