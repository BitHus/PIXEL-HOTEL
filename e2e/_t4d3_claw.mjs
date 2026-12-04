import {chromium,ARGS,open,toTavern} from './_t4d3_lib2.mjs';
import {idealInput,clawLanding} from '../shared/src/clawMotion.ts';
const b=await chromium.launch(ARGS);
const a=await open(b,412,915); const {page,log}=a;
await toTavern(a,412);
const gauss=()=>{let u=0,v=0;while(!u)u=Math.random();v=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);};
let day=0; const prof=[['pro 40ms',40],['good 80ms',80],['casual 130ms',130],['poor 220ms',220]];
const res={};
for(const [name,sig] of prof){ const outs={}; let wins=0,n=0;
 for(let t=0;t<12;t++){
  if(t%3===0){day++; await page.evaluate(d=>{window.__ph3d.api.now=()=>Date.now()+d*864e5;},day);}
  const view=await page.evaluate(()=>window.__ph3d.api.getClaw(new Date().getTimezoneOffset()));
  // pick the easiest prize (lowest hold) like a sensible player, ring win radius
  const pr=[...view.prizes].sort((p,q)=>p.hold-q.hold)[t%view.prizes.length>2?0:t%3];
  const ideal=idealInput(pr.x,pr.z);
  const inp={xMs:Math.max(50,ideal.xMs+gauss()*sig),zMs:Math.max(50,ideal.zMs+gauss()*sig),dropMs:Math.max(50,ideal.dropMs+gauss()*sig)};
  const r=await page.evaluate(([i])=>window.__ph3d.api.playClaw(i,new Date().getTimezoneOffset()),[inp]);
  const o=r.refused?('refused '+r.refused):r.outcome; const key=typeof o==='object'?JSON.stringify(o).slice(0,30):String(o);
  outs[key]=(outs[key]||0)+1; n++; if(r.prize)wins++;
 }
 res[name]={n,wins,outs}; console.log(name,JSON.stringify(res[name]));
}
console.log(log); await b.close();
