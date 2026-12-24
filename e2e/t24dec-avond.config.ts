// TESTER 24 Dec evening: runs against a preview server you started yourself (PB_URL, default port 4724).
import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: '.', testMatch: 't24dec-avond.spec.ts', workers: 1, timeout: 120_000,
  use: {
    baseURL: process.env.PB_URL ?? 'http://127.0.0.1:4724', viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true,
    serviceWorkers: 'block', launchOptions: { args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] },
  },
});
