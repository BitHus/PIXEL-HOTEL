// COLD READER 8 DEC (docs/FIXLIST.md CR1 + CR2): a NEW player on a phone starts INSIDE the tavern, and a SHORT TOUCH TAP there acts even
// when the phone is slow. Real touch only (CDP Input.dispatchTouchEvent, finger down about 90 ms); the ?e2e hook is only READ (where the
// avatar and the barrel are), never used to act. A slow phone is made by a test-only busy wait of SLOW_MS in every animation frame:
// before the CR1 fix such a frame held the lift back past the 300 ms tap time and starved the hold timer, so a quick tap was neither a
// tap nor a hold and did nothing (the cold reader's taps in the tavern). Skipped unless PB_URL points at a 3D build, e.g.
//   PB_URL=http://localhost:4173/three.html npx playwright test e2e/coldreader.spec.ts --project=phone
import { type CDPSession, expect, type Page, test } from '@playwright/test';

const URL0 = process.env.PB_URL ?? '';
test.skip(!URL0, 'set PB_URL to a 3D build');

/** The busy wait per animation frame (ms) that stands in for a slow phone with a busy tavern. */
const SLOW_MS = 220;

const tapTouch = async (page: Page, cdp: CDPSession, x: number, y: number): Promise<void> => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1, radiusX: 6, radiusY: 6 }] });
  await page.waitForTimeout(90);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};

type V3 = { x: number; y: number; project(c: unknown): V3 };
type Ph = { me: { pos: { x: number; y: number } }; view: { room: { kind: string }; items: { uid: number; typeId: string }[]; model(uid: number): { getWorldPosition(v: V3): V3; position: { clone(): V3 } } | undefined }; rig: { camera: unknown } };
const avatarAt = (page: Page) => page.evaluate(() => {
  const p = (window as unknown as { __ph3d: Ph }).__ph3d.me.pos;
  return { x: Math.round(p.x), y: Math.round(p.y) };
});
const roomKind = (page: Page) => page.evaluate(() => (window as unknown as { __ph3d: Ph }).__ph3d.view.room.kind);
const barrelOnScreen = (page: Page) => page.evaluate(() => {
  const h = (window as unknown as { __ph3d: Ph }).__ph3d;
  const it = h.view.items.find((i) => i.typeId === 'brewing_barrel');
  const m = it ? h.view.model(it.uid) : null;
  if (!m) return null;
  const v = m.position.clone();
  m.getWorldPosition(v);
  v.y += 0.4;
  v.project(h.rig.camera);
  const r = document.querySelector('canvas')!.getBoundingClientRect();
  return { x: Math.round(r.left + ((v.x + 1) / 2) * r.width), y: Math.round(r.top + ((1 - v.y) / 2) * r.height) };
});
const brewPanelOpen = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.brewing-panel')].some((p) => p.getBoundingClientRect().width > 0 && !p.closest('[hidden]')));

for (const size of [
  { width: 412, height: 915 },
  { width: 360, height: 780 },
]) {
  test.describe(`cold reader ${size.width}x${size.height}`, () => {
    test.use({ viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });

    test('a new player starts in the tavern, and short touch taps act there on a slow phone (CR1, CR2)', async ({ page, context }) => {
      test.setTimeout(150_000);
      // A test-only slow phone: one busy wait per animation frame while window.__slowMs is set (nothing in the game reads it).
      await page.addInitScript(() => {
        const raf = window.requestAnimationFrame.bind(window);
        let last = -1;
        window.requestAnimationFrame = (cb) =>
          raf((t) => {
            const slow = (window as unknown as { __slowMs?: number }).__slowMs ?? 0;
            if (slow > 0 && t !== last) {
              last = t;
              const end = performance.now() + slow;
              while (performance.now() < end) {
                /* busy, like a slow phone */
              }
            }
            cb(t);
          });
      });
      const cdp = await context.newCDPSession(page);
      await page.goto(`${URL0}?e2e`);
      const play = page.getByRole('button', { name: 'Play' });
      await play.first().waitFor({ timeout: 15_000 }).catch(() => undefined);
      if (await play.count()) await play.first().click({ force: true });
      await page.getByLabel('Display name').fill('Tess');
      await page.getByText('Next: your room').click();
      await page.getByText('Open my tavern').click();
      await page.waitForTimeout(6000);
      // CR2: the new player is INSIDE the tavern (not on the castle square).
      expect(await roomKind(page)).toBe('shop');
      await expect(page.locator('#ui.away-from-tavern')).toHaveCount(0);

      await page.evaluate((ms) => ((window as unknown as { __slowMs: number }).__slowMs = ms), SLOW_MS);
      await page.waitForTimeout(1500);
      // CR1: a short touch tap on free floor walks.
      const before = await avatarAt(page);
      await tapTouch(page, cdp, size.width / 2, size.height * 0.62);
      await expect.poll(async () => {
        const now = await avatarAt(page);
        return Math.hypot(now.x - before.x, now.y - before.y);
      }, { timeout: 20_000 }).toBeGreaterThan(12);
      // CR1: a short touch tap on the brewing barrel walks there and opens the brew panel.
      // Wait until the camera stands still (it follows the walk), so the barrel's screen point holds when the finger lands.
      let b = await barrelOnScreen(page);
      for (let i = 0; i < 40; i++) {
        await page.waitForTimeout(700);
        const n = await barrelOnScreen(page);
        const still = b && n && Math.hypot(n.x - b.x, n.y - b.y) < 2;
        b = n;
        if (still) break;
      }
      expect(b, 'the barrel is in the first view (CR6)').not.toBeNull();
      expect(b!.x).toBeGreaterThan(0);
      expect(b!.x).toBeLessThan(size.width);
      expect(b!.y).toBeGreaterThan(0);
      expect(b!.y).toBeLessThan(size.height);
      if (process.env.CR_DEBUG) {
        console.log('barrel at', b, await page.evaluate(() => {
          const h = (window as unknown as { __ph3d: Ph }).__ph3d;
          const it = h.view.items.find((i) => i.typeId === 'brewing_barrel') as unknown as { x: number; y: number; uid: number };
          const m = h.view.model(it.uid)!;
          const v = m.position.clone();
          m.getWorldPosition(v);
          return { it: [it.x, it.y], v, n: h.view.items.filter((i) => i.typeId === 'brewing_barrel').length };
        }));
        await page.screenshot({ path: `test-results/cr-barrel-${size.width}.png` });
      }
      await tapTouch(page, cdp, b!.x, b!.y);
      await expect.poll(() => brewPanelOpen(page), { timeout: 30_000 }).toBe(true);
    });
  });
}
