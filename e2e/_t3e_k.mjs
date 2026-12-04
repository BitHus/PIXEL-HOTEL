import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,log}=t;
await page.touchscreen.tap(382,753); await page.waitForTimeout(1500);
await page.touchscreen.tap(80,132); await page.waitForTimeout(1200); await shot('16-find');
const p=()=>page.evaluate(()=>[...document.querySelectorAll('.ui-panel')].filter(e=>e.getBoundingClientRect().width>0).map(e=>e.innerText.slice(0,900)).join('==').replace(/\n/g,' / '));
console.log(await p());
const inp=page.locator('.ui-panel input:visible').first(); if(await inp.count()){ await inp.fill('candle'); await page.waitForTimeout(800); await shot('16-find-candle'); console.log(await p()); }
console.log(await page.evaluate(()=>[...document.querySelectorAll('.ui-panel button')].filter(b=>b.getBoundingClientRect().width>0).map(b=>b.textContent.trim().slice(0,20)).join('|')));
await page.evaluate(()=>[...document.querySelectorAll('.ui-panel button')].find(b=>/Go to the square/.test(b.textContent)).click()); await page.waitForTimeout(6000); await shot('16-gosq'); console.log(await page.evaluate(()=>document.body.className));
console.log('LOG',log.join('\n')); await t.b.close();
