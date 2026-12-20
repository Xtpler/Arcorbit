import { defineConfig, devices } from '@playwright/test'

const port = 4173
const baseURL = `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : 1,
  reporter: 'list',
  timeout: 90_000,
  expect: { timeout: 12_000 },
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop-1280-chromium', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 }, locale: 'en-US' } },
    { name: 'desktop-1920-chromium', use: { browserName: 'chromium', viewport: { width: 1920, height: 1080 }, locale: 'en-US' } },
    { name: 'desktop-1280-firefox', use: { browserName: 'firefox', viewport: { width: 1280, height: 800 }, locale: 'en-US' } },
    { name: 'desktop-1280-webkit', use: { browserName: 'webkit', viewport: { width: 1280, height: 800 }, locale: 'en-US' } },
    { name: 'iphone-se', use: { ...devices['iPhone SE'], browserName: 'webkit', locale: 'en-US' } },
    { name: 'iphone-14', use: { ...devices['iPhone 14'], browserName: 'webkit', locale: 'en-US' } },
    { name: 'pixel-7', use: { ...devices['Pixel 7'], browserName: 'chromium', locale: 'en-US' } },
    { name: 'galaxy-s20', use: { ...devices['Galaxy S9+'], browserName: 'chromium', viewport: { width: 360, height: 800 }, locale: 'en-US' } },
    { name: 'ipad', use: { ...devices['iPad (gen 7)'], browserName: 'webkit', locale: 'en-US' } },
    { name: 'ipad-pro', use: { ...devices['iPad Pro 11'], browserName: 'webkit', locale: 'en-US' } },
    { name: 'mobile-ar', use: { ...devices['Pixel 7'], browserName: 'chromium', locale: 'ar' } },
  ],
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
