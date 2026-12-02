// The fixed list of states for tools/shots/run.mjs. Each run(page, url) brings a FRESH page (empty storage) to the
// state; the runner screenshots it afterwards. Uses the ?e2e hook window.__ph3d (client/src/three/main.ts) the
// e2e/_*.mjs scripts use. Add a state = add one object here (then `node tools/shots/run.mjs --update --only <name>`).

export const VIEWPORTS = { p: [360, 780, true], l: [780, 360, true], d: [1280, 800, false] };

const wait = (page, ms) => page.waitForTimeout(ms);

/** Click the first selector that exists (dispatchEvent: no hit-test flakiness). Throws when none does. */
async function clickAny(page, sels, ms = 600) {
  for (const s of sels) {
    const l = page.locator(s).first();
    if (await l.count()) { await l.dispatchEvent('click'); await wait(page, ms); return; }
  }
  throw new Error(`none of: ${sels.join(' | ')}`);
}

/** New game through the 3D character maker into the tavern (as e2e/_r3d7.mjs). */
async function newGame(page, url, query = '') {
  await page.goto(`${url}?notitle&e2e${query}`);
  await wait(page, 2500);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await clickAny(page, ['button:has-text("Next: your room")'], 700).catch(() => {});
  await clickAny(page, ['button:has-text("Open my tavern")'], 700).catch(() => {});
  await wait(page, 4000);
}

const openMenu = (page) => clickAny(page, ['#ui button[aria-label^="Menu"]', '#ui button[aria-label^="More"]'], 600);

export const STATES = [
  { name: 'title', run: async (page, url) => { await page.goto(url); await wait(page, 4000); } },
  { name: 'tavern', run: (page, url) => newGame(page, url) },
  {
    name: 'bag',
    run: async (page, url) => {
      await newGame(page, url);
      await page.evaluate(() => window.__ph3d.invDrawer.open());
      await wait(page, 700);
    },
  },
  {
    name: 'travel',
    run: async (page, url) => {
      await newGame(page, url);
      try { await clickAny(page, ['#ui button[aria-label^="Worlds"]']); } catch { await openMenu(page); await clickAny(page, ['button[aria-label^="Worlds"]', 'button:has-text("Worlds")']); }
      await wait(page, 400);
    },
  },
  { name: 'menu', run: async (page, url) => { await newGame(page, url); await openMenu(page); } },
  {
    name: 'settings',
    run: async (page, url) => {
      await newGame(page, url);
      await openMenu(page);
      await clickAny(page, ['#ui button[aria-label^="Settings"]', 'button:has-text("Settings")']);
    },
  },
  {
    name: 'realm',
    run: async (page, url) => {
      await newGame(page, url, '&world=one');
      await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
      await wait(page, 3500);
    },
  },
  {
    name: 'crypt',
    run: async (page, url) => {
      await newGame(page, url);
      await page.evaluate(() => void window.__ph3d.crypt.askEnter());
      await wait(page, 800);
      await clickAny(page, ['.confirm-yes'], 2500);
    },
  },
  {
    name: 'mine',
    run: async (page, url) => {
      await newGame(page, url);
      await page.evaluate(() => { window.__ph3d.api.state.player.level = 3; void window.__ph3d.mine.askEnter(); });
      await wait(page, 800);
      await clickAny(page, ['.confirm-yes'], 2500);
    },
  },
];
