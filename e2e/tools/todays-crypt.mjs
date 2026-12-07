// RT2 TODAY'S CRYPT: shots of the crypt door question with the run choice (today's crypt / a random run), shard not yet earned and
// earned (2 shards in the bag), at a phone size. Then it starts today's run through the real door and prints the run's daily field.
// Usage: node e2e/tools/todays-crypt.mjs <outDir> [port] [width] [height]
import { chromium } from 'playwright';
const out = process.argv[2] ?? 'docs/art-sheets/todays-crypt';
const port = process.argv[3] ?? '5316';
const W = Number(process.argv[4] ?? 412), H = Number(process.argv[5] ?? 915);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0`);
await page.waitForTimeout(3000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if ((await nm.count()) && (await nm.isVisible())) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(800);
}
await page.waitForTimeout(5000);

const view = await page.evaluate(async () => JSON.stringify(await window.__ph3d.api.getDailyCrypt()));
console.log('view', view);
const card = page.locator('.daily-crypt').first();
const shotCard = async (name) => {
  await page.evaluate(() => void window.__ph3d.crypt.askEnter());
  await card.waitFor({ timeout: 8000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${name}-${W}.png` });
};
await shotCard('door-today');
// The random run picked: the card dims.
await page.locator('.daily-crypt-btn[data-run="random"]').dispatchEvent('click');
await page.waitForTimeout(200);
await page.screenshot({ path: `${out}/door-random-${W}.png` });
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
for (const sel of ['button:has-text("Cancel")', 'button:has-text("No")', 'button:has-text("Not now")']) {
  const l = page.locator(sel).first();
  if ((await l.count()) && (await l.isVisible())) await l.dispatchEvent('click');
}
await page.waitForTimeout(400);
// Today's shard earned, 2 in the bag.
await page.evaluate(() => {
  const a = window.__ph3d.api;
  const day = Math.floor(Date.now() / 86_400_000);
  a.state.player.dailyCrypt = { day, clears: 2 };
  a.state.player.materials = { ...a.state.player.materials, crypt_shard: 2 };
});
await shotCard('door-claimed');
// Enter today's crypt through the door.
await page.locator('.daily-crypt-btn[data-run="daily"]').dispatchEvent('click');
const enter = page.locator('button:has-text("Enter")').first();
if (await enter.count()) await enter.dispatchEvent('click');
await page.waitForTimeout(2500);
const run = await page.evaluate(() => JSON.stringify(window.__ph3d.api.state.run?.daily ?? null));
console.log('run.daily', run);
console.log('errors', errors.length ? errors.join('\n') : 'none');
await browser.close();
