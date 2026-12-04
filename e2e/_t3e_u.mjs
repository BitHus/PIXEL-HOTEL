import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,log}=t;
console.log(await page.evaluate(async()=>{const a=window.__ph3d.api; const out=[]; for(const [u,x,y] of [[10,144,288],[11,144,352],[9,112,320]]){ const r=await a.moveItem(u,{center:{x,y},facing:'down',snap:true}); out.push(JSON.stringify(r).slice(0,80)); } return out.join(' | ')}));
await page.waitForTimeout(1500); await shot('50-boxed');
await page.touchscreen.tap(382,810); await page.waitForTimeout(2500); await shot('50-build');
console.log(await page.evaluate(()=>[...document.querySelectorAll('.toast,[class*=toast],[class*=aisle]')].map(e=>e.textContent.trim().slice(0,100)).join('|')));
console.log('LOG',log.join('\n')); await t.b.close();
