import { boot } from './_r3d6lib.mjs';
const v = process.argv[2];
const t = await boot(v);
const { page, S } = t;
await page.waitForTimeout(1500);
await t.ctx.addInitScript(() => {
  const now = Date.now();
  localStorage.setItem('ph3d:lastSeenAt', String(now - 5*3600e3));
  try {
    const k = 'ph3d:pixel-hotel.save.v53';
    const j = JSON.parse(localStorage.getItem(k));
    const s = j.state;
    if (!window.__done) {
      s.tavern.cooks = [{ id: 'c1', recipe: 'roasted_turnip', dish: 'roasted_turnip', qty: 3, bonus: 1, startedAt: now-5*3600e3, readyAt: now-4*3600e3 }];
      s.tavern.brews = [{ id: 'b1', drink: 'root_ale', qty: 4, startedAt: now-5*3600e3, readyAt: now-3*3600e3 }];
      s.lakeside.trees.slice(0,2).forEach((tr) => { tr.felledAt = now - 4.5*3600e3; });
      localStorage.setItem(k, JSON.stringify(j));
    }
  } catch (e) { console.log(e); }
});
await page.reload(); await page.waitForTimeout(5000);
await S('50-welcome');
console.log(await page.evaluate(() => { const c=document.querySelector('.welcome-back'); return c? JSON.stringify(c.getBoundingClientRect())+' '+(document.querySelector('.welcome-ok')&&JSON.stringify(document.querySelector('.welcome-ok').getBoundingClientRect()))+' hidden='+c.hidden : 'none'}));
console.log(t.errors);
await t.browser.close();
