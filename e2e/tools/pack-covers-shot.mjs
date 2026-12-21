// PACK COVERS R2 (artist 4 Dec, owner: the pack pictures are messed up): renders every place a pack cover shows with the REAL hub
// panel code (stub hooks, no game boot, same mock page as shop-hub-4dec.mjs): the Catalog hub (Packs tile), the Packs page, each pack's
// own page (cover + odds), the buy question and the opening pop, at 360x780 and 412x915 (dpr 2). Writes PNGs + layout facts
// (cover box, natural size, scale, aspect kept, overlap of the cover with any text box).
// Usage: node e2e/tools/pack-covers-shot.mjs [outdir] [tag]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const out = process.argv[2] ?? 'docs/art-sheets/pack-covers';
const tag = process.argv[3] ? `-${process.argv[3]}` : '';
const port = 5397;
mkdirSync(out, { recursive: true });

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
import { confirmBuy } from '/src/ui/confirmBuy.ts';
import { playPackPop } from '/src/ui/packPop.ts';
import { packCoverUrl } from '/src/ui/shopArt.ts';
window.__confirm = (id) => confirmBuy(ui, { name: 'Rare Clothes Pack', detail: 'Gives 3 things. The odds are on the card. Duplicates are possible: extra clothes are kept as spares.', price: 225, image: packCoverUrl(id), cls: 'buy-sheet buy-sheet-pack', gold: 185, currency: 'gems', title: 'Open this pack?', yes: 'Open' });
window.__pop = (id) => { playPackPop(ui, packCoverUrl(id), 'legendary'); };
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

const tile = (name) => `.hub-tile:has(.hub-name:text-is("${name}"))`;
const scenes = [
  ['hub', '', []],
  ['hub-season', '?season=midwinter', []],
  ['packs', '', [tile('Packs')]],
  ['pack-random_blocks', '', [tile('Packs'), tile('Common Blocks')]],
  ['pack-basic_seeds', '', [tile('Packs'), tile('Common Seeds')]],
  ['pack-common_clothes', '', [tile('Packs'), tile('Common Clothes')]],
  ['pack-rare_clothes', '', [tile('Packs'), tile('Rare Clothes')]],
  ['packsonly', '?packsonly=1', []],
  ['confirm', '', ['eval:__confirm("rare_clothes")']],
  ['pop', '', ['eval:__pop("rare_clothes")']],
];

const vite = spawn('npx', ['vite', 'client', '--port', String(port), '--strictPort'], { stdio: 'ignore', shell: true });
try {
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(`http://localhost:${port}/three.html`)).ok) break; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  const browser = await chromium.launch();
  for (const [w, h] of [[360, 780], [412, 915]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true });
    for (const [scene, query, steps] of scenes.filter(([n]) => !process.env.SCENES || process.env.SCENES.split(",").includes(n))) {
      const p = await ctx.newPage();
      const errors = [];
      p.on('pageerror', (e) => errors.push(String(e)));
      await p.route('**/__hub.html*', (r) => r.fulfill({ contentType: 'text/html', body: page() }));
      await p.addInitScript(() => { sessionStorage.clear(); localStorage.clear(); });
      await p.goto(`http://localhost:${port}/__hub.html${query}`);
      await p.waitForSelector('html[data-ready]');
      for (const s of steps) {
        if (s.startsWith('eval:')) await p.evaluate(`void ${s.slice(5)}`); // confirmBuy waits for an answer: never await it
        else await p.click(s);
      }
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(scene === 'pop' ? 250 : 700);
      const facts = await p.evaluate(() => {
        const box = (n) => n.getBoundingClientRect();
        const covers = [...document.images].filter((i) => /pack_/.test(i.src) && box(i).width > 0);
        const texts = [...document.querySelectorAll('.hub-name, .hub-sub, .catalog-name, .price-tag, .pack-odds-label, .pack-inside, .confirm-title, .hub-info-name, .hub-info-line, .pack-chip, button')].filter((t) => box(t).width > 0);
        const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        return covers.map((i) => {
          const r = box(i);
          const over = texts.filter((t) => !t.contains(i) && hit(r, box(t))).map((t) => (t.textContent ?? '').trim().slice(0, 18));
          return { id: (i.src.match(/pack_([a-z_]+?)[.-]/) ?? [])[1], css: [Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10], natural: [i.naturalWidth, i.naturalHeight], scale: Math.round((r.width / i.naturalWidth) * 1000) / 1000, aspect: Math.round((r.width / r.height) / (i.naturalWidth / i.naturalHeight) * 1000) / 1000, render: getComputedStyle(i).imageRendering, over };
        });
      });
      console.log(w, scene, JSON.stringify(facts), errors.join(' | '));
      await p.screenshot({ path: `${out}/${scene}-${w}${tag}.png` });
      await p.close();
    }
    await ctx.close();
  }
  await browser.close();
} finally {
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(vite.pid), '/T', '/F'], { stdio: 'ignore' });
  else vite.kill();
}
