import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,tap,log}=t;
await page.touchscreen.tap(382,693); await page.waitForTimeout(1500);
await page.evaluate(()=>{const e=[...document.querySelectorAll('#ui button')].filter(b=>/^Castle Square/.test(b.textContent.trim())&&b.getBoundingClientRect().width>0).pop(); e.click();});
await page.waitForTimeout(6000);
console.log(await page.evaluate(()=>Object.keys(window.__ph3d.places||{}).join(',')));
for(const id of ['odd_shelf','plank_peg','parcel_counter']){
  const r=await page.evaluate(async(id)=>{try{await window.__ph3d.places.square.talk(id); return 'ok'}catch(e){return String(e)}},id);
  await page.waitForTimeout(5000); console.log(id,r); await shot('11-'+id);
  console.log((await page.evaluate(()=>[...document.querySelectorAll('.ui-panel')].filter(e=>e.getBoundingClientRect().width>0).map(e=>e.innerText.slice(0,900)).join('=='))).replace(/\n/g,' / '));
  const c=page.locator('#ui button:visible',{hasText:'✗'}).first(); if(await c.count()) await c.tap(); await page.waitForTimeout(500);
}
console.log('LOG',log.join('\n')); await t.b.close();
