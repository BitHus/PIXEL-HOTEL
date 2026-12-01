// RUN 3D-5: runs against a deployed 3D build (no web server). PB_URL=https://pocketbarrel.com/ npx playwright test --config e2e/run3d5.config.ts
import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: '.', testMatch: 'run3d5.spec.ts', workers: 1, timeout: 90_000, use: { viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } });
