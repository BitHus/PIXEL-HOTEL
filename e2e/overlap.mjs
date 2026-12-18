// NO CLUTTER CHECK (ui 18 Dec, owner: "buttons over texts, toasts over buttons, menus over toasts, toasts over menus").
// Opens the main screens of the 3D game at 412x915, 360x780 and 1280x720 and FAILS (exit 1) when, on any of them:
//  - a visible button / input is partly covered by another button, a panel, a menu or a card (fully hidden behind an
//    open panel is fine: that is layering, not clutter), or two visible buttons overlap each other;
//  - a toast's text box overlaps any visible button, panel, menu or card.
// Run: start the dev server (cd client && npx vite --port 5488), then
//   node e2e/overlap.mjs [baseUrl=http://127.0.0.1:5488] [outDir=test-results/overlap] [--report] [--only=412x915]
// --report prints the findings but exits 0. Shots: <outDir>/<w>x<h>-<scene>.png. The contract it checks: docs/NOTES.md NO CLUTTER LAYERS.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith('--'));
const pos = args.filter((a) => !a.startsWith('--'));
const base = pos[0] ?? 'http://127.0.0.1:5488';
const out = pos[1] ?? 'test-results/overlap';
const reportOnly = flags.includes('--report');
const only = flags.find((f) => f.startsWith('--only='))?.slice(7);
// Passes: 'new' = a fresh game in the tutorial (what a newcomer sees), 'open' = ?stage=0 (every place and button open).
const passes = (flags.find((f) => f.startsWith('--pass='))?.slice(7) ?? 'new,open').split(',');
mkdirSync(out, { recursive: true });

const SIZES = [
  { w: 412, h: 915, touch: true },
  { w: 360, h: 780, touch: true },
  { w: 1280, h: 720, touch: false },
].filter((s) => !only || only === `${s.w}x${s.h}`);

const LONG = 'Your stove finished a batch of roasted turnip: tap the stove to collect it.';

/** In the page: every visible clutter problem as a list of strings. */
function findClutter() {
  const ui = document.querySelector('#ui') ?? document.body;
  const vw = innerWidth;
  const vh = innerHeight;
  const name = (e) => {
    const l = e.getAttribute('aria-label') || e.getAttribute('title') || (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24);
    const c = typeof e.className === 'string' ? e.className.split(/\s+/).filter(Boolean).slice(0, 2).join('.') : '';
    const r = e.getBoundingClientRect();
    return `${e.tagName.toLowerCase()}${c ? `.${c}` : ''}"${l}"@${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)}x${Math.round(r.height)}`;
  };
  const shown = (e) => {
    if (!e.isConnected) return false;
    if (e.checkVisibility && !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    // A faded layer (opacity under 0.15 anywhere up the tree) counts as gone.
    let o = 1;
    for (let p = e; p && p !== document.documentElement; p = p.parentElement) o *= +getComputedStyle(p).opacity;
    return o >= 0.15;
  };
  // The part of e's box that can be seen: clipped by every scrolling / clipping ancestor and the viewport.
  const clipRect = (e) => {
    const r = e.getBoundingClientRect();
    let x0 = Math.max(0, r.left), y0 = Math.max(0, r.top), x1 = Math.min(vw, r.right), y1 = Math.min(vh, r.bottom);
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') {
        const q = p.getBoundingClientRect();
        x0 = Math.max(x0, q.left); y0 = Math.max(y0, q.top); x1 = Math.min(x1, q.right); y1 = Math.min(y1, q.bottom);
      }
      if (s.position === 'fixed') break;
    }
    return x1 - x0 >= 6 && y1 - y0 >= 6 ? { x0, y0, x1, y1 } : null;
  };
  const inter = (a, b) => {
    const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
    const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    return w > 3 && h > 3 ? w * h : 0;
  };
  const related = (a, b) => a === b || a.contains(b) || b.contains(a);
  // Surfaces: open panels, menus, cards and drawers (things that cover the game with their own box).
  const SURF = '.panel:not([hidden]) > .panel-frame, .gm3d-pop, .gm3d-menu, .ui-panel:not(.panel):not(.toast), .inv3d, .ch3d:not([hidden]), .welcome-back, .letter-card, .pc3d-card';
  const surfaces = [...ui.querySelectorAll(SURF)].filter(shown).map((e) => ({ e, r: clipRect(e) })).filter((s) => s.r);
  const BTN = 'button, [role="button"], input:not([type="hidden"]), select, a[href]';
  const btns = [...ui.querySelectorAll(BTN)]
    .filter((e) => !e.disabled || true)
    .filter(shown)
    .filter((e) => getComputedStyle(e).pointerEvents !== 'none')
    .map((e) => ({ e, r: clipRect(e) }))
    .filter((b) => b.r);
  // Only the outermost button counts (a button inside a button-like card is part of it).
  const top = btns.filter((b) => !btns.some((o) => o !== b && o.e.contains(b.e) && o.e.matches('button, [role="button"]')));
  const owner = (hit) => {
    if (!hit) return null;
    for (const b of top) if (b.e === hit || b.e.contains(hit)) return b;
    for (const s of surfaces) if (s.e === hit || s.e.contains(hit)) return s;
    return null;
  };
  const issues = [];
  const onTop = new Set();
  const dimmed = []; // buttons under a modal's see-through shade: background, but a toast still keeps off them
  for (const b of top) {
    const { x0, y0, x1, y1 } = b.r;
    const pts = [[(x0 + x1) / 2, (y0 + y1) / 2], [x0 + 3, y0 + 3], [x1 - 3, y0 + 3], [x0 + 3, y1 - 3], [x1 - 3, y1 - 3]];
    let mine = 0;
    let dimHits = 0;
    const covers = new Set();
    for (const [x, y] of pts) {
      const hit = document.elementFromPoint(x, y);
      if (hit && (hit === b.e || b.e.contains(hit))) { mine++; continue; }
      const o = owner(hit);
      if (o && !related(o.e, b.e)) covers.add(o);
      else if (!o) dimHits++; // under a see-through shade (the Menu's dim) a button still shows, dimmed
    }
    if (mine > 0) onTop.add(b);
    else if (dimHits > 0) dimmed.push(b);
    if (mine > 0 && covers.size) for (const o of covers) issues.push(`COVERED ${name(b.e)} partly under ${name(o.e)}`);
  }
  const vis = [...onTop];
  for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
    const a = vis[i], b = vis[j];
    if (related(a.e, b.e)) continue;
    if (inter(a.r, b.r) > 24) issues.push(`BUTTONS ${name(a.e)} x ${name(b.e)}`);
  }
  // Toasts: the text box never overlaps a button, panel, menu or card.
  for (const t of [...ui.querySelectorAll('.toast')].filter(shown)) {
    const tr = clipRect(t);
    if (!tr) continue;
    for (const b of [...vis, ...dimmed]) if (!t.contains(b.e) && inter(tr, b.r) > 0) issues.push(`TOAST over ${name(b.e)}`);
    for (const s of surfaces) if (!related(s.e, t) && inter(tr, s.r) > 0) issues.push(`TOAST x ${name(s.e)}`);
    if (tr.y0 < 0 || tr.y1 > vh || tr.x0 < 0 || tr.x1 > vw) issues.push('TOAST off screen');
  }
  return [...new Set(issues)];
}

async function clickLabel(page, re) {
  return page.evaluate((src) => {
    const r = new RegExp(src, 'i');
    const all = [...document.querySelectorAll('#ui button, #ui [role="button"]')].filter((e) => e.getClientRects().length && r.test(`${e.getAttribute('aria-label') ?? ''} ${e.getAttribute('title') ?? ''} ${e.textContent ?? ''}`.trim()));
    // A visible one first; a faded one (the guide's focus fades the corner stack) is still clicked so its screen can be checked.
    const b = all.find((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) ?? all[0];
    b?.click();
    return !!b;
  }, re.source);
}

const closeAll = async (page) => {
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
  await page.evaluate(() => window.__ph3d?.toast?.clear?.());
  await page.waitForTimeout(400);
};
const toast = (page, action) => page.evaluate(([t, a]) => window.__ph3d?.toast?.(t, a ? { label: 'Collect', run: () => {} } : undefined), [LONG, action]);

// A scene opens something, the check runs, a shot is taken, then everything closes again.
const SCENES = [
  ['hud', async () => {}],
  ['hud-toast', async (p) => toast(p, false)],
  ['hud-toast-action', async (p) => toast(p, true)],
  ['menu', async (p) => clickLabel(p, /^Menu/)],
  ['menu-toast', async (p) => { await clickLabel(p, /^Menu/); await p.waitForTimeout(300); await toast(p, false); }],
  ['bag', async (p) => p.evaluate(() => window.__ph3d?.invDrawer?.open?.())],
  ['bag-toast', async (p) => { await p.evaluate(() => window.__ph3d?.invDrawer?.open?.()); await p.waitForTimeout(400); await toast(p, false); }],
  ['settings-toast', async (p) => { await clickLabel(p, /^Menu/); await p.waitForTimeout(300); const ok = await clickLabel(p, /^Settings/); await p.waitForTimeout(500); await toast(p, true); return ok; }],
  ['catalog', async (p) => clickLabel(p, /^Catalog/)],
  ['catalog-toast', async (p) => { const ok = await clickLabel(p, /^Catalog/); await p.waitForTimeout(600); await toast(p, false); return ok; }],
  ['book-toast', async (p) => { await clickLabel(p, /^Menu/); await p.waitForTimeout(300); const ok = await clickLabel(p, /^Book/); await p.waitForTimeout(600); await toast(p, false); return ok; }],
  ['build', async (p) => clickLabel(p, /^Build/)],
  ['build-toast', async (p) => { const ok = await clickLabel(p, /^Build/); await p.waitForTimeout(500); await toast(p, false); return ok; }],
  ['worlds', async (p) => clickLabel(p, /^Worlds/)],
  ['quests-toast', async (p) => { await clickLabel(p, /^Menu/); await p.waitForTimeout(300); const ok = await clickLabel(p, /^Quests/); await p.waitForTimeout(600); await toast(p, true); return ok; }],
  ['skills', async (p) => { await clickLabel(p, /^Menu/); await p.waitForTimeout(300); return clickLabel(p, /^Skills/); }],
  ['wardrobe', async (p) => { await clickLabel(p, /^Menu/); await p.waitForTimeout(300); return clickLabel(p, /^Wardrobe/); }],
  ['emotes', async (p) => { await clickLabel(p, /^Menu/); await p.waitForTimeout(300); return clickLabel(p, /^Emotes/); }],
];

// The other places ('open' pass only, in this order: each one walks on from the last).
const PLACES = [
  ['square', async (p) => { await p.evaluate(() => window.__ph3d?.places?.square()?.enter()); await p.waitForTimeout(5000); }],
  ['square-toast', async (p) => toast(p, false)],
  ['square-bag', async (p) => p.evaluate(() => window.__ph3d?.invDrawer?.open?.())],
  ['land', async (p) => { await p.evaluate(() => window.__ph3d?.places?.backToTavern?.()); await p.waitForTimeout(4000); await p.evaluate(() => void window.__ph3d?.places?.useDoor('tavern_to_garden')); await p.waitForTimeout(7000); }],
  ['land-toast', async (p) => toast(p, true)],
  ['land-bag-toast', async (p) => { await p.evaluate(() => window.__ph3d?.invDrawer?.open?.()); await p.waitForTimeout(400); await toast(p, false); }],
  ['crypt', async (p) => {
    await p.evaluate(() => window.__ph3d?.places?.backToTavern?.()); await p.waitForTimeout(4000);
    await p.evaluate(() => void window.__ph3d?.crypt?.askEnter()); await p.waitForTimeout(1200);
    await clickLabel(p, /^Enter/); await p.waitForTimeout(4000);
  }],
  ['crypt-toast', async (p) => toast(p, false)],
];

const report = {};
let fails = 0;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const pass of passes) for (const s of SIZES) {
  const tag = `${pass}-${s.w}x${s.h}`;
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, hasTouch: s.touch, isMobile: s.touch });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await page.goto(`${base}/three.html?e2e&notitle${pass === 'open' ? '&stage=0' : ''}`);
  await page.waitForTimeout(6000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (let i = 0; i < 5; i++) {
    const l = page.locator('button:visible').filter({ hasText: /Open my tavern|Next: your room|Thanks|No, I am new|I'm new|New here|Begin/i }).first();
    if (await l.count()) { await l.click(); await page.waitForTimeout(2500); }
  }
  await page.waitForTimeout(5000);
  report[tag] = {};
  for (const [scene, open] of SCENES) {
    await closeAll(page);
    const opened = await open(page);
    // A toast that found no room waits up to TOAST_HOLD_MS (2 s) before it shows: look after that.
    await page.waitForTimeout(scene.includes('toast') ? 2600 : 900);
    if (opened === false) console.log(`${tag} ${scene}: (could not open)`);
    const issues = await page.evaluate(findClutter);
    await page.screenshot({ path: `${out}/${tag}-${scene}.png` });
    report[tag][scene] = issues;
    fails += issues.length;
    console.log(`${tag} ${scene}: ${issues.length ? issues.join(' | ') : 'ok'}`);
  }
  if (pass === 'open') for (const [scene, go] of PLACES) {
    await closeAll(page);
    await go(page);
    await page.waitForTimeout(scene.includes('toast') ? 2600 : 900);
    const issues = await page.evaluate(findClutter);
    await page.screenshot({ path: `${out}/${tag}-${scene}.png` });
    report[tag][scene] = issues;
    fails += issues.length;
    console.log(`${tag} ${scene}: ${issues.length ? issues.join(' | ') : 'ok'}`);
  }
  if (errs.length) console.log(`${tag} page errors:`, errs.slice(0, 3));
  await ctx.close();
}
await browser.close();
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
console.log(fails ? `CLUTTER: ${fails} finding(s), see ${out}/report.json` : 'NO CLUTTER');
process.exit(fails && !reportOnly ? 1 : 0);
