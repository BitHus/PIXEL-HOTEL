import {chromium,ARGS,open,newGame} from './_t4e2_lib.mjs';
const W=+process.argv[2]||360,H=+process.argv[3]||780, q=process.argv[4]||'?e2e&autocarry=1';
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,touch,shot,log}=a;
await newGame(page,q);
const tag='b-';
async function waitGuest(){let g=null;for(let i=0;i<120&&!g;i++){ g=await page.evaluate(async()=>{const v=await window.__ph3d.api.getTavern(); const x=v.guests.find(g=>g.order); return x?{id:x.id,order:x.order}:null;}); if(!g) await page.waitForTimeout(1500);} return g;}
const g=await waitGuest(); console.log('guest',JSON.stringify(g));
await shot(tag+'01-guest');
console.log('chip',await page.evaluate(()=>{const e=document.querySelector('.orders-chip');const s=getComputedStyle(e);return [e.className,s.boxShadow,s.borderColor,s.outline,e.innerHTML.slice(0,200)]}));
await page.screenshot({path:`r4dec2-shots/${W}-${tag}chip-zoom.png`,clip:{x:0,y:40,width:200,height:90},scale:'device'});
await page.evaluate(id=>window.__ph3d.api.serveGuest(id),g.id);
for(let i=0;i<40;i++){await page.waitForTimeout(500); if(await page.evaluate(()=>{const e=document.querySelector('.pour3d');return !!e&&!e.hidden;}))break;}
const P={x:Math.round(W/2),y:Math.round(H*0.62),id:1};
await touch('touchStart',[P]); const t0=Date.now();
await page.waitForTimeout(940);
console.log('cue at 940',await page.evaluate(()=>document.querySelector('.pour3d-cue')?.innerText));
await shot(tag+'02-hold');
await touch('touchEnd',[]); console.log('held',Date.now()-t0);
await page.waitForTimeout(200); await shot(tag+'03-release');
console.log('pop',await page.evaluate(()=>document.querySelector('.pour3d-grade')?.innerText+' streak:'+document.querySelector('.pour3d-streak')?.innerText));
await page.waitForTimeout(250); await shot(tag+'04-arc');
await page.waitForTimeout(500); await shot(tag+'05-carry');
for(let i=0;i<8;i++){ await page.waitForTimeout(700); const s=await page.evaluate(async()=>{const v=await window.__ph3d.api.getTavern();return JSON.stringify({tray:v.tray.length,guests:v.guests.map(g=>[g.id,!!g.order,g.carry??null,g.state??null])})}); console.log(i,s);}
await shot(tag+'06-end');
console.log('toast',await page.evaluate(()=>[...document.querySelectorAll('.toast')].map(e=>e.innerText).join('|')));
console.log('log',log);
await b.close();
