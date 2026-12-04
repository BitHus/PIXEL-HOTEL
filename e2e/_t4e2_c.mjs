import {chromium,ARGS,open,newGame} from './_t4e2_lib.mjs';
const W=+process.argv[2]||360,H=+process.argv[3]||780;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,touch,shot,log}=a;
await newGame(page,'?e2e&autocarry=1');
const P={x:Math.round(W/2),y:Math.round(H*0.62),id:1};
let n=0;
for(let round=0;round<400&&n<3;round++){
  const g=await page.evaluate(async()=>{const v=await window.__ph3d.api.getTavern(); const x=v.guests.find(g=>g.order); return x?{id:x.id}:null;});
  if(!g){await page.waitForTimeout(2000);continue;}
  await page.evaluate(id=>window.__ph3d.api.serveGuest(id),g.id);
  let ok=false; for(let i=0;i<30&&!ok;i++){await page.waitForTimeout(400); ok=await page.evaluate(()=>{const e=document.querySelector('.pour3d');return !!e&&!e.hidden;});}
  if(!ok){console.log('no gauge');continue;}
  await touch('touchStart',[P]); await page.waitForTimeout(930); await touch('touchEnd',[]); n++;
  await page.waitForTimeout(250);
  console.log('pour',n,await page.evaluate(()=>document.querySelector('.pour3d-grade')?.innerText.replace(/\n/g,' ')+' | streak '+document.querySelector('.pour3d-streak')?.innerText+' | '+(document.querySelector('.pour3d-streak')?.getBoundingClientRect().x)));
  await shot('c-pour'+n);
  await page.waitForTimeout(4500);
}
console.log('streak rect',await page.evaluate(()=>{const e=document.querySelector('.pour3d-streak');const r=e?.getBoundingClientRect();return r&&[r.x,r.y,r.width,r.height,getComputedStyle(e).overflow]}));
// Settings
await page.getByRole('button',{name:'Menu (M)'}).tap(); await page.waitForTimeout(600);
const set=page.getByText('Settings',{exact:false}).first(); await set.tap(); await page.waitForTimeout(800);
console.log('one-tap row',await page.evaluate(()=>(document.body.innerText.match(/One-tap carry[\s\S]{0,120}/)||['NONE'])[0]));
await page.getByText('Controls',{exact:true}).first().tap().catch(()=>{}); await page.waitForTimeout(500);
await shot('c-settings');
console.log('one-tap row2',await page.evaluate(()=>(document.body.innerText.match(/One-tap carry[\s\S]{0,120}/)||['NONE'])[0]));
console.log('log',log);
await b.close();
