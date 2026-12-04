import {chromium,ARGS,open,newGame} from './_t4e2_lib.mjs';
const W=360,H=780;
const b=await chromium.launch(ARGS);
let a=await open(b,W,H); await newGame(a.page,'?e2e');
const raw=await a.page.evaluate(()=>localStorage.getItem('ph3d:pixel-hotel.save.v53')); const j=JSON.parse(raw); await a.ctx.close();
j.state.tavern.taps=j.state.tavern.taps.map(t=>({...t,mugs:1}));
a=await open(b,W,H,JSON.stringify(j)); const {page,shot,log}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(7000);
for(const t of ['Continue','Thanks']){const l=page.locator(`button:visible:has-text("${t}")`).first(); if(await l.count()){await l.tap().catch(()=>{}); await page.waitForTimeout(1200);}}
let g=null; for(let i=0;i<100&&!g;i++){g=await page.evaluate(async()=>{const v=await window.__ph3d.api.getTavern();const x=v.guests.find(g=>g.order);return x?{id:x.id}:null}); if(!g)await page.waitForTimeout(1500);}
console.log('guest',g);
await shot('k-guest');

const P={x:180,y:480,id:1};
const cdp=a.touch;
async function pour(id){await page.evaluate(i=>window.__ph3d.api.serveGuest(i),id); for(let i=0;i<30;i++){await page.waitForTimeout(400); if(await page.evaluate(()=>{const e=document.querySelector('.pour3d');return !!e&&!e.hidden;}))break;} await cdp('touchStart',[P]); await page.waitForTimeout(950); await cdp('touchEnd',[]); await page.waitForTimeout(1500);}
await pour(g.id);
let g2=null; for(let i=0;i<100&&!g2;i++){g2=await page.evaluate(async(id)=>{const v=await window.__ph3d.api.getTavern();const x=v.guests.find(g=>g.order&&g.id!==id);return x?{id:x.id}:null},g.id); if(!g2)await page.waitForTimeout(1500);}
console.log('g2',g2);
await page.evaluate(i=>window.__ph3d.api.serveGuest(i),g2.id);
await page.waitForTimeout(3500); await shot('k-after-serve');
console.log('toast',await page.evaluate(()=>[...document.querySelectorAll('.toast,[class*=toast]')].filter(e=>e.getBoundingClientRect().width).map(e=>e.className+': '+e.innerText.replace(/\n/g,'|')+' '+Math.round(e.getBoundingClientRect().height)).join('\n')));
console.log('btns',await page.evaluate(()=>[...document.querySelectorAll('.toast button,[class*=toast] button')].map(e=>e.innerText+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height))));
console.log('log',log); await b.close();
