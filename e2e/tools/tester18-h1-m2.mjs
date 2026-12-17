// TESTER 18 DEC H1 + M2 check (fix/tester-18dec). H1: in a crypt or mine run entered from the castle square in the Midwinter season, the
// run's exit button ('Abandon' / 'Climb out') is what elementFromPoint returns at its middle (the Snowball button is hidden in runs).
// M2: the hotbar's tool shortcut (Fishing rod) is still on the hotbar after a reload.
// Usage: dev server `npx vite --port 5321` in client/, then: node e2e/tools/tester18-h1-m2.mjs 5321
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5321';
const url = `http://localhost:${port}/three.html?notitle&e2e&season=midwinter&stage=0`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.routeWebSocket(/.*/, () => {});
await page.goto(url);
await page.waitForTimeout(2500);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const t of ['Next: your room', 'Open my tavern']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count()) await b.dispatchEvent('click');
  await page.waitForTimeout(700);
}
await page.waitForTimeout(3000);

// M2: pin the rod as the hotbar shortcut the way the bag does (device key), reload, look at the bar.
await page.evaluate(() => localStorage.setItem('ph3d:hotbarQuickTool', 'starter_rod'));
await page.reload();
await page.waitForTimeout(5000);
const bar = await page.evaluate(() => [...document.querySelectorAll('.hotbar-slot')].map((s) => s.outerHTML.match(/starter_rod|Fishing rod/) ? 'rod' : s.querySelector('img') ? 'item' : '-'));
check('M2 rod shortcut on the hotbar after a reload', bar.includes('rod'), JSON.stringify(bar));

// H1: onto the square (midwinter), then into the crypt.
await page.evaluate(() => window.__ph3d.places.square()?.enter());
await page.waitForTimeout(4000);
const snowOn = await page.evaluate(() => {
  const b = document.querySelector('.sn3d-throw');
  return !!b && b.getBoundingClientRect().width > 0;
});
check('H1 snowball button shows on the square', snowOn);
await page.evaluate(() => void window.__ph3d.crypt.askEnter());
await page.waitForTimeout(1200);
await page.evaluate(() => {
  const bs = [...document.querySelectorAll('button')].filter((b) => /^(Enter|Go in|Go|Yes|Start)/i.test(b.innerText.trim()) && b.getBoundingClientRect().width > 0);
  bs[bs.length - 1]?.click();
});
await page.waitForTimeout(5000);
const r = await page.evaluate(() => {
  const active = window.__ph3d.crypt.active;
  const leave = [...document.querySelectorAll('button')].find((b) => (/^(Abandon|Climb out|Leave)/i.test(b.innerText.trim()) || /^(Give up this run|Climb out)/.test(b.title)) && b.getBoundingClientRect().width > 0);
  if (!leave) return { active, found: false, buttons: [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => b.innerText.trim() || b.title).slice(0, 40) };
  const rc = leave.getBoundingClientRect();
  const top = document.elementFromPoint(rc.left + rc.width / 2, rc.top + rc.height / 2);
  const snow = document.querySelector('.sn3d-throw');
  return { active, found: true, text: leave.innerText.trim(), hit: !!top && leave.contains(top), top: top?.className ?? '', snowShown: !!snow && snow.getBoundingClientRect().width > 0 };
});
check('H1 in the crypt', r.active, JSON.stringify(r));
check('H1 exit button is on top', r.found && r.hit, JSON.stringify(r));
check('H1 snowball hidden in the run', r.found && !r.snowShown);
await page.screenshot({ path: 'test-results/tester18-h1-crypt.png' });
await ctx.close();
await browser.close();
process.exit(failed ? 1 : 0);
