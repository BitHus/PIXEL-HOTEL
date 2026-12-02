import { boot } from './_r3d4lib.mjs';
const T = await boot(process.argv[2]);
await T.page.locator('button[title="Worlds: travel"], button[aria-label="Worlds: travel"]').first().click(); await T.page.waitForTimeout(700);
await T.page.locator('button[title="Go to the dungeon"]').click(); await T.page.waitForTimeout(1500);
await T.S('12-dungeon-confirm');
console.log(await T.page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => (b.title || '') + ':' + b.textContent.trim().slice(0, 40)).join(' | ')));
await T.browser.close();
