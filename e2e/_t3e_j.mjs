import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q,false); const {page,shot,log}=t;
await page.mouse.click(1245,650); await page.waitForTimeout(1200);
await page.locator('#ui button:visible',{hasText:/^Castle Square/}).last().click(); await page.waitForTimeout(6000);
const panel=()=>page.evaluate(()=>[...document.querySelectorAll('.ui-panel')].filter(e=>e.getBoundingClientRect().width>0).map(e=>e.innerText.slice(0,1500)).join('==').replace(/\n/g,' / '));
for(const [n,x,y] of [['odd',935,345],['parcel',1085,430],['plank',830,70],['hoop',1190,190]]){
  await page.mouse.click(x,y); await page.waitForTimeout(6000); await shot('14-'+n); console.log(n, (await panel()).slice(0,1200));
  const c=page.locator('#ui button:visible',{hasText:'✗'}).first(); if(await c.count()) await c.click(); await page.waitForTimeout(500);
}
console.log('LOG',log.join('\n')); await t.b.close();
