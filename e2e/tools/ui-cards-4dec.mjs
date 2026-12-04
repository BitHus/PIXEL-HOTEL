// UI CARDS 4 DEC: static look check of four small surfaces with the REAL style sheets, no game boot:
// the deed card, the landmark tap card, the bag info strip with its chain line, and the Bard's Beat panel + Menu row.
// It starts the Vite dev server, serves one made-up page that imports the sheets and builds the same markup as the game code,
// and writes PNGs at 360x780 and 1280x800. Usage: node e2e/tools/ui-cards-4dec.mjs [outdir] [tag]   (PW_CHROMIUM = chromium path)
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const out = process.argv[2] ?? 'docs/art-sheets';
const tag = process.argv[3] ? `-${process.argv[3]}` : '';
const port = 5391;

const page = (scene, reduced) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>html,body{margin:0;height:100%;overflow:hidden}body{background:linear-gradient(180deg,#8fd3ff 0%,#63c74d 46%,#3e8948 100%)}
.mock-top{position:absolute;left:8px;right:8px;top:4px;height:44px;border-radius:22px;background:rgba(24,20,37,.72);color:#ead4aa;font:13px sans-serif;display:flex;align-items:center;justify-content:center}
.mock-hotbar{position:absolute;left:50%;bottom:8px;width:276px;height:48px;margin-left:-138px;border-radius:8px;background:rgba(24,20,37,.72)}
.mock-land{position:absolute;width:12px;height:12px;margin:-6px;border-radius:6px;background:#e43b44;box-shadow:0 0 0 2px #181425}</style></head>
<body><div id="ui"></div>
<script type="module">
import '/src/three/styles3d.ts';
import '/src/three/core/hud3d.css';
import '/src/three/game/guideCard3d.css';
import '/src/three/game/inventoryDrawer3d.css';
import '/src/three/game/progress3d.css';
import '/src/three/game/deedCard3d.css';
import '/src/three/realm/realmLandmarks3d.css';
import '/src/three/tavern/bardBeat3d.css';
import { panelShell } from '/src/ui/panelShell.ts';
import { el } from '/src/ui/dom.ts';
const scene = ${JSON.stringify(scene)};
const ui = document.getElementById('ui');
const add = (p, tagName, cls, text) => { const n = el(tagName, cls, text); p.append(n); return n; };
add(ui, 'div', 'mock-top', 'top bar (mock)');
add(ui, 'div', 'mock-hotbar');
const guide = () => {
  ui.classList.add('g2-on');
  const g = add(ui, 'div', 'g2 ui-panel');
  add(g, 'button', 'g2-btn');
  const m = add(g, 'div', 'g2-main');
  const h = add(m, 'div', 'g2-head');
  add(h, 'span', 'g2-text', 'Walk onto your own land');
  add(h, 'span', 'g2-pct', '12%');
  add(add(m, 'span', 'g2-bar'), 'i').style.width = '12%';
};
const deed = (title, line) => {
  const box = add(ui, 'div', 'ui-panel deed3d deed3d-on');
  box.setAttribute('role', 'status');
  add(box, 'div', 'deed3d-title', title);
  add(box, 'div', 'deed3d-line', line);
};
const landmark = (x, y, found, title, line, status) => {
  add(ui, 'div', 'mock-land').style.cssText = 'left:' + x + 'px;top:' + (y + 14) + 'px';
  const card = add(ui, 'div', 'rl3d-landmark ui-panel' + (found ? ' found' : ''));
  card.setAttribute('role', 'dialog');
  const head = add(card, 'div', 'rl3d-landmark-head');
  add(head, 'h2', 'rl3d-landmark-title plate', title);
  add(head, 'button', 'btn rl3d-landmark-close', 'Close').type = 'button';
  add(card, 'p', 'rl3d-landmark-line', line);
  add(card, 'p', 'rl3d-landmark-status', status);
  const w = card.offsetWidth, ht = card.offsetHeight;
  card.style.left = Math.round(Math.min(Math.max(x, w / 2 + 8), innerWidth - w / 2 - 8)) + 'px';
  card.style.top = Math.round(Math.max(y, ht + 56)) + 'px';
};
const chain = (p, text) => {
  // The same markup as inventoryDrawer3d.ts chainEl (keep in step).
  const next = add(p, 'span', 'inv3d-info-next');
  next.setAttribute('aria-label', text);
  const m = /^([^:]+:)\\s*(.*)$/.exec(text);
  if (m) add(next, 'span', 'inv3d-next-label', m[1]);
  for (const s of (m ? m[2] : text).split(' -> ')) add(next, 'span', 'inv3d-next-step', s);
};
const strip = (p, name, sub, nextText, acts) => {
  const info = add(p, 'div', 'inv3d-info');
  const icon = add(info, 'img', 'inv3d-info-icon');
  icon.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect x="6" y="8" width="20" height="18" rx="6" fill="#e4a672"/></svg>');
  const words = add(info, 'span', 'inv3d-info-words');
  add(words, 'span', 'rarity-name rank-common', name);
  add(words, 'span', 'inv3d-info-sub', sub);
  const a = add(info, 'span', 'inv3d-acts');
  acts.forEach((t, i) => { add(a, 'button', 'btn small inv3d-act' + (i === 0 && t === 'Hold' ? ' primary' : ''), t).type = 'button'; });
  if (nextText) chain(info, nextText);
};
if (scene === 'deed') { guide(); deed('This land is yours', 'Build, plant and dig here. Nobody else can change it.'); }
if (scene === 'deed-plain') deed('This land is yours', 'Build, plant and dig here. Nobody else can change it.');
if (scene === 'landmark') {
  landmark(innerWidth * 0.3, 300, true, 'The old well', 'Travellers drank here long before the tavern stood.', 'Found');
  landmark(innerWidth * 0.82, 560, false, 'The standing stones', 'Nine stones in a ring. The runes glow faintly at night.', 'Walk up to it to find it. Look north-east of the gate.');
}
if (scene === 'bag') {
  const sheet = add(ui, 'div', 'ui-panel inv3d');
  sheet.style.cssText = 'position:absolute;left:50%;bottom:64px;transform:translateX(-50%);display:flex;flex-direction:column;gap:6px;padding:8px;box-sizing:border-box;width:min(560px,100vw);height:auto;visibility:visible';
  strip(sheet, 'Turnip', 'x12, worth 2 gems each', 'Next: Root ale at the barrel -> the taps -> thirsty guests', ['Hold', 'Hotbar', '\\u2661 Keep', 'Card', 'Drop']);
  strip(sheet, 'Copper ore', 'x9, worth 4 gems each', 'Next: Copper bar at the forge -> Copper sword', ['\\u2661 Keep', 'Card', 'Drop']);
  strip(sheet, 'Wood', 'x4, worth 1 gems each', 'Next: The workshop', ['Hotbar', '\\u2661 Keep']);
  strip(sheet, 'Slime gel', 'x3, worth 3 gems each', '', ['\\u2661 Keep']);
}
if (scene === 'bard' || scene === 'bard-row') {
  if (scene === 'bard-row') {
    const menu = panelShell(ui, 'bar-menu-panel', 'Tavern');
    add(menu.body, 'div', 'catalog-sub', 'Tavern fun');
    const row = add(menu.body, 'div', 'bard-row');
    add(row, 'button', 'btn small', "Play Bard's Beat").type = 'button';
    add(row, 'span', 'catalog-sub bard-row-line', 'Best streak 14. A calm tune, one tap on the beat.');
    add(menu.body, 'div', 'catalog-list');
    menu.el.classList.add('open');
    menu.el.hidden = false;
  } else {
    const shell = panelShell(ui, 'bard-panel', "Bard's Beat");
    add(shell.body, 'div', 'catalog-sub mug-chalk', 'Best streak 14');
    const picker = add(shell.body, 'div', 'bard-tunes');
    ['Hearth Reel', 'Slow Lantern', 'Barrel Jig'].forEach((n, i) => { const b = add(picker, 'button', 'btn small bard-tune', n); b.type = 'button'; b.setAttribute('aria-pressed', String(i === 0)); });
    const c = add(shell.body, 'canvas', 'bard-lane'); c.width = 280; c.height = 120;
    const g = c.getContext('2d'); g.fillStyle = '#181425'; g.fillRect(0, 0, 280, 120); g.fillStyle = '#262b44'; for (let i = 0; i < 4; i++) g.fillRect(0, 30 + i * 20, 280, 1);
    g.strokeStyle = '#ead4aa'; g.lineWidth = 2; g.beginPath(); g.arc(46, 60, 13, 0, 7); g.stroke(); g.fillStyle = '#feae34'; for (const x of [110, 170, 240]) g.fillRect(x - 6, 54, 12, 12);
    const stats = add(shell.body, 'div', 'bard-stats');
    add(stats, 'span', 'bard-streak hot', 'Streak 5');
    add(stats, 'span', 'bard-score', 'Score 640');
    const pad = add(shell.body, 'button', 'bard-pad j-perfect', 'Tap on the beat'); pad.type = 'button';
    add(shell.body, 'div', 'catalog-sub bard-note', 'Tap when a note reaches the ring. Each tap plays the note.');
    for (const t of ['Listen', 'Restart', 'Close']) add(shell.strip, 'button', 'btn', t).type = 'button';
    shell.el.classList.add('open');
    shell.el.hidden = false;
    if (location.hash === '#focus') pad.focus({ focusVisible: true });
  }
}
document.documentElement.dataset.ready = '1';
</script></body></html>`;

const exe = process.env.PW_CHROMIUM ?? (() => {
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '/opt/pw-browsers';
  if (!existsSync(root)) return undefined;
  const dir = readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort().pop();
  const p = dir ? resolve(root, dir, 'chrome-linux64/chrome') : '';
  return p && existsSync(p) ? p : undefined;
})();

const vite = spawn('npx', ['vite', 'client', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
try {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`http://localhost:${port}/three.html`)).ok) break; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  const browser = await chromium.launch({ executablePath: exe });
  const scenes = ['deed', 'deed-plain', 'landmark', 'bag', 'bard', 'bard-row'];
  for (const [name, w, h] of [['360', 360, 780], ['1280', 1280, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: w < 700, reducedMotion: 'no-preference' });
    for (const scene of scenes) {
      const p = await ctx.newPage();
      const errors = [];
      p.on('pageerror', (e) => errors.push(String(e)));
      await p.route('**/__cards.html*', (r) => r.fulfill({ contentType: 'text/html', body: page(scene) }));
      await p.goto(`http://localhost:${port}/__cards.html${scene === 'bard' ? '#focus' : ''}`);
      await p.waitForSelector('html[data-ready]');
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(1300); // past the fades
      // Layout facts for the report: boxes that must not overlap or leave the screen.
      const facts = await p.evaluate(() => {
        const box = (s) => [...document.querySelectorAll(s)].map((n) => { const r = n.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; });
        return { deed: box('.deed3d'), guide: box('.g2'), land: box('.rl3d-landmark'), close: box('.rl3d-landmark-close'), next: box('.inv3d-info-next'), acts: box('.inv3d-act'), pad: box('.bard-pad'), tunes: box('.bard-tune'), panel: box('.panel-frame'), over: document.documentElement.scrollWidth > innerWidth };
      });
      console.log(name, scene, JSON.stringify(facts), errors.join(' | '));
      await p.screenshot({ path: `${out}/ui-cards-4dec-${scene}-${name}${tag}.png` });
      await p.close();
    }
    await ctx.close();
  }
  await browser.close();
} finally {
  vite.kill();
}
