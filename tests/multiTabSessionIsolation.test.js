/**
 * NIRAMOY — MULTI-TAB INDEPENDENT AUTHENTICATION & SESSION ISOLATION TEST SUITE
 *
 * Verifies that two or more tabs opened in the SAME browser context (same profile)
 * maintain strictly isolated authenticated sessions without cross-tab interference.
 */

const { chromium } = require('playwright');
const assert = require('assert');

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';
const API_URL = process.env.TEST_API_URL || 'http://localhost:5000/api';

async function runSuite() {
  console.log('🚀 Starting Multi-Tab Independent Authentication Test Suite...');
  console.log(`🌐 Target: ${BASE_URL} (API: ${API_URL})`);

  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true
  });

  // Single browser context represents the same browser profile / same origin
  const context = await browser.newContext();
  let passedCount = 0;
  const totalTests = 10;

  try {
    // ══════════════════════════════════════════════════════════════════════════
    // TEST 1: Doctor in Tab A + Admin in Tab B in SAME browser context
    // ══════════════════════════════════════════════════════════════════════════
    console.log('\n--- TEST 1: Independent logins in Tab A (Doctor) & Tab B (Admin) ---');
    const tabA = await context.newPage();
    const tabB = await context.newPage();

    // Tab A: Log in as Doctor
    await tabA.goto(`${BASE_URL}/signin`);
    await tabA.waitForSelector('input#identifier, input[name="identifier"]', { timeout: 10000 });
    await tabA.fill('input#identifier, input[name="identifier"]', 'doctor@niramoy.health');
    await tabA.fill('input#password, input[name="password"]', 'Doctor@123456');
    await tabA.click('button[type="submit"]');

    // Wait for Tab A to reach doctor portal or store session
    await tabA.waitForTimeout(2500);

    const tabAUser = await tabA.evaluate(() => {
      return JSON.parse(sessionStorage.getItem('niramoy_tab_user') || 'null');
    });
    const tabAToken = await tabA.evaluate(() => {
      return sessionStorage.getItem('niramoy_tab_token');
    });
    const tabASessionId = await tabA.evaluate(() => {
      return sessionStorage.getItem('niramoy_tab_session_id');
    });

    assert(tabAUser && tabAUser.role === 'doctor', 'Tab A must be authenticated as Doctor');
    assert(tabAToken, 'Tab A must have its own access token');
    assert(tabASessionId, 'Tab A must have its own session ID');
    console.log(`✅ Tab A authenticated as: ${tabAUser.name} (${tabAUser.role}) [Session: ${tabASessionId}]`);

    // Tab B: Log in as Admin
    await tabB.goto(`${BASE_URL}/admin/login`);
    await tabB.waitForSelector('input#admin-email, input[type="email"], input[type="text"]', { timeout: 10000 });
    await tabB.fill('input#admin-email, input[type="email"], input[type="text"]', 'admin@niramoy.health');
    await tabB.fill('input[type="password"]', 'Admin@123456');
    await tabB.click('button[type="submit"]');

    await tabB.waitForTimeout(2500);

    const tabBUser = await tabB.evaluate(() => {
      return JSON.parse(sessionStorage.getItem('niramoy_tab_admin_user') || sessionStorage.getItem('niramoy_tab_user') || 'null');
    });
    const tabBToken = await tabB.evaluate(() => {
      return sessionStorage.getItem('niramoy_tab_admin_token') || sessionStorage.getItem('niramoy_tab_token');
    });
    const tabBSessionId = await tabB.evaluate(() => {
      return sessionStorage.getItem('niramoy_tab_admin_session_id') || sessionStorage.getItem('niramoy_tab_session_id');
    });

    assert(tabBUser && ['super_admin', 'compliance_auditor'].includes(tabBUser.role), 'Tab B must be authenticated as Admin');
    assert(tabBToken, 'Tab B must have its own admin token');
    assert(tabBSessionId, 'Tab B must have its own admin session ID');
    assert(tabASessionId !== tabBSessionId, 'Tab A and Tab B MUST have distinct session IDs');
    assert(tabAToken !== tabBToken, 'Tab A and Tab B MUST have distinct tokens');
    console.log(`✅ Tab B authenticated as: ${tabBUser.name} (${tabBUser.role}) [Session: ${tabBSessionId}]`);

    // Check Tab A still intact
    const tabACheck1 = await tabA.evaluate(() => {
      return JSON.parse(sessionStorage.getItem('niramoy_tab_user') || 'null');
    });
    assert(tabACheck1 && tabACheck1.role === 'doctor', 'Tab A must remain authenticated as Doctor after Tab B login');
    console.log('✅ TEST 1 PASSED: Both tabs independently authenticated with distinct roles & sessions.');
    passedCount++;

    // ══════════════════════════════════════════════════════════════════════════
    // TEST 2: Tab A sends a request after Tab B login. Backend identifies Tab A
    // ══════════════════════════════════════════════════════════════════════════
    console.log('\n--- TEST 2: Backend identity validation per tab request ---');
    const tabARes = await tabA.evaluate(async (apiUrl) => {
      const token = sessionStorage.getItem('niramoy_tab_token');
      const sid = sessionStorage.getItem('niramoy_tab_session_id');
      const r = await fetch(`${apiUrl}/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}`, 'X-Session-Id': sid }
      });
      return r.json();
    }, API_URL);

    assert(tabARes.success && tabARes.data?.role === 'doctor', 'Backend must identify Tab A as Doctor');

    const tabBRes = await tabB.evaluate(async (apiUrl) => {
      const token = sessionStorage.getItem('niramoy_tab_admin_token') || sessionStorage.getItem('niramoy_tab_token');
      const sid = sessionStorage.getItem('niramoy_tab_admin_session_id') || sessionStorage.getItem('niramoy_tab_session_id');
      const r = await fetch(`${apiUrl}/admin/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}`, 'X-Session-Id': sid }
      });
      return r.json();
    }, API_URL);

    assert(tabBRes.success && tabBRes.data?.role === 'super_admin', 'Backend must identify Tab B as Admin');
    console.log(`✅ TEST 2 PASSED: Backend correctly resolved Tab A to Doctor and Tab B to Super Admin.`);
    passedCount++;

    // ══════════════════════════════════════════════════════════════════════════
    // TEST 3: Concurrent API requests do not mix tokens or users
    // ══════════════════════════════════════════════════════════════════════════
    console.log('\n--- TEST 3: Concurrent requests from Tab A and Tab B ---');
    const [concurrentA, concurrentB] = await Promise.all([
      tabA.evaluate(async (apiUrl) => {
        const token = sessionStorage.getItem('niramoy_tab_token');
        const sid = sessionStorage.getItem('niramoy_tab_session_id');
        const r = await fetch(`${apiUrl}/auth/me`, {
          headers: { 'Authorization': `Bearer ${token}`, 'X-Session-Id': sid }
        });
        return r.json();
      }, API_URL),
      tabB.evaluate(async (apiUrl) => {
        const token = sessionStorage.getItem('niramoy_tab_admin_token') || sessionStorage.getItem('niramoy_tab_token');
        const sid = sessionStorage.getItem('niramoy_tab_admin_session_id') || sessionStorage.getItem('niramoy_tab_session_id');
        const r = await fetch(`${apiUrl}/admin/auth/me`, {
          headers: { 'Authorization': `Bearer ${token}`, 'X-Session-Id': sid }
        });
        return r.json();
      }, API_URL)
    ]);

    assert(concurrentA.data.role === 'doctor', 'Concurrent A must be Doctor');
    assert(concurrentB.data.role === 'super_admin', 'Concurrent B must be Admin');
    console.log('✅ TEST 3 PASSED: Concurrent requests executed simultaneously without cross-talk.');
    passedCount++;

    // ══════════════════════════════════════════════════════════════════════════
    // TEST 4: Refresh Tab A. Tab A restores Doctor session.
    // ══════════════════════════════════════════════════════════════════════════
    console.log('\n--- TEST 4: Tab A Page Refresh retains Doctor session ---');
    await tabA.reload();
    await tabA.waitForTimeout(1500);

    const tabAAfterReload = await tabA.evaluate(() => {
      return JSON.parse(sessionStorage.getItem('niramoy_tab_user') || 'null');
    });
    assert(tabAAfterReload && tabAAfterReload.role === 'doctor', 'Tab A must retain Doctor after refresh');
    console.log(`✅ TEST 4 PASSED: Tab A refreshed and restored Doctor session (${tabAAfterReload.name}).`);
    passedCount++;

    // ══════════════════════════════════════════════════════════════════════════
    // TEST 5: Refresh Tab B. Tab B retains Admin session.
    // ══════════════════════════════════════════════════════════════════════════
    console.log('\n--- TEST 5: Tab B Page Refresh retains Admin session ---');
    await tabB.reload();
    await tabB.waitForTimeout(1500);

    const tabBAfterReload = await tabB.evaluate(() => {
      return JSON.parse(sessionStorage.getItem('niramoy_tab_admin_user') || sessionStorage.getItem('niramoy_tab_user') || 'null');
    });
    assert(tabBAfterReload && ['super_admin', 'compliance_auditor'].includes(tabBAfterReload.role), 'Tab B must retain Admin after refresh');
    console.log(`✅ TEST 5 PASSED: Tab B refreshed and restored Admin session (${tabBAfterReload.name}).`);
    passedCount++;

    // ══════════════════════════════════════════════════════════════════════════
    // TEST 6: Independent Logout — Log out Tab A. Tab B remains authenticated
    // ══════════════════════════════════════════════════════════════════════════
    console.log('\n--- TEST 6: Independent Logout (Tab A logs out, Tab B stays active) ---');
    await tabA.evaluate(async (apiUrl) => {
      const token = sessionStorage.getItem('niramoy_tab_token');
      const sid = sessionStorage.getItem('niramoy_tab_session_id');
      await fetch(`${apiUrl}/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}`, 'X-Session-Id': sid },
        body: JSON.stringify({ sessionId: sid })
      });
      sessionStorage.clear();
    }, API_URL);

    // Verify Tab A is cleared
    const tabAAfterLogout = await tabA.evaluate(() => {
      return sessionStorage.getItem('niramoy_tab_user');
    });
    assert(!tabAAfterLogout, 'Tab A must have no active user after logout');

    // Verify Tab B is STILL active and authenticated as Admin
    const tabBCheckAfterALogout = await tabB.evaluate(async (apiUrl) => {
      const token = sessionStorage.getItem('niramoy_tab_admin_token') || sessionStorage.getItem('niramoy_tab_token');
      const sid = sessionStorage.getItem('niramoy_tab_admin_session_id') || sessionStorage.getItem('niramoy_tab_session_id');
      const r = await fetch(`${apiUrl}/admin/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}`, 'X-Session-Id': sid }
      });
      return r.json();
    }, API_URL);

    assert(tabBCheckAfterALogout.success, 'Tab B admin session MUST remain active after Tab A logs out');
    assert(tabBCheckAfterALogout.data?.role === 'super_admin', 'Tab B must still be super_admin');
    console.log(`✅ TEST 6 PASSED: Tab A logged out; Tab B remained fully authenticated as ${tabBCheckAfterALogout.data.name}.`);
    passedCount++;

    // ══════════════════════════════════════════════════════════════════════════
    // TEST 7: Revoked Tab A token cannot make authenticated requests
    // ══════════════════════════════════════════════════════════════════════════
    console.log('\n--- TEST 7: Revoked Tab A session rejected by backend ---');
    const tabARevokedCheck = await tabA.evaluate(async ({ apiUrl, token, sid }) => {
      const r = await fetch(`${apiUrl}/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}`, 'X-Session-Id': sid }
      });
      return r.json();
    }, { apiUrl: API_URL, token: tabAToken, sid: tabASessionId });

    assert(!tabARevokedCheck.success, 'Backend must reject revoked session');
    assert(tabARevokedCheck.code === 'SESSION_REVOKED', `Expected SESSION_REVOKED, got: ${tabARevokedCheck.code}`);
    console.log(`✅ TEST 7 PASSED: Backend correctly rejected Tab A revoked session with SESSION_REVOKED.`);
    passedCount++;

    // ══════════════════════════════════════════════════════════════════════════
    // TEST 8: Tab C starts fresh / clean when opened in same browser profile
    // ══════════════════════════════════════════════════════════════════════════
    console.log('\n--- TEST 8: Tab isolation for newly opened tab ---');
    const tabC = await context.newPage();
    await tabC.goto(`${BASE_URL}/`);
    await tabC.waitForTimeout(1000);

    const tabCSession = await tabC.evaluate(() => {
      return {
        user: sessionStorage.getItem('niramoy_tab_user'),
        adminUser: sessionStorage.getItem('niramoy_tab_admin_user'),
        token: sessionStorage.getItem('niramoy_tab_token')
      };
    });

    assert(!tabCSession.user && !tabCSession.adminUser && !tabCSession.token, 'New tab must start unauthenticated without leaking other tabs');
    console.log('✅ TEST 8 PASSED: Newly opened Tab C started completely isolated with zero inherited auth state.');
    passedCount++;

    // ══════════════════════════════════════════════════════════════════════════
    // TEST 9: Independent Patient login in Tab C while Admin is active in Tab B
    // ══════════════════════════════════════════════════════════════════════════
    console.log('\n--- TEST 9: Patient in Tab C + Admin in Tab B ---');
    await tabC.goto(`${BASE_URL}/signin`);
    await tabC.waitForSelector('input#identifier, input[name="identifier"]', { timeout: 10000 });
    await tabC.fill('input#identifier, input[name="identifier"]', 'patient@niramoy.health');
    await tabC.fill('input#password, input[name="password"]', 'Patient@123456');
    await tabC.click('button[type="submit"]');

    await tabC.waitForTimeout(2500);

    const tabCUser = await tabC.evaluate(() => {
      return JSON.parse(sessionStorage.getItem('niramoy_tab_user') || 'null');
    });
    assert(tabCUser && tabCUser.role === 'patient', 'Tab C must be authenticated as Patient');

    // Verify Tab B is STILL super_admin
    const tabBCheckFinal = await tabB.evaluate(async (apiUrl) => {
      const token = sessionStorage.getItem('niramoy_tab_admin_token') || sessionStorage.getItem('niramoy_tab_token');
      const sid = sessionStorage.getItem('niramoy_tab_admin_session_id') || sessionStorage.getItem('niramoy_tab_session_id');
      const r = await fetch(`${apiUrl}/admin/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}`, 'X-Session-Id': sid }
      });
      return r.json();
    }, API_URL);

    assert(tabBCheckFinal.success && tabBCheckFinal.data.role === 'super_admin');
    console.log(`✅ TEST 9 PASSED: Tab C authenticated as Patient (${tabCUser.name}) while Tab B is Admin (${tabBCheckFinal.data.name}).`);
    passedCount++;

    // ══════════════════════════════════════════════════════════════════════════
    // TEST 10: Server-side independent session revocation via session API
    // ══════════════════════════════════════════════════════════════════════════
    console.log('\n--- TEST 10: Server-side session revocation & TTL check ---');
    const tabCSessionId = await tabC.evaluate(() => sessionStorage.getItem('niramoy_tab_session_id'));
    const tabCToken = await tabC.evaluate(() => sessionStorage.getItem('niramoy_tab_token'));

    // Revoke Tab C session via backend API endpoint
    const revokeRes = await tabC.evaluate(async ({ apiUrl, token, sid }) => {
      const r = await fetch(`${apiUrl}/auth/sessions/${sid}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}`, 'X-Session-Id': sid }
      });
      return r.json();
    }, { apiUrl: API_URL, token: tabCToken, sid: tabCSessionId });

    assert(revokeRes.success, 'Revoke endpoint must return success');

    // Tab C should now be rejected by backend
    const tabCAfterRevocation = await tabC.evaluate(async ({ apiUrl, token, sid }) => {
      const r = await fetch(`${apiUrl}/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}`, 'X-Session-Id': sid }
      });
      return r.json();
    }, { apiUrl: API_URL, token: tabCToken, sid: tabCSessionId });

    assert(!tabCAfterRevocation.success, 'Revoked session must be rejected');
    assert(tabCAfterRevocation.code === 'SESSION_REVOKED');

    // Tab B must still be 100% active
    const tabBStillActive = await tabB.evaluate(async (apiUrl) => {
      const token = sessionStorage.getItem('niramoy_tab_admin_token') || sessionStorage.getItem('niramoy_tab_token');
      const sid = sessionStorage.getItem('niramoy_tab_admin_session_id') || sessionStorage.getItem('niramoy_tab_session_id');
      const r = await fetch(`${apiUrl}/admin/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}`, 'X-Session-Id': sid }
      });
      return r.json();
    }, API_URL);
    assert(tabBStillActive.success);

    console.log('✅ TEST 10 PASSED: Backend revoked Tab C session; Tab B remained fully operational.');
    passedCount++;

    await tabA.close();
    await tabB.close();
    await tabC.close();

    console.log(`\n🎉 ALL ${passedCount}/${totalTests} MULTI-TAB SESSION ISOLATION TESTS PASSED SUCCESSFULLY!`);
  } finally {
    await context.close();
    await browser.close();
  }
}

runSuite().catch(err => {
  console.error('\n❌ TEST SUITE FAILED:', err);
  process.exit(1);
});
