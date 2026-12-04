// UI FIX 4 DEC: static lane check of the top-left stack and the toasts with the REAL style sheets, no game boot (MOCK pages, not the game):
// the realm Quest chip against the guide chip (TESTER 4 DEC NIGHT #4), the Midwinter toast at 360 (#5), and the PWA 'New version' chip
// against the guide chip and a toast under the top bar. The quest card and the toast are built by the real ui/hintBox.ts and ui/toast.ts;
// the top bar, the guide chip and the PWA chip are the same markup as the game code (keep in step).
// Usage: node e2e/tools/ui-fix-4dec.mjs [outdir] [tag]   (PW_CHROMIUM = chromium path). Prints the boxes and every overlap it finds.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const out = process.argv[2] ?? 'docs/art-sheets';
const tag = process.argv[3] ? `-${process.argv[3]}` : '';
const port = 5392;

const page = (scene) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>html,body{margin:0;height:100%;overflow:hidden}body{background:linear-gradient(180deg,#8fd3ff 0%,#63c74d 46%,#3e8948 100%)}
.mock-pill{position:absolute;right:8px;top:6px;height:44px;width:150px;border-radius:22px;background:rgba(24,20,37,.72);color:#ead4aa;font:12px sans-serif;display:flex;align-items:center;justify-content:center}
.mock-hotbar{position:absolute;left:50%;bottom:8px;width:276px;height:48px;margin-left:-138px;border-radius:8px;background:rgba(24,20,37,.72)}</style></head>
<body><div id="ui"></div>
<script type="module">
import '/src/three/styles3d.ts';
import '/src/three/core/hud3d.css';
import '/src/three/core/toastLane3d.css';
import '/src/three/game/guideCard3d.css';
import '/src/three/game/progress3d.css';
import '/src/three/realm/realm3d.css';
import '/src/pwa/pwa.css';
import { HINTS } from '/@id/@pixel-hotel/shared';
import { el } from '/src/ui/dom.ts';
import { createHintBox } from '/src/ui/hintBox.ts';
import { createToast } from '/src/ui/toast.ts';
const scene = ${JSON.stringify(scene)};
const has = (w) => scene.split('+').includes(w);
const ui = document.getElementById('ui');
const size = innerWidth <= 680 ? 'phone' : 'desktop';
document.documentElement.dataset.size = size; ui.dataset.size = size;
ui.style.setProperty('--bar-h', '56px');
const add = (p, tagName, cls, text) => { const n = el(tagName, cls, text); p.append(n); return n; };
// The top bar: the player chip on the left (the real classes), the sign + gem pill + Menu as one mock block on the right.
const info = add(ui, 'div', 'hud3d hud3d-info');
add(info, 'button', 'hud3d-chip');
add(ui, 'div', 'mock-pill', 'OPEN / gems / Menu (mock)');
add(ui, 'div', 'mock-hotbar');
if (has('realm')) document.body.classList.add('in-realm3d');
if (has('guide')) {
  // The folded guide chip (guideCard3d.ts). 'nolane' = the known moment where --ft-bottom reads 0px while it shows.
  ui.classList.add('g2-on');
  const g = add(ui, 'div', 'g2 ui-panel');
  add(g, 'button', 'g2-btn');
  const m = add(g, 'div', 'g2-main');
  const h = add(m, 'div', 'g2-head');
  add(h, 'span', 'g2-text', 'Pinch with two fingers to zoom');
  add(h, 'span', 'g2-pct', '0%');
  add(add(m, 'span', 'g2-bar'), 'i').style.width = '0%';
  if (has('open')) { g.classList.add('open'); const more = add(g, 'div', 'g2-more'); add(more, 'div', 'g2-hint', 'Two fingers on the screen, then move them apart.'); const row = add(more, 'div', 'g2-row'); add(row, 'button', 'btn', 'Hint'); add(row, 'button', 'btn', 'Skip'); }
  ui.style.setProperty('--ft-bottom', has('nolane') ? '0px' : (g.offsetTop + g.offsetHeight + 6) + 'px');
}
if (has('quest')) { const hint = createHintBox(ui, info); hint.set(HINTS[0]); if (has('seal')) hint.setCompact(true); }
if (has('pwa')) {
  const chip = add(ui, 'div', 'pwa-update ui-panel');
  chip.setAttribute('role', 'status');
  add(chip, 'span', 'pwa-update-text', 'New version');
  add(chip, 'button', 'btn small pwa-update-go', 'Reload').type = 'button';
  add(chip, 'button', 'btn small pwa-update-later', 'Later').type = 'button';
}
if (has('toast')) createToast(ui)('Midwinter Lights is on: warm drinks, lanterns and the event card in the Menu.');
if (has('short')) createToast(ui)('Tap is empty');
if (has('top')) ui.querySelector('.toast')?.classList.add('toast-top'); // the toast that moved up, clear of the avatar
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
let bad = 0;
try {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`http://localhost:${port}/three.html`)).ok) break; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  const browser = await chromium.launch({ executablePath: exe });
  const scenes = ['realm+guide+quest', 'realm+guide+nolane+quest', 'realm+guide+nolane+quest+seal', 'realm+guide+open+quest', 'guide+nolane+quest', 'guide+toast', 'realm+guide+toast', 'guide+pwa+toast', 'guide+nolane+pwa+short', 'pwa+toast', 'realm+guide+pwa+quest', 'realm+pwa+quest', 'pwa+quest', 'guide+nolane+pwa+quest', 'pwa+toast+top', 'guide+pwa+toast+top', 'guide+nolane+pwa+short+top'];
  for (const [name, w, h] of [['360', 360, 780], ['412', 412, 915], ['800', 800, 700], ['1280', 1280, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: w < 700, reducedMotion: 'no-preference' });
    for (const scene of scenes) {
      const p = await ctx.newPage();
      const errors = [];
      p.on('pageerror', (e) => errors.push(String(e)));
      await p.route('**/__fix.html*', (r) => r.fulfill({ contentType: 'text/html', body: page(scene) }));
      await p.goto(`http://localhost:${port}/__fix.html`);
      p.on('console', (m) => { if (m.type() === 'error' && !/websocket|WebSocket|Vite server/.test(m.text())) errors.push(m.text()); });
      try { await p.waitForSelector('html[data-ready]', { state: 'attached', timeout: 20000 }); } catch (e) { console.log(name, scene, 'NOT READY', errors.join(' | ')); throw e; }
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(900); // past the pop-in
      const facts = await p.evaluate(() => {
        const one = (s) => { const n = document.querySelector(s); if (!n || n.hidden || getComputedStyle(n).display === 'none' || getComputedStyle(n).visibility === 'hidden') return null; const r = n.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
        const boxes = { chip: one('.hud3d-chip'), pill: one('.mock-pill'), guide: one('.g2'), quest: one('.quest-card'), pwa: one('.pwa-update'), toast: one('.toast'), hotbar: one('.mock-hotbar') };
        const hit = (a, b) => a && b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
        const names = Object.keys(boxes);
        const overlaps = [];
        for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (hit(boxes[names[i]], boxes[names[j]])) overlaps.push(names[i] + ' x ' + names[j]);
        for (const k of names) { const b = boxes[k]; if (b && (b[0] < 0 || b[2] > innerWidth)) overlaps.push(k + ' off screen'); }
        const t = document.querySelector('.toast-text');
        const cut = t ? t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1 : false;
        if (cut) overlaps.push('toast text cut');
        return { boxes, overlaps };
      });
      bad += facts.overlaps.length;
      console.log(name, scene, facts.overlaps.length ? 'OVERLAP ' + facts.overlaps.join(', ') : 'clear', JSON.stringify(facts.boxes), errors.join(' | '));
      await p.screenshot({ path: `${out}/ui-fix-4dec-${scene.replaceAll('+', '-')}-${name}${tag}.png`, clip: { x: 0, y: 0, width: w, height: Math.min(h, w < 700 ? h : 420) } });
      await p.close();
    }
    await ctx.close();
  }
  await browser.close();
} finally {
  vite.kill();
}
console.log(bad === 0 ? 'ALL CLEAR' : `${bad} problems`);
