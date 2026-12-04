import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: '.', testMatch: /thumbs\.spec\.ts/, timeout: 120000, workers: 1, use: { launchOptions: { args: ['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'] } }, projects: [{ name: 'phone' }] });
