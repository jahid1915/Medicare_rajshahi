import { test, expect } from '@playwright/test';
test('desktop streams emergency UI and preserves multiline input', async ({ page }) => {
  await page.route('**/api/ai/chat/stream', route => route.fulfill({ contentType: 'text/event-stream', body: 'data: {"type":"session","sessionId":"' + 'a'.repeat(64) + '"}\n\ndata: {"type":"ui_payload","widget":"EMERGENCY_TRIAGE_CARD","data":{"text":"Seek emergency care now","phone":"999"}}\n\ndata: {"type":"text_delta","text":"Seek emergency care now"}\n\ndata: {"type":"done"}\n\n' }));
  await page.goto('/ai');
  const input = page.getByRole('textbox', { name: 'Message', exact: true });
  await input.fill('chest pain'); await input.press('Shift+Enter'); await expect(input).toHaveValue('chest pain\n'); await input.press('Enter');
  await expect(page.getByRole('link', { name: 'Call 999 now' })).toHaveAttribute('href', 'tel:999');
  await expect(page.getByRole('button', { name: 'Send message' })).toBeDisabled();
});
test('mobile workspace stays within viewport and has working quick actions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/ai');
  await page.getByRole('button', { name: /Find a specialist|বিশেষজ্ঞ ডাক্তার/ }).click();
  await expect(page.getByRole('textbox', { name: 'Message', exact: true })).not.toHaveValue('');
  const box = await page.locator('.agent-workspace').boundingBox();
  expect(box.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
