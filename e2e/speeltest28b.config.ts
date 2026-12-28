import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: '.',
  testMatch: 'speeltest28b.spec.ts',
  workers: 1,
  outputDir: '../test-results/speeltest28b',
  use: { baseURL: process.env.PB_URL ?? 'http://127.0.0.1:5128', serviceWorkers: 'block', launchOptions: { args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] } },
  projects: [{ name: 'phone', use: { viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true } }],
});
