import { boot } from './_r3d6lib.mjs';
const t = await boot('p');
const { page, S, input } = t;
await input.down(70, 590); await input.move(100, 560); await page.waitForTimeout(1500); await input.move(110, 540); await page.waitForTimeout(1500); await input.up();
await page.waitForTimeout(800);
await input.tap(32, 80); await page.waitForTimeout(700); await S('30-guideopen');
console.log(await page.evaluate(() => document.body.innerText.slice(0,500)));
console.log(await page.evaluate(()=>{const g=window.__ph3d; return JSON.stringify(Object.keys(g.api).slice(0,5))}));
await t.browser.close();
