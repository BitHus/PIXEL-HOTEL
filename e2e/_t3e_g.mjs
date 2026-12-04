import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,tap,log}=t;
await page.touchscreen.tap(382,693); await page.waitForTimeout(1500); await shot('08-worlds');
console.log(await page.evaluate(()=>[...document.querySelectorAll('#ui button, #ui [role=button]')].filter(b=>b.getBoundingClientRect().width>0).map(b=>b.textContent.trim().slice(0,30)).join('|')));
console.log('LOG',log.join('\n')); await t.b.close();
