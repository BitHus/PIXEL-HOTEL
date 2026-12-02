import { boot } from './_r3d6lib.mjs';
const v = process.argv[2];
const t = await boot(v);
const { page, S, input } = t;
await t.ctx.addInitScript(() => { try { const k='ph3d:pixel-hotel.save.v53'; const j=JSON.parse(localStorage.getItem(k)); if(j){ j.state.player.level=5; localStorage.setItem(k, JSON.stringify(j)); } } catch(e){} });
await page.reload(); await page.waitForTimeout(4500);
const W = v === 'p' ? [325,555] : v==='l' ? [745,205] : [1245,643];
await input.tap(...W); await page.waitForTimeout(900);
await page.getByText('The crypt').first().click(); await page.waitForTimeout(1500);
await page.getByText(/Enter for/).first().click(); await page.waitForTimeout(5000);
const info = () => page.evaluate(() => { const r = window.__ph3d.crypt.run; if(!r) return 'norun'; const r0=r; return JSON.stringify({ keys: Object.keys(r0).slice(0,30), floor: r0.floor, floors: r0.floors, pos: r0.player?.pos ?? r0.player?.x, hp: r0.player?.hp, enemies: (r0.enemies||[]).map(e=>e.kind+':'+e.hp).join(','), dig: r0.dig?1:0 }); });
console.log(await info());
for (const k of ['w','d','s','a']) { await page.keyboard.down(k); await page.waitForTimeout(1200); await page.keyboard.up(k); console.log(k, await info()); }
await S('102-wasd');
await page.keyboard.down('f'); await page.waitForTimeout(1500); await page.keyboard.up('f');
await page.keyboard.press('Space'); await page.waitForTimeout(400); await S('103-dodge');
console.log(await info());
console.log(t.errors); await t.browser.close();
