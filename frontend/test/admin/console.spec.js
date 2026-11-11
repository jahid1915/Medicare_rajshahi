import { test, expect } from '@playwright/test';
// Explicit UI-only API fixtures; backend behavior is covered by the replica-set suite.
const user = { _id:'test-admin', name:'Test Administrator', role:'super_admin',must_change_password:false };
async function fixtures(page, { signedIn = true, failedList = false } = {}) {
  if (signedIn) await page.addInitScript(user => { localStorage.setItem('niramoy_admin_token','test-token');localStorage.setItem('niramoy_admin_user',JSON.stringify(user)); },user);
  await page.route('**/api/**', async route => {
    const url=new URL(route.request().url());
    let data={};
    if(url.pathname.endsWith('/auth/me'))data=user;
    else if(url.pathname.endsWith('/auth/login')) {
      if(route.request().postDataJSON().password==='wrong')return route.fulfill({status:401,json:{success:false,message:'Invalid credentials'}});
      data={user,token:'test-token'};
    }
    else if(url.pathname.endsWith('/overview'))data={counts:{users:0,doctors:0,appointments:0},charts:{registrations:[],appointments:[],payments:[],orders:[]},database:'connected',generatedAt:new Date().toISOString()};
    else if(url.pathname.endsWith('/platform-account'))data={totals:{grossMinor:0,feeMinor:0,providerMinor:0},daily:[],categories:[],rows:[],total:0,page:1,limit:20,pendingFeeMinor:0,unclassifiedPayments:0,completedRefundsNeedingReconciliation:0,netRevenueMinor:0,basis:'Verified gateway receipts; settlement unavailable.'};
    else if(url.pathname.includes('/records/')) {
      if(failedList)return route.fulfill({status:503,json:{success:false,message:'Database temporarily unavailable'}});
      data={rows:[],total:0,page:1,limit:20};
    } else if(url.pathname.endsWith('/fee-policies'))data=[];
    return route.fulfill({json:{success:true,data}});
  });
}
test('unauthenticated admin redirects to dedicated login and rejects invalid credentials',async({page})=>{
  await fixtures(page,{signedIn:false});await page.goto('/admin');await expect(page).toHaveURL(/admin\/login/);
  await page.getByLabel('Username or email').fill('TESTOWNER');await page.getByLabel('Password',{exact:true}).fill('wrong');await page.getByRole('button',{name:'Sign In to Admin Panel'}).click();await expect(page.getByText('Invalid credentials')).toBeVisible();
});
test('successful login opens overview and empty real-data views',async({page})=>{
  await fixtures(page,{signedIn:false});await page.goto('/admin/login');await page.getByLabel('Username or email').fill('TESTOWNER');await page.getByLabel('Password',{exact:true}).fill('test-password');await page.getByRole('button',{name:'Sign In to Admin Panel'}).click();await expect(page.getByRole('heading',{name:'Your platform, at a glance'})).toBeVisible();
  await page.getByRole('link',{name:'Users',exact:true}).click();await expect(page.getByText('No records for these filters.')).toBeVisible();
});
test('database error has retry and no fabricated records',async({page})=>{
  await fixtures(page,{failedList:true});await page.goto('/admin/users');await expect(page.getByRole('alert')).toContainText('Database temporarily unavailable');await expect(page.getByRole('button',{name:'Retry'})).toBeVisible();
});
test('mobile sidebar navigates to account with unavailable settlement labels',async({page})=>{
  await page.setViewportSize({width:390,height:844});await fixtures(page);await page.goto('/admin');await page.getByRole('button',{name:'Open menu'}).click();await page.getByRole('link',{name:'Platform Account',exact:true}).click();await expect(page.getByRole('heading',{name:'Platform Account',level:1,exact:true})).toBeVisible();await expect(page.getByText('Fees settled to bank')).toBeVisible();await expect(page.getByText('Unavailable',{exact:true}).first()).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
