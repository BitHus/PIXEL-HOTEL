// LOOK + FEEL REVIEW 4 DEC: shared boot for the review screenshots (docs/art-sheets/review-4dec). Build served at :4197 (vite preview).
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
export const OUT = 'docs/art-sheets/review-4dec';
mkdirSync(OUT, { recursive: true });
export const PORT = process.env.PORT ?? '4197';
export async function launch() {
  return chromium.launch({ executablePath: process.env.PW_CHROME ?? '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
}
/** A fresh game. query = extra URL flags ('square=0'); pc = 1280x800 mouse, else phone 412x915 touch. Stops BEFORE the maker when maker=false. */
export async function boot(browser, { query = 'square=0', pc = false, skipMaker = true, shot = null } = {}) {
  const ctx = await browser.newContext(pc ? { viewport: { width: 1280, height: 800 } } : { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&${query}`);
  await page.waitForTimeout(3500);
  if (shot) await page.screenshot({ path: `${OUT}/${shot}-maker.png` });
  if (skipMaker) {
    const nm = page.locator('input[type="text"], input:not([type])').first();
    if (await nm.count()) await nm.fill('Tess');
    for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
      const l = page.locator(sel).first();
      if (await l.count()) { if (shot && sel.includes('Open')) await page.screenshot({ path: `${OUT}/${shot}-room-pick.png` }); await l.click().catch(() => {}); }
      await page.waitForTimeout(900);
    }
    await page.waitForTimeout(4000);
  }
  return { ctx, page, errors };
}
export const snap = async (page, name, wait = 500) => { await page.waitForTimeout(wait); await page.screenshot({ path: `${OUT}/${name}.png` }); console.log('shot', name); };
export const buttons = (page) => page.evaluate(() => [...document.querySelectorAll('#ui button')].filter((b) => b.offsetParent && b.getBoundingClientRect().width > 0).map((b) => (b.getAttribute('aria-label') || b.title || b.textContent || '').trim().slice(0, 30) + '|' + (b.className || '').toString().slice(0, 24)));
