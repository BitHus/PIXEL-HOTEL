import { boot } from './_r3d6lib.mjs';
const t = await boot('p');
const { page, S, input } = t;
const guide = () => page.evaluate(() => (document.querySelector('.g2, .guide-chip, [class*=guide]')?.innerText||'').replace(/\n/g,' | '));
console.log('g0', await guide());
// stick drag
await input.down(70, 590); await input.move(100, 560); await page.waitForTimeout(1500); await input.move(110, 540); await page.waitForTimeout(1500); await input.up();
await page.waitForTimeout(500);
await S('10-afterstick');
console.log('g1', await guide());
await page.mouse.click(10,10);
// tap guide card
await input.tap(150, 75); await page.waitForTimeout(600); await S('11-guidecard');
console.log('g2', await guide());
const txt = await page.evaluate(() => document.body.innerText.slice(0,600));
console.log(txt);
console.log(t.errors);
await t.browser.close();
