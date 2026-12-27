// node e2e/tools/level-gift.mjs <port> <outDir>: LEVEL GIFTS seen in the real game: a level 34 save, the dot, the card, Take all, the choices, a level-up toast.
import { chromium } from 'playwright';
const [port, out] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300)));
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const wait = (ms) => page.waitForTimeout(ms);
const url = `http://localhost:${port}/three.html?e2e&notitle&stage=0`;
const start = async () => {
  const inGame = () => page.evaluate(() => !document.querySelector('.charmaker3d, .charmaker-panel, .newgame-frame') && (document.querySelector('.hud3d-lv')?.getBoundingClientRect().width ?? 0) > 0);
  for (let i = 0; i < 40 && !(await inGame()); i++) {
    const nm = page.locator('input[type="text"]:visible, input:not([type]):visible').first();
    if (await nm.count()) await nm.fill('Tess').catch(() => {});
    const l = page.locator('button:visible').filter({ hasText: /Continue|Open my tavern|Next: your room|Thanks|Skip the guide|No, I am new|I'm new|New here/i }).first();
    if (await l.count()) await l.dispatchEvent('click').catch(() => {});
    await wait(2000);
  }
  await wait(4000);
};
const setLevel = (level, xpOff = 0) => page.evaluate(([lv, off]) => {
  for (const k of Object.keys(localStorage)) {
    let v;
    try { v = JSON.parse(localStorage.getItem(k)); } catch { continue; }
    if (!v?.state?.player) continue;
    v.state.player.level = lv;
    v.state.player.xp = off;
    localStorage.setItem(k, JSON.stringify(v));
  }
}, [level, xpOff]);
await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(url);
await wait(6000);
await start();
await wait(3000);
await setLevel(34, 27400);
await page.reload();
await wait(8000);
await start();
await shot('1-hud');
console.log('hud', JSON.stringify(await page.evaluate(() => {
  const lv = document.querySelector('.hud3d-lv');
  const r = lv.getBoundingClientRect();
  const hits = [];
  for (const [x, y] of [[r.x + r.width / 2, r.y + r.height / 2], [r.x + 40, r.y + r.height / 2], [r.x + 6, r.y + 28], [20, 20]]) hits.push(document.elementFromPoint(x, y)?.closest('button')?.className ?? null);
  return { text: lv.textContent, label: lv.getAttribute('aria-label'), dot: !lv.querySelector('.new-dot').hidden && getComputedStyle(lv.querySelector('.new-dot')).display, r: [r.x, r.y, r.width, r.height], hits };
})));
await page.locator('.hud3d-lv').tap();
await wait(900);
await shot('2-card');
const small = await page.evaluate(() => [...document.querySelectorAll('.level-panel button')].filter((e) => e.offsetParent).map((e) => [e.textContent, Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]));
console.log('buttons', JSON.stringify(small), 'overflow', await page.evaluate(() => { const e = document.querySelector('.level-panel .panel-body'); return e.scrollWidth - e.clientWidth; }));
await page.locator('.lvl-take').tap();
await wait(500);
await shot('3-taken');
await wait(3500);
for (let i = 0; i < 6; i++) {
  const p = page.locator('.lvl-pick').nth(1);
  if (!(await p.count())) break;
  await p.tap();
  await wait(150);
  if (i === 0 || i === 3) await shot(`4-pick${i}`);
  await page.locator('.lvl-take').tap();
  await wait(900);
}
await wait(3000);
await shot('5-done');
await page.locator('.lvl-more').tap();
await wait(600);
await shot('6-all');
await page.locator('.level-panel .panel-close').tap();
await wait(800);
await shot('7-closed');
console.log('claimed', await page.evaluate(() => window.__ph3d.api.state.quests.claimed.filter((c) => c.startsWith('level:')).length));
// A level-up: a save one xp short of 35, then the first new find while the bag is open; the toast waits until it closes.
await setLevel(34, 29049);
await page.reload();
await wait(6000);
await start();
await page.evaluate(() => {
  const t = document.querySelector('.toast');
  window.__said = [];
  const bag = () => document.querySelector('#ui').classList.contains('inv3d-on');
  new MutationObserver(() => { if (!t.hidden && t.style.visibility !== 'hidden' && window.__said.at(-1)?.[1] !== t.textContent) window.__said.push([bag() ? 'bag open' : 'free', t.textContent]); }).observe(t, { attributes: true, childList: true, subtree: true });
});
await page.locator('.hotbar-bag').first().tap();
await wait(1200);
await page.evaluate(async () => {
  const { api, inventory } = window.__ph3d;
  api.commit({ ...api.state, player: { ...api.state.player, level: 35, xp: 29100 } });
  await inventory.refresh();
});
await wait(2500);
await shot('8-bag-open');
await page.locator('.hotbar-bag').first().tap();
await wait(1500);
await shot('9-toast');
console.log('level now', await page.locator('.hud3d-lv').textContent());
console.log('toasts', JSON.stringify(await page.evaluate(() => window.__said)));
const go = page.locator('.toast-action:visible');
if (await go.count()) await go.first().tap();
await wait(900);
await shot('10-from-toast');
await page.locator('.level-panel .panel-close').tap().catch(() => {});
await wait(500);
await page.setViewportSize({ width: 1280, height: 800 });
await page.locator('.hud3d-lv').click();
await wait(900);
await shot('11-pc');
await b.close();
