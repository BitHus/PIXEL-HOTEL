import { boot } from './_r3d6lib.mjs';
const t = await boot('p');
const { page, S, input } = t;
const chip = () => page.evaluate(() => { const e=[...document.querySelectorAll('*')].filter(e=>e.offsetParent&&/of \d|\d%/.test(e.innerText||'')&&e.children.length<6).slice(-1)[0]; return e?e.innerText.replace(/\n/g,' | '):''; });
console.log('c0', await chip());
await input.down(70, 590); await input.move(100, 560); await page.waitForTimeout(1500); await input.move(110, 540); await page.waitForTimeout(1500); await input.up();
await page.waitForTimeout(800); await S('20-nearbar'); console.log('c1', await chip());
// tap the tap stand
await input.tap(192, 215); await page.waitForTimeout(2500); await S('21-taptap'); console.log('c2', await chip());
// hold anywhere
await input.down(200, 700); await page.waitForTimeout(1100); await input.up(); await page.waitForTimeout(1200); await S('22-afterhold'); console.log('c3', await chip());
await page.waitForTimeout(3000); await S('23-later'); console.log('c4', await chip());
console.log(await page.evaluate(() => document.body.innerText.slice(0,800)));
console.log(t.errors);
await t.browser.close();
