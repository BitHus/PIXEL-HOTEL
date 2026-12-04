// REVIEW 4 DEC, part A: new-game flow + first tavern view (phone + pc). node e2e/tools/review-4dec-a.mjs
import { boot, buttons, launch, snap } from './review-4dec-lib.mjs';
const b = await launch();
{
  const { page, errors, ctx } = await boot(b, { shot: '01' });
  await snap(page, '02-tavern-first-view');
  console.log(JSON.stringify(await buttons(page)));
  console.log('webgl', await page.evaluate(() => { const c = document.querySelector('canvas'); return c ? `${c.width}x${c.height}` : 'none'; }), 'hooks', await page.evaluate(() => Object.keys(window.__ph3d ?? {}).join(',')));
  await page.waitForTimeout(6000);
  await snap(page, '03-tavern-after-10s');
  console.log('errors', errors.slice(0, 5));
  await ctx.close();
}
{
  const { page, ctx } = await boot(b, { pc: true });
  await snap(page, '02b-tavern-first-view-pc');
  await ctx.close();
}
await b.close();
