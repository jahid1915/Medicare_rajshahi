import { test, expect } from "@playwright/test";
const API = "http://127.0.0.1:4181";
async function signIn(page, role) {
  const session = await (
    await page.request.get(`${API}/__test/session/${role}`)
  ).json();
  await page.addInitScript((session) => {
    localStorage.setItem("niramoy_language", "en");
    localStorage.setItem("niramoy_token", session.token);
    localStorage.setItem("niramoy_user", JSON.stringify(session.user));
  }, session);
  return session;
}
test("patient uploads private report, approves doctor, and revokes QR access end to end", async ({
  page,
  browser,
}) => {
  const session = await signIn(page, "patient");
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/dashboard/health-records");
  await page.getByLabel("Record title").fill("E2E private report");
  await page
    .getByLabel("Notes (optional)")
    .fill("E2E private clinical document");
  await page
    .getByLabel("Attach a file (optional)")
    .setInputFiles({
      name: "synthetic.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\nE2E SYNTHETIC ONLY\n%%EOF"),
    });
  await page.getByRole("button", { name: "Save record", exact: true }).click();
  await expect(
    page.getByText("E2E private report", { exact: true }),
  ).toBeVisible();
  await page.goto("/dashboard/health-pass");
  await page.getByLabel("Allergies", { exact: true }).check();
  await page.getByRole("checkbox", { name: /E2E private report/ }).check();
  await page
    .getByLabel(
      "I consent to sharing only my selections with providers I approve.",
    )
    .check();
  await page.getByRole("button", { name: "Generate private QR" }).click();
  await expect(page.locator(".p-qr-link")).toBeVisible();
  const link = await page.locator(".p-qr-link").textContent();
  const context = await browser.newContext({ timezoneId: "Asia/Dhaka" }),
    doctor = await context.newPage();
  await signIn(doctor, "doctor");
  await doctor.goto(link);
  await doctor
    .getByLabel("Clinical purpose")
    .fill("E2E authorized clinical review");
  await doctor
    .getByRole("button", { name: "Request patient approval" })
    .click();
  await expect(doctor.getByRole("status")).toContainText(
    "waiting for patient approval",
  );
  await page.reload();
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await doctor
    .getByRole("button", { name: "View approved information" })
    .click();
  await expect(
    doctor.getByText("E2E consented allergy", { exact: true }),
  ).toBeVisible();
  await expect(
    doctor.getByText("E2E private clinical document", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Revoke access", exact: true })
    .click();
  const token = link.split("#")[1],
    doctorSession = await (
      await doctor.request.get(`${API}/__test/session/doctor`)
    ).json();
  const denied = await doctor.request.post(`${API}/api/health/pass/read`, {
    headers: { Authorization: `Bearer ${doctorSession.token}` },
    data: { token },
  });
  expect(denied.status()).toBe(404);
  await context.close();
});
test("pharmacy fulfils a real owned order and recorded cash payment stays distinct from gateway earnings", async ({
  page,
}) => {
  const owner = await signIn(page, "pharmacy_owner"),
    patient = await (
      await page.request.get(`${API}/__test/session/patient`)
    ).json();
  const placed = await page.request.post(`${API}/api/pharmacy-orders`, {
    headers: { Authorization: `Bearer ${patient.token}` },
    data: {
      request_key: crypto.randomUUID(),
      pharmacy_id: owner.pharmacyId,
      items: [{ medicine_id: owner.medicineId, quantity: 2 }],
      delivery_address: {
        recipient_name: "E2E Patient",
        phone: "00000000000",
        street: "Synthetic address",
        area: "Synthetic area",
      },
      delivery_type: "pickup",
    },
  });
  expect(placed.status()).toBe(201);
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/pharmacy-portal/orders");
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await page.getByRole("button", { name: "Prepare", exact: true }).click();
  await page
    .getByRole("button", { name: "Delivered / paid", exact: true })
    .click();
  await expect(page.locator(".p-status--delivered")).toBeVisible();
  await expect(page.locator(".p-status--paid")).toBeVisible();
  const summary = await (
    await page.request.get(`${API}/api/portal/pharmacy/summary`, {
      headers: { Authorization: `Bearer ${owner.token}` },
    })
  ).json();
  expect(summary.data.stats.paidSalesMinor).toBe(2500);
  expect(summary.data.finance.totals.grossMinor).toBe(0);
});
test("driver accepts assigned request and live tracking is limited to the assigned patient", async ({
  page,
}) => {
  const driver = await signIn(page, "ambulance_op"),
    patient = await (
      await page.request.get(`${API}/__test/session/patient`)
    ).json();
  const result = await page.request.post(`${API}/api/portal/patient/trips`, {
    headers: {
      Authorization: `Bearer ${patient.token}`,
      "Idempotency-Key": crypto.randomUUID(),
    },
    data: {
      ambulanceId: "e2e-vehicle",
      pickup: "E2E pickup",
      destination: "E2E hospital",
      contactName: "E2E contact",
      contactPhone: "00000000000",
    },
  });
  expect(result.status()).toBe(201);
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/ambulance-portal/requests");
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  await page.goto("/ambulance-portal/trips");
  await expect(page.getByText("E2E pickup", { exact: true })).toBeVisible();
  await page
    .context()
    .grantPermissions(["geolocation"], { origin: "http://127.0.0.1:4174" });
  await page.context().setGeolocation({ latitude: 24.3, longitude: 88.6 });
  await page.goto("/ambulance-portal/location");
  await page
    .getByLabel("I agree to share my location for assigned trip coordination.")
    .check();
  await page.getByRole("button", { name: "Start sharing" }).click();
  await expect
    .poll(async () => {
      const r = await page.request.get(
        `${API}/api/ambulance/tracking/e2e-vehicle`,
        { headers: { Authorization: `Bearer ${patient.token}` } },
      );
      return (await r.json()).data?.currentLocation?.latitude;
    })
    .toBe(24.3);
  const anonymous = await (
    await page.request.get(`${API}/api/ambulance/live`)
  ).json();
  expect(
    anonymous.data.ambulances.every((a) => a.currentLocation === null),
  ).toBeTruthy();
  await page.getByRole("button", { name: "Stop sharing" }).click();
});
