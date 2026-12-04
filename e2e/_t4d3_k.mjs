import {chromium,ARGS,open,toTavern} from './_t4d3_lib2.mjs';
import {pinch} from './_t4d3_lib3.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt}=a;
await toTavern(a,W);
const r=await page.evaluate(async()=>{const api=window.__ph3d.api;api.debugGiveFurniture(['claw_cabinet']);
 const it=api.state.items.filter(i=>i.typeId==='claw_cabinet').pop();
 const out=[];for(const [x,y] of [[96,240],[64,200],[96,300],[300,300],[200,300],[160,200],[450,300]]){const res=await api.placeItem(it.uid,{center:{x,y},facing:'down',snap:'grid'});out.push([x,y,!!res]);if(res)break;}
 return JSON.stringify([it.uid,out]);});
console.log(r);console.log(await page.evaluate(()=>JSON.stringify(window.__ph3d.api.state.items.filter(i=>i.typeId==='claw_cabinet'))));
await page.waitForTimeout(2000);await pinch(a,W,H,-1,1);await shot('k01-placed');
console.log(log);await b.close();
