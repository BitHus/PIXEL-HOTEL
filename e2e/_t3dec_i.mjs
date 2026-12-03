import { start } from './_t3dec_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,tap,log}=t;
const cl=page.locator("#ui button:visible",{hasText:/^Close$/}).first(); if(await cl.count()) await tap(cl);
await page.waitForTimeout(500);
await tap(page.locator(".hud3d-chip").first()); await page.waitForTimeout(1800); await shot('62-avatar');
console.log(await page.evaluate(()=>[...document.querySelectorAll('button:not([hidden])')].filter(e=>e.getBoundingClientRect().width>0).map(e=>e.textContent.trim().slice(0,16)).join('|')));
for(const n of ['Hair','Top','Legs','Shoes','Hat','Outer']){const b=page.locator('button:visible',{hasText:new RegExp('^'+n+'$')}).first(); if(await b.count()){await tap(b);await page.waitForTimeout(800);await shot('63-av-'+n);} else console.log('no av tab',n);}
console.log('LOG',log.join('\n')); await t.b.close();
