import { test, expect } from '@playwright/test';

for (const lang of ['en','bn']) test(`medicine detail and inventory-only cart (${lang})`, async ({ page }) => {
  await page.addInitScript(lang => localStorage.setItem('niramoy_language',lang),lang);
  const medicine = { _id:'507f1f77bcf86cd799439011',brand_name:'Synthetic medicine',generic_name:'Synthetic ingredient',strength:'10mg',manufacturer:'Test maker',requires_prescription:null, source_key:'arogga',
    product_info:{ id:'123',name:'Synthetic medicine',full_name:null,generic_name:'Synthetic ingredient',form:'Tablet',strength:'10mg',brand:'Test maker',category:[],url:null,image:null,prescription_required:null,stock_status:'Available' },
    pricing:{ unit:null,base_unit:null,sales_unit:null,mrp:100,selling_price:90,discount:null,currency:'BDT' },overview:{about:null,uses:[],quick_tips:[]},medical_description:{},safety_advices:{pregnancy:{status:null,advice:null}},alternative_brands:[] };
  let stock=false;
  await page.route('**/api/**', async route => {
    const path=new URL(route.request().url()).pathname;
    let data={};
    if(path==='/api/medicines/meta/categories') data={categories:[],manufacturers:[]};
    else if(path==='/api/medicines') return route.fulfill({json:{success:true,data:[medicine],pagination:{total:1,page:1,limit:24,totalPages:1}}});
    else if(path===`/api/medicines/${medicine._id}`) data={medicine,availablePharmacies:stock ? [{_id:'inventory',pharmacy_id:{_id:'pharmacy',name:'Real inventory fixture',address:'Test address'},unit_price:42,stock_quantity:5,reserved_quantity:1,expiry_date:null}] : []};
    return route.fulfill({json:{success:true,data}});
  });
  await page.goto(`/medicines/${medicine._id}`);
  await expect(page.getByRole('heading',{name:lang==='en'?'Reviewed medical information':'পর্যালোচিত চিকিৎসা তথ্য'})).toBeVisible();
  await expect(page.getByRole('button',{name:lang==='en'?'Add to cart':'কার্টে যোগ করুন',exact:true})).toHaveCount(0);
  stock=true; await page.reload();
  await expect(page.getByText('Real inventory fixture')).toBeVisible();
  await page.getByRole('button',{name:lang==='en'?'Add to cart':'কার্টে যোগ করুন',exact:true}).click();
  await expect(page.getByText(lang==='en'?'Added to your cart':'কার্টে যোগ হয়েছে',{exact:true})).toBeVisible();
});
