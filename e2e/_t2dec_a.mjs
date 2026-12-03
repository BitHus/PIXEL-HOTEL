// TESTER 2 DEC LATE part A: new player, HUD dump, menu, worlds, catalog, build, bag drawer, chat bar.
import { launch, newPlayer, hudDump, touch, VIEWS, log } from './_t2dec_lib.mjs';
const browser = await launch();
for (const [key, w, h] of VIEWS) {
  const { ctx, page, shot } = await newPlayer(browser, key, w, h, '?e2e', true);
  await shot('10-tavern');
  console.log(key, 'HUD\n ' + (await hudDump(page)).join('\n '));
  await ctx.close();
}
await browser.close();
console.log('LOG\n' + [...new Set(log)].join('\n'));
