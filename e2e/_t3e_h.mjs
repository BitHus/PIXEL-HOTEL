import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,tap,log}=t;
await page.touchscreen.tap(382,693); await page.waitForTimeout(1500);
await page.evaluate(()=>{const e=[...document.querySelectorAll('#ui button')].filter(b=>/^Castle Square/.test(b.textContent.trim())&&b.getBoundingClientRect().width>0).pop(); e.click();});
await page.waitForTimeout(6000); await shot('09-square');
console.log(await page.evaluate(()=>[...document.querySelectorAll('#ui button, #ui [role=button]')].filter(b=>b.getBoundingClientRect().width>0).map(b=>b.textContent.trim().slice(0,30)).join('|')));
// tap middle where a stall is
await page.touchscreen.tap(200,450); await page.waitForTimeout(2500); await shot('09-square-tap');
console.log(await page.evaluate(()=>[...document.querySelectorAll('.ui-panel')].filter(e=>e.getBoundingClientRect().width>0).map(e=>e.innerText.slice(0,800)).join('\n===\n')));
console.log('LOG',log.join('\n')); await t.b.close();
