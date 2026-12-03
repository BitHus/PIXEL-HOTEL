import { start } from './_t3dec_lib.mjs';
const [,, key, W, H, q='?e2e'] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,tap,log}=t;
const cl=page.locator("#ui button:visible",{hasText:/^Close$/}).first(); if(await cl.count()) await tap(cl);
await page.waitForTimeout(500);
console.log('ph3d', await page.evaluate(()=>!!window.__ph3d));
await page.evaluate(()=>{const a=window.__ph3d.api;a.state={...a.state,player:{...a.state.player,gear:[...(a.state.player.gear||[]),'bucket']}};});
await page.evaluate(()=>void window.__ph3d.places.useDoor('tavern_to_garden'));
await page.waitForTimeout(7000);
console.log('realm', await page.evaluate(()=>window.__ph3d.realm.active));
await shot('30-realm');
const mouseTap=async(p)=>{await page.mouse.move(p.x,p.y);await page.mouse.down();await page.waitForTimeout(60);await page.mouse.up();};
const tops=await page.evaluate(()=>{const r=window.__ph3d.realm.e2e,g=r.grid,f=r.feet,out=[];for(let z=g.z0;z<g.z0+g.size;z++)for(let x=g.x0;x<g.x0+g.size;x++)for(let y=g.h-2;y>0;y--)if(g.cells[(y*g.d+z)*g.w+x]===255){if(g.cells[((y+1)*g.d+z)*g.w+x]!==255)out.push({x,y,z,d:Math.hypot(x+.5-f.x,z+.5-f.z)});break;}return out.sort((a,b)=>a.d-b.d);});
console.log('water cols',tops.length, JSON.stringify(tops[0]));
console.log('water', JSON.stringify(await page.evaluate(()=>window.__ph3d.realm.e2e.water())));
if(tops.length){
 const mid=tops.reduce((a,c)=>({x:a.x+c.x/tops.length,z:a.z+c.z/tops.length}),{x:0,z:0});
 const west=Math.min(...tops.map(t=>t.x))-2;
 console.log('walk',await page.evaluate((c)=>Promise.race([window.__ph3d.realm.e2e.walkNear(c.x,c.y+1,c.z),new Promise(ok=>setTimeout(()=>ok('timeout'),9000))]),{x:west,y:tops[0].y,z:Math.round(mid.z)}));
 await page.waitForTimeout(3500);
 await page.evaluate(()=>window.__ph3d.realm.zoom(1.25)); await page.waitForTimeout(1500);
 await shot('31-water');
 console.log('hotbar', await page.evaluate(()=>[...document.querySelectorAll('.hotbar-slot')].map(s=>s.className.replace('hotbar-slot','').trim()+(s.querySelector('img')&&!s.querySelector('img').hidden?'[img]':'')).join(' | ')));
 const slot=page.locator('.hotbar-slot.tool-slot').first();
 if(await slot.count()){const bx=await slot.boundingBox();await mouseTap({x:bx.x+bx.width/2,y:bx.y+bx.height/2});await page.waitForTimeout(400);
   const sp=await page.evaluate(()=>{const r=window.__ph3d.realm.e2e;const t=window.__ph3d.realm.e2e;return null});
   const cell=(await page.evaluate(()=>{const r=window.__ph3d.realm.e2e,g=r.grid,f=r.feet;let best=null;for(let z=g.z0;z<g.z0+g.size;z++)for(let x=g.x0;x<g.x0+g.size;x++)for(let y=g.h-2;y>0;y--)if(g.cells[(y*g.d+z)*g.w+x]===255){const d=Math.hypot(x+.5-f.x,z+.5-f.z);if(!best||d<best.d)best={x,y,z,d};break;}return best;}));
   const p=await page.evaluate((c)=>window.__ph3d.realm.e2e.screenOf(c.x,c.y,c.z,[0,1,0]),cell);
   console.log('screen',JSON.stringify(p),'cell',JSON.stringify(cell));
   await mouseTap(p); await page.waitForTimeout(4000);
   console.log('bucket after scoop', JSON.stringify(await page.evaluate(()=>window.__ph3d.realm.e2e.water().bucket)));
   await shot('32-scoop');
 }
 // fishing: empty hand tap

 await mouseTap({x:90,y:887}); await page.waitForTimeout(500);
 const cell2=(await page.evaluate(()=>{const r=window.__ph3d.realm.e2e,g=r.grid,f=r.feet;let best=null;for(let z=g.z0;z<g.z0+g.size;z++)for(let x=g.x0;x<g.x0+g.size;x++)for(let y=g.h-2;y>0;y--)if(g.cells[(y*g.d+z)*g.w+x]===255){const d=Math.hypot(x+.5-f.x,z+.5-f.z);if(!best||d<best.d)best={x,y,z,d};break;}return best;}));
 const p2=await page.evaluate((c)=>window.__ph3d.realm.e2e.screenOf(c.x,c.y,c.z,[0,1,0]),cell2);
 await mouseTap(p2); await page.waitForTimeout(3500); await shot('33-cast');
 const toastTxt=()=>page.evaluate(()=>[...document.querySelectorAll('[class*=toast]')].map(e=>e.textContent.trim()).join(' || '));
 console.log('toast after cast', await toastTxt());
 await page.waitForTimeout(6000); await shot('34-cast2');
 console.log('toast2', await toastTxt());
}
console.log('LOG',log.join('\n')); await t.b.close();
