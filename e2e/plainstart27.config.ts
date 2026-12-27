import { defineConfig } from '@playwright/test';
// The plain start against an own, already running preview: PB_URL=http://127.0.0.1:5063
export default defineConfig({
  testDir: '.',
  testMatch: 'plainstart27.spec.ts',
  workers: 2,
  use: { baseURL: process.env.PB_URL ?? 'http://127.0.0.1:5063', serviceWorkers: 'block', screenshot: 'only-on-failure', launchOptions: { args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] } },
  projects: [{ name: 'phone', use: { viewport: { width: 360, height: 780 }, hasTouch: true } }],
});
