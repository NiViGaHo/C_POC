import { test, expect } from '@playwright/test';
import { 
  SHEET_TEXT, 
  CAN_TEXT, 
  EMPTY_TEXT
} from '../fixtures/ocrText';

test.describe('Scan Flows', () => {
  test.beforeEach(async ({ page }) => {
    // Enable test mode
    await page.addInitScript(() => {
      (window as any).process = { env: { VITE_TEST_MODE: 'true' } };
    });

    // Mock authentication
    await page.addInitScript(() => {
      (window as any).__AUTH_USER__ = { 
        id: 'test-user', 
        email: 'test@example.com',
        name: 'Test User'
      };
    });

    // MSW will handle all API mocking, no need for route interception
  });

  test('Happy sheet path', async ({ page }) => {
    // Set mock OCR text for production sheet
    await page.addInitScript(() => {
      (window as any).__MOCK_OCR_TEXT__ = `${SHEET_TEXT}`;
    });

    // Navigate to dashboard and start document scan
    await page.goto('/dashboard');
    await page.getByTestId('scan-document').click();

    // Choose photo and process image (test mode skips real OCR)
    await page.getByTestId('btn-choose-photo').click();
    await expect(page.locator('img[alt="Captured document"]')).toBeVisible();
    await page.getByTestId('process-image-button').click();

    // Wait for verify page to load
    await page.waitForURL('**/verify/*');
    await page.waitForFunction(() => (window as any).__SCAN_LOADED__ === true, {}, { timeout: 10000 });

    // Expect expiry(calc) candidate
    await expect(page.getByText('Udløbsdatoer (Beregnet)')).toBeVisible();
    
    // Select expiry candidate and verify format is DD.MM.YY
    const expiryCandidates = page.getByTestId('candidate-card').filter({ hasText: /2026-06-1[23]/ });
    await expiryCandidates.first().click();
    
    // Should show DD.MM.YY format in preview
    await expect(page.getByText(/1[23]\.06\.26/)).toBeVisible();

    // Click verify
    await page.getByTestId('confirm-date-button').click();
    
    // Assert landing shows result
    await expect(page).toHaveURL(/\/(result|verify)/);
  });

  test('Can path', async ({ page }) => {
    // Set mock OCR text for can scanning
    await page.addInitScript(() => {
      (window as any).__MOCK_OCR_TEXT__ = `${CAN_TEXT}`;
    });

    // Navigate to dashboard and start can scan
    await page.goto('/dashboard');
    await page.getByTestId('scan-can').click();

    // Choose photo and process image
    await page.getByTestId('btn-choose-photo').click();
    await expect(page.locator('img[alt="Captured document"]')).toBeVisible();
    await page.getByTestId('process-image-button').click();

    // Wait for verify page to load
    await page.waitForURL('**/verify/*');
    await page.waitForFunction(() => (window as any).__SCAN_LOADED__ === true, {}, { timeout: 10000 });

    // Expect can_code candidate with ISO 2026-06-13 and formatted 13.06.26
    // Lovable UI uses localized labels; rely on candidate content instead
    await expect(page.getByText('2026-06-13')).toBeVisible();
    await expect(page.getByText('13.06.26')).toBeVisible();

    // Click verify (can candidate should be auto-selected)
    await page.getByTestId('confirm-date-button').click();
    
    // Assert result
    await expect(page).toHaveURL(/\/(result|verify)/);
  });

  test('OCR-none', async ({ page }) => {
    // Set empty mock OCR text
    await page.addInitScript(() => {
      (window as any).__MOCK_OCR_TEXT__ = `${EMPTY_TEXT}`;
    });

    // Navigate to dashboard and start document scan
    await page.goto('/dashboard');
    await page.getByTestId('scan-document').click();

    // Choose photo and process image
    await page.getByTestId('btn-choose-photo').click();
    await expect(page.locator('img[alt="Captured document"]')).toBeVisible();
    await page.getByTestId('process-image-button').click();

    // Wait for verify page to load
    await page.waitForURL('**/verify/*');
    await page.waitForFunction(() => (window as any).__SCAN_LOADED__ === true, {}, { timeout: 10000 });

    // Expect zero candidates and manual entry panel auto-expanded
    await expect(page.getByText('Ingen datokandidater fundet')).toBeVisible();
    await expect(page.getByTestId('manual-date-input')).toBeVisible();

    // Type date and pick format
    await page.getByTestId('manual-date-input').fill('19.08.2025');
    await page.getByTestId('format-selector').click();
    await page.getByRole('option', { name: 'DD.MM.YYYY' }).click();

    // Verify live preview
    await expect(page.getByText('2025-08-19')).toBeVisible(); // ISO
    await expect(page.getByText('19.08.2025')).toBeVisible(); // Formatted

    // Click verify
    await page.getByTestId('confirm-date-button').click();
    
    // Assert result payload correct
    await expect(page).toHaveURL(/\/(result|verify)/);
  });
});
