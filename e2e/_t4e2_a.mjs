import {chromium,ARGS,open,newGame} from './_t4e2_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915, q=process.argv[4]||'?e2e';
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,touch,shot,log}=a;
await newGame(page,q);
const tag=q.includes('autocarry')?'ac':'';
await shot(tag+'01-start');
// wait for a guest with order
let g=null;
for(let i=0;i<120&&!g;i++){ g=await page.evaluate(async()=>{const v=await window.__ph3d.api.getTavern(); const x=v.guests.find(g=>g.order); return x?{id:x.id,order:x.order,state:x.state}:null;}); if(!g) await page.waitForTimeout(1500);}
console.log('guest',JSON.stringify(g));
if(g){ await shot(tag+'02-guest');
 console.log('markers',await page.evaluate(()=>[...document.querySelectorAll('[class*=order],[class*=chip],[class*=marker]')].slice(0,12).map(e=>e.className+'|'+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)).join('\n')));
 await page.evaluate(id=>window.__ph3d.api.serveGuest(id),g.id);
 let ready=false; for(let i=0;i<40&&!ready;i++){await page.waitForTimeout(500); ready=await page.evaluate(()=>{const e=document.querySelector('.pour3d');return !!e&&!e.hidden;});}
 console.log('gauge shown',ready); await shot(tag+'03-gauge-wait');
 console.log('gauge',await page.evaluate(()=>{const e=document.querySelector('.pour3d');const r=e.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height),e.innerText.replace(/\s+/g,' ')]}));
 const P={x:Math.round(W/2),y:Math.round(H*0.6),id:1};
 await touch('touchStart',[P]);
 for(const t of [300,350,250,200,150]){await page.waitForTimeout(t); const cue=await page.evaluate(()=>document.querySelector('.pour3d-cue')?.innerText); console.log('cue',cue); await shot(tag+'04-hold-'+cue?.replace(/\W/g,''));}
 await touch('touchEnd',[]);
 await page.waitForTimeout(250); await shot(tag+'05-release');
 console.log('grade',await page.evaluate(()=>[...document.querySelectorAll('[class*=pour3d]')].map(e=>e.className+':'+e.innerText).join(' | ')));
 await page.waitForTimeout(800); await shot(tag+'06-after');
 console.log('tray',JSON.stringify(await page.evaluate(async()=>(await window.__ph3d.api.getTavern()).tray)));
 console.log('trayDom',await page.evaluate(()=>[...document.querySelectorAll('[class*=tray]')].map(e=>e.className+'|'+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)).join('\n')));
 await page.waitForTimeout(2500); await shot(tag+'07-later');
 console.log('guest after',JSON.stringify(await page.evaluate(async()=>(await window.__ph3d.api.getTavern()).guests.map(g=>[g.id,g.state,!!g.order,g.carry]))));
}
console.log('log',log);
await b.close();
