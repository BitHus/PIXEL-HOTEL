import { boot } from './_r3d6lib.mjs';
const t = await boot('p');
const { page, S, input } = t;
await input.down(70, 590); await input.move(100, 560); await page.waitForTimeout(1500); await input.move(110, 540); await page.waitForTimeout(1500); await input.up();
await page.waitForTimeout(6000); await S('40-wait');
// find orders chip
console.log(await page.evaluate(() => [...document.querySelectorAll('[class*=order]')].filter(e=>e.offsetParent).map(e=>e.className+':'+(e.getBoundingClientRect().y|0)+':'+e.innerText.slice(0,30)).slice(0,10)));
await input.tap(180, 400); await page.waitForTimeout(3000); await S('41-tapped');
await input.down(200, 700); await page.waitForTimeout(900); await S('42-hold'); await input.up(); await page.waitForTimeout(1500); await S('43-released');
console.log(await page.evaluate(() => document.body.innerText.slice(0,300)));
console.log(t.errors);
await t.browser.close();
