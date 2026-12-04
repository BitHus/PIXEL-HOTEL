import {chromium,ARGS,open,toTavern,walkTavern} from './_t4d3_lib2.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt}=a;
await toTavern(a,W);
await page.evaluate(async()=>{const api=window.__ph3d.api;api.debugGiveFurniture(['claw_cabinet']);
 const it=api.state.items.filter(i=>i.typeId==='claw_cabinet').pop();
 await api.placeItem(it.uid,{center:{x:96,y:240},facing:'down',snap:'grid'});});
await page.waitForTimeout(1500);
await page.reload(); await page.waitForTimeout(6000);
await walkTavern(a);
const sel=()=>page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(b=>/START|STOP|DROP|AGAIN|Try|Close/i.test(b.innerText)&&b.getBoundingClientRect().width>100&&b.getBoundingClientRect().height>40);if(!b)return null;const r=b.getBoundingClientRect();return {t:b.innerText.trim(),x:r.x+r.width/2,y:r.y+r.height/2}});
await page.evaluate(()=>window.__ph3d.tavern.openClaw()); await page.waitForTimeout(2000);
let s=await sel(); console.log(s); await page.touchscreen.tap(s.x,s.y);
const t0=Date.now(); let n=0;
const delays=[1400,1100,900];
for(let st=0;st<3;st++){
  await page.waitForTimeout(delays[st]); s=await sel(); console.log('press',st,s&&s.t,Date.now()-t0); await shot('p'+st+'a'); if(s) await page.touchscreen.tap(s.x,s.y);
}
for(let i=0;i<12;i++){await page.waitForTimeout(700);if(i%2==0)await shot('pr'+i);}
console.log(await txt(300)); s=await sel(); console.log(s);
console.log(log);await b.close();
