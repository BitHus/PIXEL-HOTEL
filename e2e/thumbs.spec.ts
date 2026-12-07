// TWO THUMBS T8 (docs/PLAN-PHONE-CONTROLS-RUNS.md): real touch input (CDP Input.dispatchTouchEvent, several fingers at once) at 360x780
// and 412x915 with ?controls=thumbs. Skipped unless PB_URL points at a 3D build (like run3d5.spec.ts), e.g.
//   PB_URL=http://localhost:4173/three.html npx playwright test e2e/thumbs.spec.ts --project=phone
import { type CDPSession, expect, type Page, test } from '@playwright/test';

const URL0 = process.env.PB_URL ?? '';
test.skip(!URL0, 'set PB_URL to a 3D build');

type Pt = { x: number; y: number; id: number };
const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', pts: Pt[]) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p) => ({ x: p.x, y: p.y, id: p.id, radiusX: 8, radiusY: 8 })) });

async function newGame(page: Page): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('updateLettersOff', '1'));
  await page.goto(`${URL0}?e2e&stage=0&controls=thumbs`);
  await page.getByLabel('Display name').fill('Tess');
  await page.getByText('Next: your room').click();
  await page.getByText('Open my tavern').click();
  await page.waitForTimeout(4000);
}
const stickShown = (page: Page) => page.evaluate(() => !(document.querySelector('.st3d-base') as HTMLElement | null)?.hidden);
const runPos = (page: Page) =>
  page.evaluate(() => {
    const g = (window as unknown as { __ph3d: { api: { getRun(): Promise<{ run: { player: { x: number; y: number } } } | null> } } }).__ph3d;
    return g.api.getRun().then((r) => (r ? { x: Math.round(r.run.player.x), y: Math.round(r.run.player.y) } : null));
  });

for (const size of [
  { width: 360, height: 780 },
  { width: 412, height: 915 },
]) {
  test.describe(`two thumbs ${size.width}x${size.height}`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true });

    test('room: a drag in the move zone is the stick; the edge guard keeps the stick off the edge', async ({ page }) => {
      await newGame(page);
      expect(await page.evaluate(() => document.body.classList.contains('thumbs-on'))).toBe(true);
      const cdp = await page.context().newCDPSession(page);
      const y = size.height - 160;
      await touch(cdp, 'touchStart', [{ x: 80, y, id: 1 }]);
      for (let i = 1; i <= 6; i++) await touch(cdp, 'touchMove', [{ x: 80 + i * 8, y, id: 1 }]);
      expect(await stickShown(page)).toBe(true);
      await touch(cdp, 'touchEnd', []);
      expect(await stickShown(page)).toBe(false);
      // 10 px from the left edge: inside the 16 px guard, never the stick.
      await touch(cdp, 'touchStart', [{ x: 10, y, id: 2 }]);
      await page.waitForTimeout(400);
      await touch(cdp, 'touchMove', [{ x: 40, y, id: 2 }]);
      expect(await stickShown(page)).toBe(false);
      await touch(cdp, 'touchEnd', []);
    });

    test('crypt: a floor tap pings and never walks; the stick and an act-zone tap work at once', async ({ page }) => {
      await newGame(page);
      await page.evaluate(() => {
        void (window as unknown as { __ph3d: { crypt: { askEnter(): Promise<void> } } }).__ph3d.crypt.askEnter();
      });
      await page.getByRole('button', { name: 'Enter' }).click();
      await page.waitForTimeout(3000);
      const cdp = await page.context().newCDPSession(page);
      const before = await runPos(page);
      // Empty floor in the act zone (upper right, away from the buttons).
      const act = { x: size.width - 90, y: Math.round(size.height * 0.3), id: 3 };
      await touch(cdp, 'touchStart', [act]);
      await touch(cdp, 'touchEnd', []);
      await page.waitForTimeout(100);
      const pinged = await page.evaluate(() => document.querySelector('.tp3d-ping')?.classList.contains('on') ?? false);
      await page.waitForTimeout(1200);
      expect(await runPos(page)).toEqual(before);
      expect(pinged).toBe(true);
      // Stick held + a quick act-zone tap 50 ms later: the stick stays, the tap is a ping (no pinch, no twist).
      const y = size.height - 160;
      await touch(cdp, 'touchStart', [{ x: 80, y, id: 4 }]);
      await touch(cdp, 'touchMove', [{ x: 120, y, id: 4 }]);
      await page.waitForTimeout(50);
      await touch(cdp, 'touchStart', [{ x: 120, y, id: 4 }, act]);
      await touch(cdp, 'touchEnd', [{ x: 120, y, id: 4 }]);
      expect(await stickShown(page)).toBe(true);
      await page.waitForTimeout(600);
      const moved = await runPos(page);
      await touch(cdp, 'touchEnd', []);
      expect(moved).not.toEqual(before);
    });
  });
}
