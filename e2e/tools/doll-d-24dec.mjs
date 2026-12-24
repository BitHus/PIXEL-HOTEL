// The player doll in the real tavern on a phone (360 x 780), same camera for two dolls: standing, walking, seated, carrying, chopping.
//   node e2e/tools/doll-d-24dec.mjs <port> <outDir> [--doll=A] [--w=360] [--h=780]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const [port, out] = args.filter((a) => !a.startsWith('--'));
const doll = opt('doll', 'D');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: Number(opt('w', 360)), height: Number(opt('h', 780)) }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=13&doll=${doll}`, { timeout: 120000 });
  const name = page.getByLabel('Display name');
  await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
  if (await name.count()) {
    await page.screenshot({ path: `${out}/${doll}-maker.png` });
    await name.fill('Robin');
    for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) {
      await page.getByText(t).first().click().catch(() => {});
      await wait(900);
    }
  }
  await page.waitForFunction(() => window.__ph3d?.me, null, { timeout: 90000 });
  await wait(6000);
  const shot = (n) => page.screenshot({ path: `${out}/${doll}-${n}.png` });
  const c = (fn, arg) => page.evaluate(fn, arg);
  // in the middle of the floor, facing the camera
  await c(() => {
    const me = window.__ph3d.me.c;
    me.pos = { x: 9 * 32, y: 12.5 * 32 };
    me.face(Math.PI / 4);
  });
  await wait(900);
  await shot('stand');
  await c(() => window.__ph3d.me.c.carry(true));
  await wait(600);
  await shot('carry');
  await c(() => window.__ph3d.me.c.carry(false));
  await c(() => window.__ph3d.me.c.hold('axe'));
  await wait(500);
  await c(() => window.__ph3d.me.c.strike(4000));
  await wait(1100);
  await shot('chop1');
  await wait(900);
  await shot('chop2');
  await wait(2500);
  await c(() => window.__ph3d.me.c.hold(null));
  // a real chair of the tavern
  const seat = await c(() => {
    const { api, me } = window.__ph3d;
    const f = api.state.items.find((i) => /chair|stool/.test(i.typeId) && i.roomId !== null);
    if (f) me.c.sit({ x: f.x + 16, y: f.y + 16 }, { down: 0, right: Math.PI / 2, up: Math.PI, left: -Math.PI / 2 }[f.facing ?? 'down'] ?? 0);
    return JSON.stringify(f);
  });
  await wait(1200);
  await shot('sit');
  console.log(doll, 'seat', seat, 'errors', errors);
} finally {
  await browser.close();
}
