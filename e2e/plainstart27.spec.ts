// THE GAME STARTS AS A REAL PLAYER SEES IT (tester 27 Dec): plain address, no ?e2e. ?e2e sets every place up beforehand and so hid that bundle
// a38b81d24 could not start at all ("lazyPart: 'bar' was asked before the part was loaded"). Each test is a fresh page: a place's FIRST visit.
// Own preview: PB_URL=http://127.0.0.1:5063 npx playwright test --config e2e/plainstart27.config.ts
import { expect, test, type Locator, type Page } from '@playwright/test';
import { watchErrors, type Errs } from './helpers';

type Save = Record<string, string>;
const SAVE = /\.save\.v\d+$/;

/** A finger on the middle of it: the title's Play button pulses, so Playwright's own click waits for ever. */
async function press(page: Page, l: Locator): Promise<void> {
  const one = l.filter({ visible: true }).first();
  await expect(one).toBeVisible({ timeout: 20_000 });
  const b = (await one.boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}

const started = async (page: Page): Promise<void> => {
  await expect(page.locator('.hotbar-bag').or(page.locator('.gm3d-btn')).first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  await expect(page.getByText('The game could not start')).toHaveCount(0);
};
const clean = (e: Errs): void => expect(e.list.filter((x) => !/websocket|ws:|\/api\//i.test(x))).toEqual([]);

async function play(page: Page): Promise<void> {
  await page.waitForTimeout(1500);
  await press(page, page.locator('.title3d-play'));
}

async function newPlayer(page: Page): Promise<void> {
  await page.goto('/');
  await play(page);
  await page.getByLabel('Display name').fill('Tess', { timeout: 30_000 });
  await press(page, page.getByText('Open my tavern'));
}

/** What a played save looks like: made from a real new game, so its shape is always today's. */
let old: Save = {};
test.beforeAll(async ({ browser }) => {
  const page = await (await browser.newContext({ serviceWorkers: 'block' })).newPage();
  await newPlayer(page);
  await started(page);
  await expect.poll(() => page.evaluate((re) => Object.keys(localStorage).some((k) => new RegExp(re).test(k)), SAVE.source), { timeout: 20_000 }).toBe(true);
  old = await page.evaluate((re) => {
    const all = { ...localStorage } as Record<string, string>;
    const key = Object.keys(all).find((k) => new RegExp(re).test(k))!;
    const save = JSON.parse(all[key]!);
    const p = save.state.player;
    delete p.staged; // everything open
    Object.assign(p, { level: 12, gear: ['basic_pickaxe', 'basic_axe', 'basic_sword', 'basic_rod'] });
    p.wallet.gems = 500;
    save.state.tavern.renown = 40; // has served: opens on the square
    all[key] = JSON.stringify(save);
    all['ph3d:pixel-hotel.guide-v2'] = JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] });
    all['ph3d:updateLettersOff'] = '1';
    return all;
  }, SAVE.source);
  await page.context().close();
});

async function returning(page: Page): Promise<void> {
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const k in s) localStorage.setItem(k, s[k]!);
  }, old);
  await page.goto('/');
  await play(page);
  await started(page);
}

async function travel(page: Page, pin: string): Promise<void> {
  await press(page, page.locator('button[title^="Worlds"]'));
  await press(page, page.locator('.tm-tab.tab-world'));
  await press(page, page.locator(`.tm-pin.pin-${pin}`));
  await press(page, page.getByRole('button', { name: /^Go there/ }));
}

test('a new player gets in, and again after a reload', async ({ page }) => {
  test.setTimeout(120_000);
  const errs = watchErrors(page);
  await newPlayer(page);
  await started(page);
  await page.reload();
  await play(page);
  await started(page);
  clean(errs);
});

test('a returning player opens on the square', async ({ page }) => {
  test.setTimeout(90_000);
  const errs = watchErrors(page);
  await returning(page);
  await expect(page.getByText('Castle Square').first()).toBeAttached({ timeout: 20_000 });
  await expect(page.locator('.sn3d-throw').or(page.locator('.mw-pill')).first()).toBeVisible();
  clean(errs);
});

for (const [pin, seen] of [['realm', '.rl3d-home'], ['lakeside', null], ['grand', null], ['tavern', '.hud3d-sign']] as const) {
  test(`first visit: ${pin}`, async ({ page }) => {
    test.setTimeout(90_000);
    const errs = watchErrors(page);
    await returning(page);
    await travel(page, pin);
    if (seen) await expect(page.locator(seen).filter({ visible: true }).first()).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(3000);
    await expect(page.locator('.panel-close').filter({ visible: true })).toHaveCount(0); // the map closed: we went
    await expect(page.getByText('could not load')).toHaveCount(0);
    clean(errs);
  });
}

for (const [pin, tool, body] of [['mine', 'Hold pickaxe', 'in-mine3d'], ['dungeon', 'Hold sword', 'in-crypt3d']] as const) {
  test(`first visit and the saved run: ${pin}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errs = watchErrors(page);
    await returning(page);
    await travel(page, pin);
    await press(page, page.getByText(tool));
    if (pin === 'dungeon') await press(page, page.locator('.crypt-run'));
    await expect(page.locator(`body.${body}`)).toHaveCount(1, { timeout: 20_000 });
    await expect(page.locator('.fb3d-attack')).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(2500);
    await page.reload();
    await play(page);
    await press(page, page.getByText('Resume', { exact: true }));
    await expect(page.locator(`body.${body}`)).toHaveCount(1);
    clean(errs);
  });
}

// S27b-1: the run's own potion button must stay away now that the potion is on the bar.
test('mine: no loose potion button in the top left corner', async ({ page }) => {
  test.setTimeout(90_000);
  await returning(page);
  await travel(page, 'mine');
  await press(page, page.getByText('Hold pickaxe'));
  await expect(page.locator('.fb3d-attack')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.run3d-corner .potion-btn').filter({ visible: true })).toHaveCount(0);
});

// S27b-2: the green ring on the bar must follow the sword into the hand.
test('mine: the bar marks what the hand holds', async ({ page }) => {
  test.setTimeout(90_000);
  await returning(page);
  await travel(page, 'mine');
  await press(page, page.getByText('Hold pickaxe'));
  await expect(page.locator('.fb3d-attack .hb3d-word')).toHaveText('Dig', { timeout: 20_000 });
  const sword = page.locator('.hotbar-slot[title*="sword" i]').first();
  await press(page, sword);
  await expect(page.locator('.fb3d-attack .hb3d-word')).toHaveText('Hit');
  await expect(sword).toHaveClass(/(^| )selected( |$)/);
});

// S27b-3: square > land > mine > out ended in the hotel room's spot over a town without stalls.
test('out of the mine after the square and the land: a real place', async ({ page }) => {
  test.setTimeout(120_000);
  await returning(page);
  await travel(page, 'realm');
  await expect(page.locator('.rl3d-home')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(3000);
  await travel(page, 'mine');
  await press(page, page.getByText('Hold pickaxe'));
  await expect(page.locator('.fb3d-attack')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(1500);
  await press(page, page.getByText('Climb out'));
  await press(page, page.getByText(/^Back to/));
  // The land, the square (its snowball) or the tavern (its sign).
  await expect(page.locator('.rl3d-home, .sn3d-throw, .hud3d-sign').filter({ visible: true }).first()).toBeVisible({ timeout: 10_000 });
});

// S27b-4: a run's hearts and buttons may only come in while the dusk cover hides the square.
for (const [pin, tool, body] of [['mine', 'Hold pickaxe', 'in-mine3d'], ['dungeon', 'Hold sword', 'in-crypt3d']] as const) {
  test(`the HUD waits for the place: ${pin}`, async ({ page }) => {
    test.setTimeout(90_000);
    await returning(page);
    await travel(page, pin);
    await page.evaluate((cls) => {
      new MutationObserver((_, o) => {
        if (!document.body.classList.contains(cls)) return;
        o.disconnect();
        document.body.dataset.coverThen = getComputedStyle(document.querySelector('.place-fade')!).opacity;
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }, body);
    await press(page, page.getByText(tool));
    if (pin === 'dungeon') await press(page, page.locator('.crypt-run'));
    await expect(page.locator(`body.${body}`)).toHaveCount(1, { timeout: 20_000 });
    expect(Number(await page.evaluate(() => document.body.dataset.coverThen))).toBeGreaterThan(0.9);
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector('.place-fade')!).opacity)).toBe('0');
  });
}
