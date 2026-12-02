import { boot } from './_r3d4lib.mjs';
for (const name of process.argv.slice(2)) {
  const T = await boot(name);
  const { page, S } = T;
  await S('10-tavern');
  console.log(await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => (b.title || b.textContent).trim()).join(' | ')));
  await page.getByRole('button', { name: /worlds/i }).first().click().catch((e) => console.log('worlds', e.message));
  await page.waitForTimeout(900);
  await S('11-worlds');
  console.log(await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => { const r = b.getBoundingClientRect(); return (b.title || b.textContent).trim().slice(0, 60) + ` [${r.top|0}-${r.bottom|0}]`; }).join(' | ')));
  console.log('errors', T.errors.length, T.errors.slice(0, 5));
  await T.browser.close();
}
