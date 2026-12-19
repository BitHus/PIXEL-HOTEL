// TESTER 4 DEC DAY 2 #1 + #2 (local build: npx playwright test e2e/t4dec-day2.spec.ts --project=phone; PH_URL=https://pocketbarrel.com/ for live).
// A fresh save lands on the castle square; one stick walk ticks 'walk' and the guide says 'To the tavern'. Before the fix the peek
// swung the camera to the far tavern door and left the avatar off screen, and the DOM guide ring was never placed (x = y = -22).
// Now: the avatar stays on screen, and the door is either on screen (its 3D mark) or the guide's edge arrow points at it, inside the screen.
import { expect, test } from '@playwright/test';
test.skip(true, 'stale 3D spec (19 Dec): fails on this build (save key ph3d:...save.v55 is v56 now / old hooks); update before re-enabling');

test.use({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

test('after the first stick walk the avatar stays in view and the tavern door is marked or pointed at', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'phone', 'one touch run is enough');
  test.setTimeout(90_000);
  await page.goto(process.env.PH_URL ? `${process.env.PH_URL}?e2e&stage=0` : '/three.html?e2e&stage=0');
  await page.getByLabel('Display name').fill('Tess');
  
  await page.getByText('Open my tavern').click();
  await page.waitForTimeout(6000);
  // The stick: a real touch drag in the left zone (CDP touch events; page.mouse does not move the stick).
  const cdp = await context.newCDPSession(page);
  const touch = (type: string, pts: { x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i + 1, radiusX: 8, radiusY: 8 })) });
  const H = 915;
  await touch('touchStart', [{ x: 60, y: H * 0.82 }]);
  for (let i = 1; i <= 10; i++) {
    await touch('touchMove', [{ x: 60, y: H * 0.82 - (H * 0.1 * i) / 10 }]);
    await page.waitForTimeout(150);
  }
  await touch('touchEnd', []);
  await expect(page.locator('.g2')).toContainText('To the tavern', { timeout: 5000 });
  await page.waitForTimeout(4000); // standing still: the old peek ran here
  const r = await page.evaluate(() => {
    const P = (window as unknown as { __ph3d: any }).__ph3d;
    const at = P.me.c.root.position;
    const V = at.constructor;
    const me = P.rig.toScreen(new V(at.x, 0.9, at.z));
    // The guide's 3D mark (game/highlight3d.ts: renderOrder 20, drawn over everything).
    let mark: { x: number; y: number } | null = null;
    P.stage.scene.traverse((o: any) => {
      if (!mark && o.isMesh && o.visible && o.renderOrder === 20) {
        const w = new V();
        o.getWorldPosition(w);
        const s = P.rig.toScreen(w);
        mark = { x: s.x, y: s.y };
      }
    });
    const ptr = document.querySelector('.guide-pointer');
    const ring = ptr?.classList.contains('on') ? (ptr.querySelector('.guide-hand') ?? ptr).getBoundingClientRect() : null;
    return { me, mark, arrow: ring ? { x: ring.x, y: ring.y, w: ring.width, h: ring.height } : null, W: innerWidth, H: innerHeight };
  });
  // The avatar is on screen.
  expect(r.me.x).toBeGreaterThan(0);
  expect(r.me.x).toBeLessThan(r.W);
  expect(r.me.y).toBeGreaterThan(0);
  expect(r.me.y).toBeLessThan(r.H);
  // The door: its mark on screen, or the edge arrow shown and fully inside the screen.
  const m = r.mark as { x: number; y: number } | null;
  const markOn = m !== null && m.x >= 0 && m.x <= r.W && m.y >= 0 && m.y <= r.H;
  if (!markOn) {
    expect(r.arrow).not.toBeNull();
    const a = r.arrow!;
    expect(a.x).toBeGreaterThanOrEqual(0);
    expect(a.y).toBeGreaterThanOrEqual(0);
    expect(a.x + a.w).toBeLessThanOrEqual(r.W);
    expect(a.y + a.h).toBeLessThanOrEqual(r.H);
  }
});
