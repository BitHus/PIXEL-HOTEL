import {chromium,ARGS,open,maker} from './_t4d_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H,{letters:false}); const {page,shot,log,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(6000);
const drag=async(x0,y0,x1,y1,ms)=>{await touch('touchStart',[{x:x0,y:y0,id:1}]);for(let i=1;i<=10;i++){await touch('touchMove',[{x:x0+(x1-x0)*i/10,y:y0+(y1-y0)*i/10,id:1}]);await page.waitForTimeout(ms/10);}await touch('touchEnd',[]);};
await drag(80,750,160,650,2000); await page.waitForTimeout(2500);
const ring=await page.evaluate(()=>{const r=document.querySelector('.guide-ring').getBoundingClientRect();return [r.x+22,r.y+22]});
console.log('ring',ring);
await shot('e-peek'); await page.touchscreen.tap(W-20,338*H/915);
for(const t of [2,4,6,8,10]){await page.waitForTimeout(2000);await shot('e-tap-'+t);
console.log(t,(await page.evaluate(()=>document.body.innerText)).replace(/\n/g,' | ').slice(0,200));}
console.log(log);
await b.close();
