// SHOP HUB 4 DEC (UI-HUB): look check of the Catalog tile hub with the REAL panel code, data and style sheets, but NO game boot:
// a made-up page builds the real createShopHubPanel inside the real createPanels, with stub buy hooks, a made-up purse and a mock
// top bar / hotbar. It clicks through the hub like a player and writes PNGs at 360x780 and 1280x800.
// Usage: node e2e/tools/shop-hub-4dec.mjs [outdir] [tag]   (PW_CHROMIUM = chromium path)
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const out = process.argv[2] ?? 'docs/art-sheets';
const tag = process.argv[3] ? `-${process.argv[3]}` : '';
const port = 5393;

const page = () => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="stylesheet" href="/src/style.css" />
<style>html,body{margin:0;height:100%;overflow:hidden}body{background:linear-gradient(180deg,#8fd3ff 0%,#63c74d 46%,#3e8948 100%)}
.mock-top{position:absolute;left:8px;right:8px;top:4px;height:44px;border-radius:22px;background:rgba(24,20,37,.72);color:#ead4aa;font:13px sans-serif;display:flex;align-items:center;justify-content:center}
.mock-hotbar{position:absolute;left:50%;bottom:8px;width:276px;height:48px;margin-left:-138px;border-radius:8px;background:rgba(24,20,37,.72)}
.hud3d-gems{position:absolute;left:-999px}</style></head>
<body><div id="ui"></div>
<script type="module">
import '/src/three/styles3d.ts';
import '/src/three/core/hud3d.css';
import '/src/ui/packsCards.css';
import '/src/three/game/progress3d.css';
import '/src/three/game/shop3d.css';
import { createPanels } from '/src/ui/panels.ts';
import { createShopHubPanel } from '/src/ui/shopHubPanel.ts';
import { applyRankColors } from '/src/ui/rank.ts';
import { installFamilyIcons } from '/src/three/core/familyIcons.ts';
import { el } from '/src/ui/dom.ts';
const q = new URLSearchParams(location.search);
const ui = document.getElementById('ui');
document.documentElement.dataset.size = innerWidth < 700 ? 'phone' : 'desktop';
applyRankColors(ui);
installFamilyIcons();
const top = el('div', 'mock-top', 'top bar (mock)'); ui.append(top, el('div', 'mock-hotbar'));
const pill = el('div', 'hud3d-gems'); pill.append(el('span', 'hud3d-pill-n', '185')); ui.append(pill);
const log = [];
const hooks = { buyItem: (id) => log.push('item ' + id), buyStyle: (k, id) => log.push('style ' + k + ':' + id), buySeeds: (s) => log.push('seeds ' + s), buyBlock: (b) => log.push('block ' + b), buyHat: (h) => log.push('hat ' + h), openPack: (p) => log.push('pack ' + p.id) };
const packsOnly = q.get('packsonly') === '1';
const panels = createPanels();
const hub = createShopHubPanel(ui, hooks, {
  packsOnly,
  find: (t) => t.trim() === '' ? [] : [{ kind: 'furniture', id: 'chair', name: 'Chair', sign: 'Plank & Peg', seller: 'Odo' }],
  goSquare: () => log.push('square'),
  season: () => q.get('season') ? { id: 'midwinter', name: 'Midwinter' } : null,
  openEvent: (id) => log.push('event ' + id),
});
hub.el.classList.add('shop3d');
if (packsOnly) hub.el.querySelector('.panel-title').textContent = 'Packs';
panels.add('catalog', hub.el);
const room = { id: 2, kind: 'shop', level: 1, shape: 'square_shop', w: 10, h: 8, floorStyle: 'bare', wallStyle: 'bare' };
hub.refresh(185, ['floor:wood_planks'], room, { gems: 185, unlocked: ['straw_hat'], spares: {}, owned: { chair: 3, bar_stool: 2, turnip_seed: 5 } });
panels.show('catalog');
window.__log = log;
document.documentElement.dataset.ready = '1';
</script></body></html>`;

const exe = process.env.PW_CHROMIUM ?? (() => {
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '/opt/pw-browsers';
  if (!existsSync(root)) return undefined;
  const dir = readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort().pop();
  const p = dir ? resolve(root, dir, 'chrome-linux64/chrome') : '';
  return p && existsSync(p) ? p : undefined;
})();

// Each scene: the query, then the clicks (by visible name) a player would make from the hub's first page.
const tile = (name) => `.hub-tile:has(.hub-name:text-is("${name}"))`;
const card = (name) => `.hub-card:has(.shop-card-name:text-is("${name}"))`;
const scenes = [
  ['hub', '', []],
  ['hub-season', '?season=midwinter', []],
  ['sub-furniture', '', [tile('Furniture')]],
  ['items-seats', '', [tile('Furniture'), tile('Seats and beds')]],
  ['info-chair', '', [tile('Furniture'), tile('Seats and beds'), card('Wooden chair')]],
  ['info-poor', '', [tile('Furniture'), tile('Bar and kitchen'), card('Stove')]],
  ['info-style-owned', '', [tile('Floors and walls'), card('Wood planks')]],
  ['packs', '', [tile('Packs')]],
  ['pack-odds', '', [tile('Packs'), tile('Basic Seeds Pack')]],
  ['earn', '', [tile('Ways to earn coins')]],
  ['search', '', ['type:table']],
  ['packsonly-hub', '?packsonly=1', []],
];

const vite = spawn('npx', ['vite', 'client', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
let bad = 0;
try {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`http://localhost:${port}/three.html`)).ok) break; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  const browser = await chromium.launch({ executablePath: exe });
  for (const [name, w, h] of [['360', 360, 780], ['1280', 1280, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: w < 700, reducedMotion: 'no-preference' });
    for (const [scene, query, steps] of scenes) {
      const p = await ctx.newPage();
      const errors = [];
      p.on('pageerror', (e) => errors.push(String(e)));
      p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|vite/i.test(m.text())) errors.push(m.text()); });
      await p.route('**/__hub.html*', (r) => r.fulfill({ contentType: 'text/html', body: page() }));
      await p.addInitScript(() => { sessionStorage.clear(); localStorage.clear(); });
      await p.goto(`http://localhost:${port}/__hub.html${query}`);
      await p.waitForSelector('html[data-ready]');
      for (const s of steps) {
        if (s.startsWith('type:')) await p.fill('.hub-search-input', s.slice(5));
        else await p.click(s);
      }
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(700); // past the slide and the picture loads
      // Layout facts: nothing leaves the screen, every target is 44 px, the bar and the grid do not overlap.
      const facts = await p.evaluate(() => {
        const box = (n) => { const r = n.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };
        const all = (s) => [...document.querySelectorAll(s)];
        const small = all('.hub-tile, .hub-card, .hub-back, .hub-info-acts .btn, .hub-path-step, .hub-corner, .panel-close').map((n) => [n.className.split(' ')[0] === 'btn' ? n.textContent : n.className.split(' ').slice(0, 2).join('.'), ...box(n)]).filter((b) => b[3] < 44 || b[4] < 44);
        const frame = document.querySelector('.catalog-panel .panel-frame');
        const cut = all('.hub-name, .hub-info-name, .hub-info-line, .shop-card-name').filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent);
        return { panel: box(frame), cols: document.querySelector('.hub-grid, .hub-cards')?.dataset.cols, tiles: all('.hub-tile').length, cards: all('.hub-card').length, bar: box(document.querySelector('.hub-info')), small, cut, over: document.documentElement.scrollWidth > innerWidth, broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length, log: window.__log };
      });
      if (errors.length > 0 || facts.small.length > 0 || facts.over || facts.broken > 0) bad += 1;
      console.log(name, scene, JSON.stringify(facts), errors.join(' | '));
      await p.screenshot({ path: `${out}/shop-hub-${scene}-${name}${tag}.png` });
      await p.close();
    }
    await ctx.close();
  }
  // Keys and memory, once: Escape walks back one step at a time; Buy runs the hook; the last category is kept for the session.
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.route('**/__hub.html*', (r) => r.fulfill({ contentType: 'text/html', body: page() }));
  await p.goto(`http://localhost:${port}/__hub.html`);
  await p.waitForSelector('html[data-ready]');
  await p.click(tile('Furniture')); await p.click(tile('Seats and beds')); await p.click(card('Wooden chair'));
  await p.click('.hub-info-act');
  const bought = await p.evaluate(() => window.__log);
  const where = () => p.evaluate(() => [document.querySelector('.hub-path')?.getAttribute('aria-label') ?? 'hub', document.querySelector('.hub-card.on') ? 'picked' : '-', document.querySelector('.catalog-panel').hidden ? 'closed' : 'open', getComputedStyle(document.querySelector('.tile-hub > *')).animationName].join(' / '));
  const trail = [await where()];
  await p.reload(); await p.waitForSelector('html[data-ready]');
  trail.push('reload: ' + await where());
  for (let i = 0; i < 3; i++) { await p.keyboard.press('Escape'); trail.push(await where()); }
  console.log('keys', JSON.stringify(trail), JSON.stringify(bought));
  await browser.close();
} finally {
  vite.kill();
}
if (bad > 0) { console.error(`${bad} scene(s) with problems`); process.exitCode = 1; }
