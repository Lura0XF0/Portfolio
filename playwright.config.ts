import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

// Réutilise le Chromium déjà installé sur la machine (pas de téléchargement), sinon celui de Playwright.
const localChromium = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1243', 'chrome-win64', 'chrome.exe');
const executablePath = process.env.PW_CHROMIUM_PATH ?? (existsSync(localChromium) ? localChromium : undefined);

export const BASE_URL = 'http://localhost:4321';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // The decor renders in software (SwiftShader) here, with every worker in parallel: a frame can hold
  // the main thread for a long while. Waits are generous; the tests check behaviour, not speed.
  expect: { timeout: 12000 },
  reporter: [['list']],
  use: { baseURL: BASE_URL, launchOptions: { executablePath, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] } },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
  ],
  webServer: { command: 'node scripts/serve-dist.mjs --port 4321', url: BASE_URL, reuseExistingServer: true },
});
