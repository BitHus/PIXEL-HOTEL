import { boot } from './_r3d6lib.mjs';
const t = await boot('p');
const { page, S, input } = t;
await input.down(70, 590); await input.move(100, 560); await page.waitForTimeout(1500); await input.move(110, 540); await page.waitForTimeout(1500); await input.up();
const chips = () => page.evaluate(() => [...document.querySelectorAll('[class*=orders] *')].filter(e=>e.offsetParent&&e.children.length===0).map(e=>e.className+':'+(e.innerText||'')+'@'+(e.getBoundingClientRect().x|0)+','+(e.getBoundingClientRect().y|0)).slice(0,12));
const toasts = () => page.evaluate(() => [...document.querySelectorAll('.toast')].filter(e=>e.offsetParent).map(e=>e.innerText).join(' / '));
for (let i = 0; i < 12; i++) { await page.waitForTimeout(5000); const c = await chips(); const ti = await toasts(); console.log(i*5+5, JSON.stringify(c).slice(0,200), ti); if (c.length) break; }
await S('140-orders');
await t.browser.close();
