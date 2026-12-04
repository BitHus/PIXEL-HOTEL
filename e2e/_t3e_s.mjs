import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,log}=t;
const tv=()=>page.evaluate(async()=>{const s=await window.__ph3d.api.getTavern(); return {guests:(s.guests||[]).map(g=>({id:g.id,o:g.order&&g.order.item})),tray:s.tray,q:s.serveQueue,crumbs:s.crumbs,cheer:s.house.cheer}});
let s0;
for(let i=0;i<40;i++){ s0=await tv(); if(s0.guests.find(x=>x.o)) break; await page.waitForTimeout(5000); }
const g=s0.guests.find(x=>x.o);
console.log('serve',await page.evaluate(id=>window.__ph3d.api.serveGuest(id),g.id));
await page.waitForTimeout(6000); await shot('40-pourwait');
console.log('pour',await page.evaluate(()=>window.__ph3d.api.pourHeld(1000)));
await page.waitForTimeout(800); await shot('40-tray'); console.log(JSON.stringify(await tv()));
console.log('carry',await page.evaluate(id=>window.__ph3d.api.carryHeld(id),g.id));
for(let i=0;i<4;i++){ await page.waitForTimeout(1200); await shot('41-c'+i); }
for(let i=0;i<14;i++){ await page.waitForTimeout(3000); const s=await tv(); if(i%2==0) await shot('42-e'+i); console.log(i,JSON.stringify(s)); }
console.log('LOG',log.join('\n')); await t.b.close();
