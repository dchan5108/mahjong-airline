import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

/**
 * 只覆蓋主要手機流程。
 * - iphone-webkit：最接近 iPhone Safari，需先 `npx playwright install webkit`。
 * - mobile-chromium：同一 viewport，供未能安裝 WebKit 的環境使用。
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, serviceWorkers: 'allow' },
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'iphone-webkit', use: { ...devices['iPhone 13'] } },
    {
      name: 'mobile-chromium',
      use: {
        browserName: 'chromium',
        viewport: devices['iPhone 13'].viewport,
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
        // 可選：指定本機已安裝的 Chromium／Chrome（例如無法下載 Playwright 瀏覽器時）。
        launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH || undefined },
      },
    },
  ],
});
