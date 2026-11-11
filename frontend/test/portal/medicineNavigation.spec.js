import { test, expect } from '@playwright/test';

test('catalog state survives details, back, refresh; correct images and broken-image fallback', async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('niramoy_language','en'));
  const rows=Array.from({length:49},(_,i)=>({ _id:String(i+1).padStart(24,'0'),brand_name:`Medicine ${String(i+1).padStart(2,'0')}`,generic_name:'Ingredient',requires_prescription:null,product_info:{id:String(i+1),name:`Medicine ${String(i+1).padStart(2,'0')}`,category:[],form:'Tablet',image:i===24?'/test-broken.png':i===25?'/test-good.svg':null},pricing:{},overview:{},medical_description:{},safety_advices:{},alternative_brands:[] }));
  await page.route('**/test-broken.png',r=>r.fulfill({status:404,body:''}));
  await page.route('**/test-good.svg',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80" fill="teal"/></svg>'}));
  await page.route('**/api/**',r=>{
    const u=new URL(r.request().url());
    let data={};
    if(u.pathname.endsWith('/meta/categories'))data={categories:['Other'],sources:['arogga']};
    else if(u.pathname==='/api/medicines') {
      const p=Number(u.searchParams.get('page')||1);
      return r.fulfill({json:{success:true,data:rows.slice((p-1)*24,p*24),pagination:{total:49,catalogTotal:49,page:p,limit:24,totalPages:3}}});
    } else if(u.pathname.startsWith('/api/medicines/'))data={medicine:rows.find(m=>u.pathname.endsWith(m._id)),availablePharmacies:[]};
    return r.fulfill({json:{success:true,data}});
  });
  await page.goto('/medicines?q=Medicine&page=2&source=arogga&sort=name_desc');
  await expect(page.locator('.p-product')).toHaveCount(24);
  await expect(page.getByRole('img',{name:'Product photo unavailable: Medicine 25'})).toBeVisible();
  await expect(page.getByRole('img',{name:'Medicine 26',exact:true})).toBeVisible();
  await expect.poll(()=>page.getByRole('img',{name:'Medicine 26',exact:true}).evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('link',{name:'View Medicine 25',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Medicine 25',exact:true})).toBeVisible();
  await expect(page.locator('.p-product')).toHaveCount(0);
  await page.getByRole('link',{name:'Back to medicines'}).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole('combobox',{name:'Sort medicines'})).toHaveValue('name_desc');
  await expect(page.getByPlaceholder('Search name, generic, manufacturer or category…')).toHaveValue('Medicine');
  await page.reload(); await expect(page.locator('.p-product').first()).toHaveAttribute('data-medicine-id',rows[24]._id);
  await page.getByRole('button',{name:'Next page',exact:true}).click();
  await expect(page.locator('.p-product')).toHaveCount(1);
  await expect(page.getByRole('button',{name:'Next page',exact:true})).toBeDisabled();
});
