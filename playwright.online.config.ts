import { defineConfig } from '@playwright/test';
// `npm run e2e:online` (S0 of docs/PLAN-ONLINE-TEST-2ACC.md): the real server on a random port with a temp database, two accounts as
// two separate request contexts (and later two browser contexts). Files are e2e/online/*.online.ts, so the normal e2e run never picks them.
export default defineConfig({
  testDir: 'e2e/online',
  testMatch: '**/*.online.ts',
  workers: 1,
  timeout: 60_000,
});
