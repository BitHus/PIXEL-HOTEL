import { start } from './_t3dec_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,tap,log,hud}=t;
const cl=page.locator("#ui button:visible",{hasText:/^Close$/}).first(); if(await cl.count()) await tap(cl);
await page.waitForTimeout(500);
await tap(page.locator("button.icon-btn[aria-label^=Worlds]").first()); await page.waitForTimeout(1200);
await shot('50-worlds');
const cards=await page.locator('button:visible').evaluateAll(es=>es.map(e=>e.textContent.trim().slice(0,40)).filter(x=>x.length>6));
console.log(cards.join('\n'));
const sq=page.locator('button:visible',{hasText:new RegExp(process.env.CARD||'square|market','i')}).first();
if(await sq.count()){await tap(sq); await page.waitForTimeout(7000); await shot('51-square'); console.log('body',await page.evaluate(()=>document.body.className)); console.log(await hud());}
console.log('LOG',log.join('\n')); await t.b.close();
