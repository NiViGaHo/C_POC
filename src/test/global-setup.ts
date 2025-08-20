import { chromium, FullConfig } from '@playwright/test';

async function globalSetup(config: FullConfig) {
  // Install chromium if not available
  const browser = await chromium.launch({ headless: true });
  await browser.close();
}

export default globalSetup;
