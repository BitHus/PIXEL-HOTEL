import {chromium,ARGS,open,maker} from './_t4d2_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,touch,tapB,btn}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(6000);
const drag=async(x0,y0,x1,y1,ms)=>{await touch('touchStart',[{x:x0,y:y0,id:1}]);for(let i=1;i<=10;i++){await touch('touchMove',[{x:x0+(x1-x0)*i/10,y:y0+(y1-y0)*i/10,id:1}]);await page.waitForTimeout(ms/10);}await touch('touchEnd',[]);};
await drag(60,H*0.82,60,H*0.72,1500); await page.waitForTimeout(3500);
const ring=await page.evaluate(()=>{const r=document.querySelector('.guide-ring');if(!r)return null;const b=r.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2,b.width]});
console.log('ring',ring); await shot('d01-peek');
if(ring) await page.touchscreen.tap(ring[0],ring[1]);
await page.waitForTimeout(500);
for(const t of [3,6,9]){await page.waitForTimeout(3000);await shot('d02-'+t); console.log(t,await txt(160));}
console.log(await page.evaluate(()=>window.__ph3d.places.current&&JSON.stringify(window.__ph3d.places.current())));
console.log(log); await b.close();
