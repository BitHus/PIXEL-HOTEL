import { boot } from './_r3d6lib.mjs';
const t = await boot('p');
const { page, S, input } = t;
await input.tap(325, 28); await page.waitForTimeout(900);
await input.tap(73, 490); await page.waitForTimeout(1200); await S('130-room');
console.log(await page.evaluate(()=>document.body.innerText.slice(0,700)));
const th = page.getByText(/Theme/).first();
if (await th.count()) { await th.scrollIntoViewIfNeeded().catch(()=>{}); await page.waitForTimeout(400); await S('131-theme'); }
console.log(t.errors); await t.browser.close();
