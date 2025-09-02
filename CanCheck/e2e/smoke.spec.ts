import { test, expect } from '@playwright/test';

test('app loads', async ({ page }) => {
  await page.goto('/');
  // Basic SPA sanity checks
  await expect(page.locator('#root')).toBeVisible();
  // Expect some known UI text; keep it generic to avoid auth flakiness
  await expect(page.locator('body')).toContainText(/Scan|Log ind|Login|Dashboard/i);
});
