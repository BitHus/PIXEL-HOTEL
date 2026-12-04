import fs from 'fs'; import {chromium,ARGS,open,maker} from './_t4d_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H,{letters:false}); const {page,shot,log,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(6000);
const drag=async(x0,y0,x1,y1,ms)=>{await touch('touchStart',[{x:x0,y:y0,id:1}]);for(let i=1;i<=10;i++){await touch('touchMove',[{x:x0+(x1-x0)*i/10,y:y0+(y1-y0)*i/10,id:1}]);await page.waitForTimeout(ms/10);}await touch('touchEnd',[]);};
await drag(80,750,160,650,2000); await page.waitForTimeout(2500);
await page.touchscreen.tap(Math.min(396,W-16),338*H/915); await page.waitForTimeout(7000);
await page.evaluate(()=>{window.__samp=[];const f=()=>{const e=[...document.querySelectorAll('.wm-order')].map(x=>{const r=x.getBoundingClientRect();return [r.x,r.y]});const n=document.querySelector('.nameplate,.np3d,[class*=nameplate]');window.__samp.push([performance.now(),e.filter(p=>p[0]>0)]);window.__raf=requestAnimationFrame(f)};f()});
const an=async(label)=>{const s=await page.evaluate(()=>{cancelAnimationFrame(window.__raf);const s=window.__samp;window.__samp=[];return s});
 // follow mark 0 across frames
 const pts=s.map(x=>x[1][0]).filter(Boolean); let rev=0,maxJump=0; let dx0=0,dy0=0;
 for(let i=1;i<pts.length;i++){const dx=pts[i][0]-pts[i-1][0],dy=pts[i][1]-pts[i-1][1];maxJump=Math.max(maxJump,Math.hypot(dx,dy)); if(i>1&&((dx*dx0<-0.25&&Math.abs(dx)>0.5&&Math.abs(dx0)>0.5)||(dy*dy0<-0.25&&Math.abs(dy)>0.5&&Math.abs(dy0)>0.5)))rev++; dx0=dx;dy0=dy;}
 console.log(label,'frames',s.length,'markframes',pts.length,'reversals',rev,'maxJump',maxJump.toFixed(1),'first',pts[0],'last',pts[pts.length-1]);
 await page.evaluate(()=>{window.__samp=[];const f=()=>{const e=[...document.querySelectorAll('.wm-order')].map(x=>{const r=x.getBoundingClientRect();return [r.x,r.y]});window.__samp.push([performance.now(),e.filter(p=>p[0]>0)]);window.__raf=requestAnimationFrame(f)};f()});};
await page.waitForTimeout(500); await an('idle');
await page.keyboard.press('z'); await page.waitForTimeout(1200); await an('Z key');
await page.keyboard.press('c'); await page.waitForTimeout(1200); await an('C key');
await touch('touchStart',[{x:150,y:450,id:1},{x:260,y:450,id:2}]);for(let i=1;i<=20;i++){const a=i*0.05;await touch('touchMove',[{x:205-55*Math.cos(a),y:450-55*Math.sin(a),id:1},{x:205+55*Math.cos(a),y:450+55*Math.sin(a),id:2}]);await page.waitForTimeout(30);}await touch('touchEnd',[]);
await page.waitForTimeout(800); await an('twist');
// drag rotate PC style: right-drag
await page.mouse.move(200,400);await page.mouse.down({button:'right'});for(let i=0;i<20;i++){await page.mouse.move(200+i*6,400);await page.waitForTimeout(25);}await page.mouse.up({button:'right'});
await page.waitForTimeout(800); await an('rightdrag');
await shot('m01-after'); console.log(log); await b.close();
