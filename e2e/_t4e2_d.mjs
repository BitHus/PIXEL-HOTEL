import {chromium,ARGS,open,newGame} from './_t4e2_lib.mjs';
const W=+process.argv[2]||360,H=+process.argv[3]||780, q=process.argv[4]||'?e2e&autocarry=1', tag=process.argv[5]||'d';
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,touch,shot,log}=a;
await newGame(page,q);
const P={x:Math.round(W/2),y:Math.round(H*0.62),id:1};
let n=0;
for(let round=0;round<400&&n<3;round++){
  const g=await page.evaluate(async()=>{const v=await window.__ph3d.api.getTavern(); const x=v.guests.find(g=>g.order); return x?{id:x.id}:null;});
  if(!g){await page.waitForTimeout(2000);continue;}
  await page.evaluate(id=>window.__ph3d.api.serveGuest(id),g.id);
  let ok=false; for(let i=0;i<30&&!ok;i++){await page.waitForTimeout(400); ok=await page.evaluate(()=>{const e=document.querySelector('.pour3d');return !!e&&!e.hidden;});}
  if(!ok)continue;
  n++;
  await touch('touchStart',[P]);
  await page.waitForTimeout(500);
  if(n==3){ await shot(tag+'-hold3'); console.log('streak vis',await page.evaluate(()=>{const e=document.querySelector('.pour3d-streak');const r=e.getBoundingClientRect();return [e.innerText,r.x,r.y,r.width,r.height]})); }
  await page.waitForTimeout(430); await touch('touchEnd',[]);
  for(let k=0;k<6;k++){await page.waitForTimeout(1000); console.log('pour',n,'t',k,await page.evaluate(async()=>{const v=await window.__ph3d.api.getTavern();return 'tray '+v.tray.length+' orders '+v.guests.filter(g=>g.order).length})); }
}
console.log('log',log); await b.close();
