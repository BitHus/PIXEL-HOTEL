// The first minutes as a newcomer on a phone (360x780): reads every line at reading pace, then does what it says. Prints when what happened.
// node e2e/_eerste77.mjs <base url> <out dir>
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const [base, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const cdp = await ctx.newCDPSession(page);
let t0 = Date.now();
const at = () => ((Date.now() - t0) / 1000).toFixed(1);
const log = (...a) => console.log(at().padStart(6), ...a);
let taps = 0;
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
const tap = async (x, y, ms = 60) => { taps++; await touch('touchStart', x, y); await wait(ms); await touch('touchEnd'); };
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const mid = async (sel) => page.evaluate((s) => { for (const e of document.querySelectorAll(s)) { const r = e.getBoundingClientRect(); if (r.width > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0') return { x: r.x + r.width / 2, y: r.y + r.height / 2, text: e.innerText, state: e.dataset.state }; } return null; }, sel);
await page.goto(`${base}/three.html?e2e&lazy&story=1&hour=12`);
await page.waitForSelector('.cm3d-go', { timeout: 60000 });
t0 = Date.now();
log('character maker on screen, name =', JSON.stringify(await page.inputValue('.cm3d-name-input')));
await wait(4000); // looks at the doll
await shot('1-maker');
if (!(await page.inputValue('.cm3d-name-input'))) {
  const n = await mid('.cm3d-name-input'); await tap(n.x, n.y); await wait(1500);
  for (const c of 'Tess') { await page.keyboard.type(c); await wait(350); }
  await wait(600);
}
const go = await mid('.cm3d-go'); await tap(go.x, go.y); log('tapped Open my tavern');
await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop' && document.querySelector('.g2')?.getClientRects().length > 0, null, { timeout: 60000 });
const t1 = Date.now(); log('the tavern stands');
let gems = await page.evaluate(() => window.__ph3d.api.state.player.wallet.gems), ledger = await page.evaluate(() => window.__ph3d.api.state.ledger.length);
let seen = '', since = 0, holding = false, acted = '', shots = 0, served = 0, paid = false, phase = '';
const read = (s) => 500 + s.split(/\s+/).length * 260;
while (Date.now() - t1 < 150000) {
  const v = await page.evaluate(() => {
    const h = window.__ph3d, s = h.api.state, w = h.view.world.hearthAt;
    const vis = (q) => [...document.querySelectorAll(q)].find((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0');
    const p = h.me.c.root.position.clone(), to = (x, y, z) => { const a = h.rig.toScreen(p.clone().set(x, y, z)); return { x: a.x, y: a.y }; };
    const chip = vis('.orders-strip .orders-chip');
    const g = JSON.parse(localStorage.getItem('ph3d:pixel-hotel.guide-v2') ?? '{}');
    return { gems: s.player.wallet.gems, led: s.ledger.slice().map((l) => `${l.reason}:${l.gems ?? 0}`), guest: s.tavern.guests[0]?.phase ?? '-', talk: vis('.g2.g2-talk .g2-text')?.innerText ?? null,
      line: vis('.g2 .g2-short')?.innerText ?? vis('.g2 .g2-todo')?.innerText ?? null, quiet: !!document.querySelector('.g2.g2-quiet'), chip: chip ? { text: chip.innerText.replace(/\s+/g, ' '), state: chip.dataset.state } : null, done: g.done ?? [],
      hearth: w && to(w.x + 0.3, 0.7, w.z), floor: to(p.x + 0.8, 0, p.z + 1.2), pouring: !!vis('.pour3d-cue, .close-cue'), walking: h.me.c.walking, mug: s.tavern.tray.length > 0, toast: vis('.toast')?.innerText ?? null };
  });
  if (v.guest !== phase) log('   guest:', (phase = v.guest));
  if (v.gems !== gems) { log(`   GEMS ${gems} -> ${v.gems}`, v.led.slice(-3).join(' ')); if (v.gems > gems && served) paid = true; gems = v.gems; await shot(`gems-${gems}`); }
  const hold = await mid('.pour3d-hold');
  const now = hold && v.guest === 'order' && !served && !v.mug ? 'hold: Hold to pour' : v.talk ? `frog: ${v.talk}` : v.chip && (v.quiet || v.chip.state !== 'waiting') ? `card: ${v.chip.text} [${v.chip.state}]` : `guide: ${v.line}`;
  if (now !== seen) { seen = now; since = Date.now(); acted = ''; log(now, v.talk && v.chip ? `(card hidden or behind: ${v.chip.text})` : ''); await shot(`${String(2 + shots++).padStart(2, '0')}`); }
  const ready = Date.now() - since > read(now.replace(/^\w+: /, ''));
  if (paid && v.led.some((l) => /tavern|guest|coin|sale|serve|order/.test(l.split(':')[0]) && !l.endsWith(':0'))) { log('a guest paid'); break; }
  if (ready && !acted) {
    acted = 'x';
    if (hold && now.startsWith('hold')) { log('  > hold the button'); taps++; await touch('touchStart', hold.x, hold.y); await wait(1800); await touch('touchEnd'); log('  > let go'); await shot('poured'); }
    else if (v.talk && await mid('.g2-next')) { const n = await mid('.g2-next'); if (n) { await tap(n.x, n.y); log('  > tap', n.text); } acted = ''; since = Date.now(); }
    else if (now.startsWith('card:')) {
      const c = await mid('.orders-strip .orders-chip');
      if (!c) { acted = ''; continue; }
      if (v.chip.state === 'waiting' && /hold/i.test(v.chip.text)) { taps++; log('  > hold the card'); await touch('touchStart', c.x, c.y); await page.waitForFunction(() => window.__ph3d.api.state.tavern.tray.length > 0, null, { timeout: 15000 }).catch(() => log('  !! no mug')); await touch('touchEnd'); log('  > let go'); await shot('poured'); }
      else if (v.chip.state === 'waiting') { await tap(c.x, c.y); log('  > tap the card (pour)'); }
      else if (v.chip.state === 'pouring') { log('  > hold'); taps++; await touch('touchStart', 180, 420); await wait(1500); await touch('touchEnd'); log('  > let go'); await shot('poured'); }
      else if (v.chip.state === 'ready') { await tap(c.x, c.y); log('  > tap the card (serve)'); served = Date.now(); }
      if (v.chip.state === 'queued') acted = '';
    } else if (/floor|walk/i.test(v.line ?? '')) { await tap(v.floor.x, v.floor.y); log('  > tap the floor'); }
    else if (/hearth/i.test(v.line ?? '')) { await tap(v.hearth.x, v.hearth.y); log('  > tap the hearth'); }
  } else if (acted && Date.now() - since > 9000) { acted = ''; since = Date.now(); }
  if (served && !paid && Date.now() - served > 70000) break;
  await wait(100);
}
await shot('last');
log('done; taps', taps, 'tavern-time', ((Date.now() - t1) / 1000).toFixed(1), 'errors', JSON.stringify(errs));
await b.close();
