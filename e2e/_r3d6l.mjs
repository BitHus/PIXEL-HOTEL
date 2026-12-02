import { boot } from './_r3d6lib.mjs';
const t = await boot('d');
const { page, S, input } = t;
const fad = () => page.evaluate(() => { const v = window.__ph3d.view; const f=v.fading; return { type: f?.constructor?.name, size: f?.size ?? Object.keys(f||{}).length }; });
await input.tap(715, 290);
for (let i=0;i<6;i++){ await page.waitForTimeout(1000); console.log(i, JSON.stringify(await fad())); }
await S('93-behindbar');
await input.tap(930, 300); await page.waitForTimeout(3000); console.log(JSON.stringify(await fad())); await S('94-behindbar2');
console.log(t.errors); await t.browser.close();
