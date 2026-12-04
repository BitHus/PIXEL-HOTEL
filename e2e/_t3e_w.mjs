import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,log}=t;
await page.touchscreen.tap(Math.round(+W*0.93),Math.round(+H*0.825)); await page.waitForTimeout(1500); await shot('70-cat0');
console.log(await page.evaluate(()=>[...document.querySelectorAll('.ui-panel button')].filter(b=>b.getBoundingClientRect().width>0).map(b=>b.textContent.trim().slice(0,14)+'@'+Math.round(b.getBoundingClientRect().x)+','+Math.round(b.getBoundingClientRect().y)).slice(0,24).join('|')));
for(let i=1;i<=6;i++){ await page.touchscreen.tap(20+i*40,132); await page.waitForTimeout(900); await shot('70-cat'+i); }
console.log('LOG',log.join('\n')); await t.b.close();
