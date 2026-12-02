import { boot } from './_r3d6lib.mjs';
const t = await boot('d');
const { page, S } = t;
await page.mouse.move(640, 300);
const fad = () => page.evaluate(() => { const v = window.__ph3d.view; return { fading: v.fading instanceof Map ? [...v.fading.keys()].length : (v.fading?.size ?? Object.keys(v.fading||{}).length), hidden: v.hidden?.size ?? null }; });
for (const [k, ms, n] of [['w', 2500, 'a'], ['a', 2500, 'b'], ['w', 1500, 'c'], ['d', 1500, 'd']]) {
  await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); await page.waitForTimeout(700);
  await S('90-wasd-' + n); console.log(k, JSON.stringify(await fad()));
}
console.log(t.errors);
await t.browser.close();
