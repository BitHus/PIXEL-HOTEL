import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,log}=t;
await shot('80-first');
const box=await page.evaluate(()=>{const e=document.querySelector('.letter-env'); if(!e) return null; const b=e.getBoundingClientRect(); return [b.x+b.width/2,b.y+b.height/2]});
console.log('env',box);
if(box){ await page.touchscreen.tap(box[0],box[1]); await page.waitForTimeout(2500); await shot('80-letter'); console.log(await page.evaluate(()=>[...document.querySelectorAll('.ui-panel, [class*=letter]')].filter(e=>e.getBoundingClientRect().width>0).map(e=>e.innerText.replace(/\n/g,' / ').slice(0,700)).join('==')));}
await t.b.close();
