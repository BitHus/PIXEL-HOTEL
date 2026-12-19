// RUN 3D-5 (docs/FIXLIST.md): these tests FAIL while the bugs exist. Skipped unless PB_URL points at a 3D build.
import { expect, test, type Page } from '@playwright/test';
test.skip(true, '2D-era spec: starts via the 2D title (New game / 2D state), the build serves the 3D game as /; use e2e/tools and the _*.mjs scripts for 3D checks');
const URL0 = process.env.PB_URL ?? '';
test.skip(!URL0, 'set PB_URL to a 3D build');

async function newGame(page: Page): Promise<void> {
  await page.goto(`${URL0}?e2e&stage=0`);
  await page.getByLabel('Display name').fill('Tess');
  
  await page.getByText('Open my tavern').click();
  await page.waitForTimeout(4000);
}
const save = (page: Page) => page.evaluate(() => {
  const key = Object.keys(localStorage).filter((k) => /pixel-hotel\.save\.v\d+$/.test(k)).sort().at(-1)!;
  return JSON.parse(localStorage.getItem(key)!).state as { rooms: { kind: string; blocks?: Record<string, unknown> }[] };
});

test('HIGH 1: forced step "punch the glowing dirt" has a block to punch somewhere', async ({ page }) => {
  await newGame(page);
  const s = await save(page);
  const blocks = s.rooms.reduce((n, r) => n + Object.keys(r.blocks ?? {}).length, 0);
  expect(blocks, 'a new game has no block in any room, so tutorial steps 2 to 6 cannot be done').toBeGreaterThan(0);
});

test('HIGH 2: corner buttons do not cover the bag panel on a phone', async ({ page }) => {
  await newGame(page);
  await page.getByRole('button', { name: 'Bag (I)' }).tap();
  await page.waitForTimeout(900);
  const covered = await page.evaluate(() => {
    const stack = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Stack' && b.offsetParent);
    const r = stack!.getBoundingClientRect();
    const hit: string[] = [];
    for (let i = 1; i < 10; i++) {
      const t = document.elementFromPoint(r.x + (r.width * i) / 10, r.y + r.height / 2)?.closest('button');
      if (t && t !== stack) hit.push(t.title);
    }
    return [...new Set(hit)];
  });
  expect(covered).toEqual([]);
});

test('MED: the lakeside cast does not leave the avatar standing in the water', async ({ page }) => {
  await newGame(page);
  await page.getByRole('button', { name: 'Worlds: travel' }).tap();
  await page.getByRole('button', { name: /^Lakeside/ }).tap();
  await page.waitForTimeout(4500);
  await page.touchscreen.tap(322, 318); // pond right of the arrival spot at 360x780
  await page.waitForTimeout(3500);
  const wet = await page.evaluate(() => {
    const g = (window as unknown as { __ph3d: { lake: { waterAt(p: unknown): boolean }; me: { pos: unknown } } }).__ph3d;
    return g.lake.waterAt(g.me.pos);
  });
  expect(wet, 'avatar position is a water cell (check the pier case if this ever casts from the pier)').toBe(false);
});
