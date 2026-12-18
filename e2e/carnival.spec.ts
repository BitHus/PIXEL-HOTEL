// L2c CARNIVAL (docs/NOTES.md "L2c CARNIVAL"): the town map's road to the fair, the grounds, a booth card, the Prize Tent card and the
// road back, with ?carnival=1 (the shipped flag CARNIVAL_ENABLED is ON since 18 Dec, the small version; ?carnival=0 turns it off). Uses the e2e hooks of the 3D page: places.square() (enter,
// openTownMap), places.carnival() (booths, openBooth, openPrizes, exitMid, inGrounds). Skipped unless PB_URL points at a 3D build
// (like thumbs.spec.ts and run3d5.spec.ts), e.g.
//   PB_URL=http://localhost:4173/three.html npx playwright test e2e/carnival.spec.ts --project=desktop
import { expect, type Page, test } from '@playwright/test';

const URL0 = process.env.PB_URL ?? '';
test.skip(!URL0, 'set PB_URL to a 3D build');

interface Pt {
  x: number;
  y: number;
}
/** The part of window.__ph3d (client/src/three/main.ts, only with ?e2e) this spec uses. */
interface Ph3d {
  api: { walk(to: Pt): Promise<Pt[] | null> };
  me: { pos: Pt; follow(path: Pt[], then: (() => void) | null, run?: boolean): void };
  places: {
    square(): { inSquare: boolean; enter(): Promise<void>; openTownMap(): void } | null;
    carnival(): { inGrounds: boolean; booths(): string[]; openBooth(id: string): void; openPrizes(): void; exitMid(): Pt } | null;
  };
}

/** A new game on the 3D page, then onto the castle square (the town). `carnival` = the value of ?carnival. */
async function toTown(page: Page, carnival: '0' | '1'): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('updateLettersOff', '1'));
  await page.goto(`${URL0}?e2e&stage=0&notitle&square=1&carnival=${carnival}`);
  await page.getByLabel('Display name').fill('Tess');
  
  await page.getByText('Open my tavern').click();
  await page.waitForTimeout(4000);
  await page.evaluate(async () => {
    const sq = (window as unknown as { __ph3d: Ph3d }).__ph3d.places.square();
    if (sq && !sq.inSquare) await sq.enter();
  });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __ph3d: Ph3d }).__ph3d.places.square()?.inSquare ?? false), { timeout: 15_000 }).toBe(true);
}

const inGrounds = (page: Page): Promise<boolean> =>
  page.evaluate(() => (window as unknown as { __ph3d: Ph3d }).__ph3d.places.carnival()?.inGrounds ?? false);

const openTownMap = (page: Page): Promise<void> =>
  page.evaluate(() => (window as unknown as { __ph3d: Ph3d }).__ph3d.places.square()?.openTownMap());

/** The exit arrow whose road leads to the fair (stalls.json town.exits `to: carnival`: the east road now). */
const FAIR_EXIT = '#ui .town-map .tw-exit[data-exit="east"]';

test.describe('carnival off (?carnival=0, the kill switch)', () => {
  test('the town map keeps the road grey and for later; there are no grounds', async ({ page }) => {
    await toTown(page, '0');
    expect(await page.evaluate(() => (window as unknown as { __ph3d: Ph3d }).__ph3d.places.carnival())).toBeNull();
    await openTownMap(page);
    const exit = page.locator(FAIR_EXIT);
    await expect(exit).toBeVisible();
    await expect(exit).toBeDisabled();
    await expect(exit).toHaveClass(/later/);
    await expect(exit).toHaveAttribute('title', /\(later\)$/);
    await expect(page.locator('#ui .town-map .tw-exit.fair')).toHaveCount(0);
    await expect(page.locator('#ui .town-map .tw-legend-word', { hasText: 'Road to the carnival' })).toHaveCount(0);
  });
});

test.describe('carnival on (?carnival=1)', () => {
  test('town map: the road reads Carnival, a tap walks there and the grounds open', async ({ page }) => {
    await toTown(page, '1');
    expect(await page.evaluate(() => (window as unknown as { __ph3d: Ph3d }).__ph3d.places.carnival() !== null)).toBe(true);
    await openTownMap(page);
    const exit = page.locator(FAIR_EXIT);
    await expect(exit).toBeEnabled();
    await expect(exit).toHaveClass(/fair/);
    await expect(exit).toHaveAttribute('title', 'Carnival');
    await expect(exit).toHaveAttribute('aria-label', 'Carnival: walk there');
    // The legend is folded on a phone: open it, then it names the road.
    const legend = page.locator('#ui .town-map .tw-legend');
    if (!(await legend.evaluate((d) => (d as HTMLDetailsElement).open))) await legend.locator('summary').click();
    await expect(page.locator('#ui .town-map .tw-legend-word', { hasText: 'Road to the carnival' })).toBeVisible();
    await exit.click();
    // The walk from the town's arrival point to the east wall gap is about half the town: give it time.
    await expect.poll(() => inGrounds(page), { timeout: 45_000, intervals: [500] }).toBe(true);
    await page.screenshot({ path: 'test-results/carnival-grounds.png' });
  });

  test('grounds: a booth card names the ticket price, the Prize Tent shows the odds first, the road leads back to town', async ({ page }) => {
    await toTown(page, '1');
    // Straight onto the grounds by the same step the road cells take (places.enterCarnival).
    await page.evaluate(() => void (window as unknown as { __ph3d: { places: { enterCarnival(): Promise<void> } } }).__ph3d.places.enterCarnival());
    await expect.poll(() => inGrounds(page), { timeout: 15_000 }).toBe(true);

    const booths = await page.evaluate(() => (window as unknown as { __ph3d: Ph3d }).__ph3d.places.carnival()!.booths());
    expect(booths.length).toBeGreaterThan(0);
    await page.evaluate((id) => (window as unknown as { __ph3d: Ph3d }).__ph3d.places.carnival()!.openBooth(id), booths[0]!);
    const booth = page.locator('#ui .carnival-booth-panel');
    await expect(booth).toBeVisible();
    await expect(booth.locator('.carn-note')).toContainText('A round pays no coins');
    const play = booth.getByRole('button', { name: /^Play \(1 ticket\)$/ });
    await expect(play).toBeVisible();
    // A new game has no ticket (the small version is open at every hour): the round cannot start, and the card says why.
    await expect(play).toBeDisabled();
    await expect(booth.locator('.carn-have')).not.toBeEmpty();
    await page.keyboard.press('Escape');

    await page.evaluate(() => (window as unknown as { __ph3d: Ph3d }).__ph3d.places.carnival()!.openPrizes());
    const prize = page.locator('#ui .carnival-prize-panel');
    await expect(prize).toBeVisible();
    await expect(prize.locator('.carn-sub')).toHaveText('What one prize token can be');
    expect(await prize.locator('.carn-odds-row').count()).toBeGreaterThan(0);
    await expect(prize.getByRole('button', { name: 'Draw a prize (1 token)' })).toBeDisabled();
    await page.keyboard.press('Escape');

    // The road back: walk onto the middle of the exit cells (by the grounds' path; a straight line when the page's api gives none).
    await page.evaluate(async () => {
      const g = (window as unknown as { __ph3d: Ph3d }).__ph3d;
      const to = g.places.carnival()!.exitMid();
      const path = await g.api.walk(to).catch(() => null);
      g.me.follow(path && path.length > 1 ? path : [{ ...g.me.pos }, to], null, true);
    });
    await expect.poll(() => inGrounds(page), { timeout: 30_000, intervals: [500] }).toBe(false);
    await expect.poll(() => page.evaluate(() => (window as unknown as { __ph3d: Ph3d }).__ph3d.places.square()?.inSquare ?? false), { timeout: 15_000 }).toBe(true);
  });
});
