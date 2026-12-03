import { start } from './_t3dec_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,tap,log}=t;
const cl=page.locator("#ui button:visible",{hasText:/^Close$/}).first(); if(await cl.count()) await tap(cl);
await page.waitForTimeout(500);
await tap(page.locator("button.icon-btn[aria-label^=Catalog]").first()); await page.waitForTimeout(1500);
await shot('60-catalog');
for(const n of ['Tavern','Decor','Blocks','Seeds','Clothes','Packs']){const b=page.locator('button:visible',{hasText:new RegExp('^'+n+'$')}).first(); if(await b.count()){await tap(b);await page.waitForTimeout(900);await shot('61-cat-'+n);} else console.log('no tab',n);}
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
await tap(page.locator("button[aria-label^=Avatar]").first()); await page.waitForTimeout(1500); await shot('62-avatar');
for(const n of ['Hair','Top','Legs','Shoes','Hat','Outer']){const b=page.locator('button:visible',{hasText:new RegExp('^'+n+'$')}).first(); if(await b.count()){await tap(b);await page.waitForTimeout(700);await shot('63-av-'+n);} else console.log('no av tab',n);}
console.log('LOG',log.join('\n')); await t.b.close();
