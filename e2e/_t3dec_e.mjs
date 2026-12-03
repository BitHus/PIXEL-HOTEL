import { start } from './_t3dec_lib.mjs';
const [,, key, W, H, q, mobile='1'] = process.argv;
const t = await start(key,+W,+H,q,mobile==='1'); const {page,shot,tap,log,hud}=t;
const cl=page.locator("#ui button:visible",{hasText:/^Close$/}).first(); if(await cl.count()) await tap(cl);
await page.waitForTimeout(800);
await shot('40-tavern');
console.log('HUD\n'+await hud());
console.log('body', await page.evaluate(()=>document.body.className));
// ui overflow
console.log('overflow', await page.evaluate(()=>[...document.querySelectorAll('#ui *')].filter(e=>{const b=e.getBoundingClientRect();const cs=getComputedStyle(e);return b.width>0&&cs.visibility!=='hidden'&&cs.display!=='none'&&(b.right>innerWidth+2||b.left<-2)}).map(e=>e.className+' '+Math.round(e.getBoundingClientRect().right)).slice(0,10)));
if(process.env.REALM){
 await page.evaluate(()=>void window.__ph3d.places.useDoor('tavern_to_garden')); await page.waitForTimeout(7000); await shot('41-realm');
}
console.log('LOG',log.join('\n')); await t.b.close();
