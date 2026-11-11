import { test, expect } from "@playwright/test";
// UI fixtures are synthetic. Database authorization and persistence have separate integration tests.
async function fixtures(
  page,
  { role = "patient", lang = "en", failure = false, signedIn = true } = {},
) {
  await page.addInitScript(
    ({ role, lang, signedIn }) => {
      localStorage.setItem("niramoy_language", lang);
      if (signedIn) {
        localStorage.setItem("niramoy_token", "synthetic-ui-token");
        localStorage.setItem(
          "niramoy_user",
          JSON.stringify({
            _id: "synthetic-user",
            name: "Test Workspace User",
            role,
          }),
        );
      }
    },
    { role, lang, signedIn },
  );
  await page.route("**/api/**", async (route) => {
    const u = new URL(route.request().url()),
      path = u.pathname;
    let data = { rows: [], total: 0, page: 1, limit: 20 };
    if (failure && path === "/api/portal/patient/summary")
      return route.fulfill({
        status: 503,
        json: { success: false, message: "Synthetic service unavailable" },
      });
    if (path === "/api/portal/patient/summary")
      data = {
        profile: { name: "Test Patient" },
        appointments: [],
        prescriptions: [],
        stats: {
          upcoming: 0,
          orders: 0,
          pendingPayments: 0,
          records: 0,
          measurements: 0,
        },
      };
    if (path === "/api/portal/doctor/summary")
      data = {
        profile: {
          name: "Dr. Test Clinician",
          specialty: "General Practice",
          verified: false,
        },
        appointments: [],
        schedules: [],
        branches: [],
        finance: {
          totals: { grossMinor: 0, feeMinor: 0, providerMinor: 0 },
          daily: [],
        },
        stats: { appointments: 0, completed: 0, prescriptions: 0, upcoming: 0 },
      };
    if (path === "/api/portal/pharmacy/summary")
      data = {
        pharmacies: [
          {
            _id: "synthetic-pharmacy",
            name: "Test Pharmacy",
            opening_hours: { open: "08:00", close: "22:00" },
          },
        ],
        stats: {
          orders: 0,
          pending: 0,
          inventory: 0,
          lowStock: 0,
          expired: 0,
          paidSalesMinor: 0,
        },
        finance: {
          totals: { grossMinor: 0, feeMinor: 0, providerMinor: 0 },
          daily: [],
        },
        daily: [],
      };
    if (path === "/api/portal/ambulance/summary")
      data = {
        vehicle: {
          ambulanceId: "test-vehicle",
          vehicleNumber: "TEST-ONLY",
          providerName: "Test Ambulance",
          status: "offline",
          verificationStatus: "unverified",
        },
        stats: { total: 0, active: 0, completed: 0 },
        billingAvailable: false,
        earnings: null,
      };
    if (path === "/api/health/profile")
      data = { name: "Test Patient", allergies: "", medical_history: "" };
    if (path === "/api/health/records")
      data = { rows: [], total: 0, page: 1, limit: 20, filesConfigured: true };
    if (path === "/api/health/shares" && route.request().method() === "POST")
      data = {
        publicId: "synthetic-pass",
        token: "A".repeat(43),
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
      };
    if (path === "/api/health/pass/landing")
      data = {
        label: "Synthetic private pass",
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        allowEmergencyRequests: true,
        requiresApprovedProvider: true,
      };
    if (path === "/api/medicines/meta/categories")
      data = { categories: ["Other"], manufacturers: [] };
    if (path === "/api/medicines")
      return route.fulfill({
        json: {
          success: true,
          data: [],
          pagination: { page: 1, limit: 24, total: 0 },
        },
      });
    return route.fulfill({ json: { success: true, data } });
  });
}
for (const [role, path, heading] of [
  ["patient", "/dashboard", "A little clarity. A healthier day."],
  ["doctor", "/doctor-portal", "Good care starts with a clear day."],
  [
    "pharmacy_owner",
    "/pharmacy-portal",
    "Everyday care, thoughtfully managed.",
  ],
  ["ambulance_op", "/ambulance-portal", "A clear route to better care."],
]) {
  test(`${role} dashboard renders real-data empty state without overflow`, async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await fixtures(page, { role });
    await page.goto(path);
    await expect(
      page.getByRole("heading", { level: 1, name: heading }),
    ).toBeVisible();
    await expect(page.locator(".p-loading")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
    expect(errors).toEqual([]);
    await page.screenshot({
      path: `test-results/${role}-dashboard-desktop.png`,
      fullPage: true,
    });
  });
}
test("patient mobile navigation, Bengali localization and saved dark theme work", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fixtures(page, { lang: "bn" });
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "সুস্থ দিনের শুরু, নিজের যত্নে।" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "নেভিগেশন খুলুন" }).click();
  await page
    .getByRole("navigation", { name: "কর্মক্ষেত্র নেভিগেশন" })
    .getByRole("link", { name: "স্বাস্থ্য রেকর্ড", exact: true })
    .click();
  await expect(page).toHaveURL(/health-records/);
  await expect(
    page.getByRole("heading", { name: "স্বাস্থ্য রেকর্ড", level: 1 }),
  ).toBeVisible();
  await page.getByRole("button", { name: "থিম পরিবর্তন করুন" }).click();
  await expect(page.locator(".niramoy-portal").first()).toHaveAttribute(
    "data-portal-theme",
    "dark",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: "test-results/patient-mobile-bengali-dark.png",
    fullPage: true,
  });
});
test("QR pass requires consent and generates a local opaque QR link", async ({
  page,
}) => {
  await fixtures(page);
  await page.goto("/dashboard/health-pass");
  await page
    .getByLabel(
      "I consent to sharing only my selections with providers I approve.",
    )
    .check();
  await page.getByRole("button", { name: "Generate private QR" }).click();
  await expect(
    page.getByRole("img", { name: "QR code for your private health pass" }),
  ).toBeVisible();
  const link = await page.locator(".p-qr-link").textContent();
  expect(link).toMatch(/\/health-pass#[A-Za-z0-9_-]{43}$/);
  expect(link).not.toContain("synthetic-user");
  expect(link).not.toContain("synthetic-ui-token");
});
test("anonymous QR landing displays consent instructions and no clinical records", async ({
  page,
}) => {
  await fixtures(page, { signedIn: false });
  await page.goto("/health-pass#" + "A".repeat(43));
  await expect(
    page.getByText("Synthetic private pass", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "View approved information" }),
  ).toHaveCount(0);
});
test("failed API renders retry instead of fabricated dashboard figures", async ({
  page,
}) => {
  await fixtures(page, { failure: true });
  await page.goto("/dashboard");
  await expect(page.getByRole("alert")).toContainText(
    "Synthetic service unavailable",
  );
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page.locator(".p-metric")).toHaveCount(0);
});
test("empty medicine catalog does not fabricate products or purchasable stock", async ({
  page,
}) => {
  await fixtures(page);
  await page.goto("/medicines");
  await expect(
    page.getByRole("heading", { name: "No matching medicines" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add to cart", exact: true }),
  ).toHaveCount(0);
});
test("unverified account has a stable OTP screen instead of a registration redirect loop", async ({
  page,
}) => {
  await fixtures(page);
  await page.addInitScript(() => {
    const user = JSON.parse(localStorage.getItem("niramoy_user"));
    user.is_verified = false;
    user.email = "unverified@test.invalid";
    localStorage.setItem("niramoy_user", JSON.stringify(user));
  });
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Verify your account" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Send verification code" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/dashboard$/);
});
