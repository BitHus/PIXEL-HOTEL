import { boot } from './_r3d6lib.mjs';
const t = await boot(process.argv[2] || 'p');
const { page, S } = t;
await S('01-start');
console.log(await page.evaluate(() => Object.keys(window.__ph3d || {})));
console.log(t.errors);
await page.waitForTimeout(8000);
await S('02-8s');
await t.browser.close();
