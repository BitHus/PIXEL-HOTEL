import fs from 'fs'; import {chromium,ARGS,open,maker} from './_t4d_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H,{letters:false}); const {page,shot,log,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(6000);
const drag=async(x0,y0,x1,y1,ms)=>{await touch('touchStart',[{x:x0,y:y0,id:1}]);for(let i=1;i<=10;i++){await touch('touchMove',[{x:x0+(x1-x0)*i/10,y:y0+(y1-y0)*i/10,id:1}]);await page.waitForTimeout(ms/10);}await touch('touchEnd',[]);};
await drag(80,750,160,650,2000); await page.waitForTimeout(2500);
await page.touchscreen.tap(Math.min(396,W-16),338*H/915); await page.waitForTimeout(7000);
await shot('i01-tavern');
let g=null;
for(let i=0;i<60&&!g;i++){ g=await page.evaluate(async()=>{const v=await window.__ph3d.api.getTavern(); const x=v.guests.find(g=>g.order); return x?{id:x.id}:null;}); if(!g) await page.waitForTimeout(1500);}
console.log('guest',g);
await page.waitForTimeout(1500); await shot('i02-guest');
console.log('marks',JSON.stringify(await page.evaluate(()=>[...document.querySelectorAll('.world-marks > *')].map(e=>{const r=e.getBoundingClientRect();return [e.className,Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]}))));
await page.evaluate(id=>window.__ph3d.api.serveGuest(id),g.id);
let ready=false; for(let i=0;i<40&&!ready;i++){await page.waitForTimeout(500); ready=await page.evaluate(()=>{const e=document.querySelector('.pour3d');return !!e&&!e.hidden;});}
console.log('gauge',ready); await shot('i03-gauge');
const P={x:Math.round(W/2),y:Math.round(H*0.6),id:1};
await touch('touchStart',[P]); await page.waitForTimeout(600); await shot('i04-hold600'); await page.waitForTimeout(400); await touch('touchEnd',[]);
await page.waitForTimeout(120); await shot('i05-release120'); await page.waitForTimeout(300); await shot('i06-release420');
await page.waitForTimeout(1500);
console.log('tray',JSON.stringify(await page.evaluate(async()=>(await window.__ph3d.api.getTavern()).tray)));
const gems0=await page.evaluate(async()=>(await window.__ph3d.api.getState?.())?.player?.gems);
await shot('i07-before-tap');
const mk=await page.evaluate(()=>[...document.querySelectorAll('.wm-order')].map(e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,e.className]}));
console.log('ordermarks',JSON.stringify(mk));
const t0=Date.now(); const pill=()=>page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>/^Coins/.test(b.getAttribute('aria-label')||''))?.innerText);
const cp=page.evaluate(id=>window.__ph3d.api.carryHeld(id),g.id); const seq=[]; let tc=null; for(let k=0;k<120;k++){ const t=Date.now()-t0; const p=await pill(); const buf=await page.screenshot({scale:'css'}); seq.push([t,p,buf]); if(tc===null&&p!==seq[0][1]) tc=t; if(tc!==null&&t>tc+1700) break; }
console.log('carry',await cp,'pillChangeAt',tc);
const base=tc??seq[seq.length-1][0]; let n=0; for(const [t,p,buf] of seq){ if(t>=base-600){ fs.writeFileSync('../docs/tester-4dec-day/'+W+'-j'+String(n++).padStart(2,'0')+'-'+(t-base)+'ms-p'+p+'.png',buf);} }
console.log(JSON.stringify(seq.map(x=>[x[0],x[1]])));
console.log(log); await b.close();
