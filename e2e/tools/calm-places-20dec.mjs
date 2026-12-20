// CALM PLACES 20 DEC (owner phone shot: "too much happens on the screen"): the other places at phone sizes, after the tavern calm.
// node e2e/tools/calm-places-20dec.mjs <port> <outdir> <tag> [places]   places: comma list of land,mine,crypt,square,grand,park (default all)
// Dev server: npx vite --port <port> --strictPort in client/. Writes <tag>-<place>-<w>x<h>.png and prints a busy report per shot.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5481', out = 'docs/art-sheets/calm-places-20dec', tag = 'before', only = 'land,mine,crypt,square,grand,park'] = process.argv.slice(2);
const want = only.split(',');
mkdirSync(out, { recursive: true });
const sizes = (process.env.SIZES ?? '412x915,360x780,412x720').split(',').map((s) => s.split('x').map(Number));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const report = {};

const busyReport = (page) =>
  page.evaluate(() => {
    const vis = (e) => {
      if (!e || !(e instanceof HTMLElement)) return false;
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || cs.display === 'none') return false;
      let n = e;
      while (n) {
        if (Number(getComputedStyle(n).opacity) < 0.05) return false;
        n = n.parentElement;
      }
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const W = innerWidth;
    const H = innerHeight;
    const btns = [...document.querySelectorAll('#ui button, #ui [role="button"]')].filter(vis);
    const small = btns
      .map((b) => ({ b, r: b.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 43.5 || r.height < 43.5)
      .map(({ b, r }) => `${(b.getAttribute('aria-label') ?? b.textContent ?? b.className).trim().slice(0, 24)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    const cut = [...document.querySelectorAll('#ui *')]
      .filter((e) => vis(e) && e.children.length === 0 && (e.textContent ?? '').trim())
      .map((e) => ({ e, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1)
      .map(({ e }) => (e.textContent ?? '').trim().slice(0, 30));
    const texts = [...document.querySelectorAll('#ui .toast, .regular-line, .g2.open, .npc-line, [class*="banner"], [class*="bubble"]')]
      .filter(vis)
      .map((e) => `${e.className.toString().split(' ')[0]}: ${(e.textContent ?? '').trim().slice(0, 40)}`);
    const top = [...document.querySelectorAll('#ui > *')].filter(vis).map((e) => e.className.toString().split(' ').slice(0, 2).join('.') || e.tagName);
    return { top, texts, small, cut };
  });

async function startGame(page) {
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`);
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(6000);
  // The save must be written before it can be patched (a slow first load wrote it late: the patch missed, Lv 1, no mine).
  await page.waitForFunction(() => Object.keys(localStorage).some((k) => (localStorage.getItem(k) ?? '').includes('"renown"')), null, { timeout: 60000 });
  // A player some time in: level 6, renown 60, most of the guide done (no first-minute guide card over every place).
  await page.evaluate(() => {
    const done = 'walk turn enter_tavern pour brew land_walk plant_turnip punch harvest_land harvest_clay splice_rich_soil splice_turnip splice_sapling splice_planks collect_brew load_tap cook home decorate square'.split(' ');
    for (const key of Object.keys(localStorage)) {
      const raw = localStorage.getItem(key);
      if (!raw || raw[0] !== '{') continue;
      try {
        const o = JSON.parse(raw);
        if (typeof o?.state?.tavern?.renown === 'number') {
          o.state.tavern.renown = 60;
          o.state.player.level = 6;
          o.state.player.gems = 400;
          localStorage.setItem(key, JSON.stringify(o));
        }
        if (/guide.?v2/i.test(key)) localStorage.setItem(key, JSON.stringify({ ...o, active: true, done, skipped: [] }));
      } catch {}
    }
  });
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`);
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(7000);
  await dismiss(page);
}

async function dismiss(page) {
  for (const t of ['Thanks', 'Continue', 'Got it', 'Keep mine', 'Not now', 'OK']) {
    const l = page.locator(`button:visible:has-text("${t}")`).first();
    if (await l.count()) await l.dispatchEvent('click').catch(() => {});
    await page.waitForTimeout(300);
  }
}

const go = {
  land: async (page) => {
    await page.evaluate(() => void window.__ph3d.realm.askEnter());
    await page.waitForTimeout(9000);
  },
  mine: async (page) => {
    await page.evaluate(() => {
      const a = window.__ph3d.api;
      a.state.player.level = Math.max(6, a.state.player.level); // the mine opens at level 3 (a save patch can miss on a slow first load)
      void window.__ph3d.mine.askEnter();
    });
    await page.waitForTimeout(900);
    const lift = page.locator('.mine-lift-btn').first();
    if (await lift.count()) await lift.dispatchEvent('click');
    await page.waitForTimeout(600);
    const yes = page.locator('.confirm-yes').first();
    if (await yes.count()) await yes.dispatchEvent('click');
    await page.waitForTimeout(6000);
  },
  crypt: async (page) => {
    await page.evaluate(() => void window.__ph3d.crypt.askEnter());
    await page.waitForTimeout(900);
    for (const sel of ['.confirm-yes', 'button:visible:has-text("Go in")', 'button:visible:has-text("Enter")', 'button:visible:has-text("Random")']) {
      const l = page.locator(sel).first();
      if (await l.count()) {
        await l.dispatchEvent('click').catch(() => {});
        await page.waitForTimeout(600);
      }
    }
    await page.waitForTimeout(6000);
  },
  square: async (page) => {
    await page.evaluate(() => void window.__ph3d.places.square()?.enter('arch'));
    await page.waitForTimeout(8000);
  },
  grand: async (page) => {
    const worlds = page.locator('#ui button[aria-label*="Worlds" i], #ui button:has-text("Worlds")').first();
    if (await worlds.count()) await worlds.dispatchEvent('click');
    await page.waitForTimeout(1200);
    // On the square the Worlds button opens the town map: its World tab holds the travel map.
    const world = page.locator('button:visible:has-text("World")').first();
    if (await world.count()) await world.dispatchEvent('click');
    await page.waitForTimeout(800);
    const pin = page.locator('.tm-pin.pin-grand').first();
    if (await pin.count()) {
      await pin.dispatchEvent('click');
      await page.waitForTimeout(300);
      await pin.dispatchEvent('click');
    }
    await page.waitForTimeout(8000);
  },
  park: async (page) => {
    await page.evaluate(() => void window.__ph3d.places.enterPark());
    await page.waitForTimeout(8000);
  },
};

for (const [w, h] of sizes) {
  for (const place of want) {
    const errors = [];
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.routeWebSocket(/.*/, () => {});
    await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
    await startGame(page);
    await go[place](page);
    await dismiss(page);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/${tag}-${place}-${w}x${h}.png` });
    // A few seconds later (arrival banners and first toasts gone): the steady screen.
    await page.waitForTimeout(6000);
    await page.screenshot({ path: `${out}/${tag}-${place}-steady-${w}x${h}.png` });
    // The moment: a toast while the place talks (one text at a time: a townsfolk line waits behind it).
    await page.evaluate(() => window.__ph3d.toast('+1 Midwinter ticket.'));
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${out}/${tag}-${place}-toast-${w}x${h}.png` });
    // A tap on the run title opens the folded lines (mine, crypt).
    const head = page.locator('.run3d-fold-head:visible').first();
    if (await head.count()) {
      await head.tap().catch(() => {});
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${out}/${tag}-${place}-opened-${w}x${h}.png` });
    }
    report[`${place} ${w}x${h}`] = { ...(await busyReport(page)), errors: errors.slice(0, 3) };
    await ctx.close();
  }
}
console.log(JSON.stringify(report, null, 1));
await browser.close();
