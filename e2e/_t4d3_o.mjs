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
await page.evaluate(()=>window.__ph3d.tavern.openClaw()); await page.waitForTimeout(2000);
await page.touchscreen.tap(W/2,440);
for(let i=0;i<8;i++){await page.waitForTimeout(700);await shot('o'+i);const bs=await page.evaluate(()=>[...document.querySelectorAll('.claw3d button, [class*=claw] button')].filter(b=>b.getBoundingClientRect().width>0).map(b=>b.innerText.trim().slice(0,20)+'@'+Math.round(b.getBoundingClientRect().x)+','+Math.round(b.getBoundingClientRect().y)+' '+Math.round(b.getBoundingClientRect().width)+'x'+Math.round(b.getBoundingClientRect().height)).join(' ; '));console.log(i,bs);}
console.log(log);await b.close();
