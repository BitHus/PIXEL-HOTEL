import fs from 'fs'; import {chromium,ARGS,open,maker} from './_t4d_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H,{letters:false}); const {page,shot,log,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(6000);
await page.screenshot({path:`../docs/tester-4dec-day/${W}-n01-hud-sq-2x.png`,clip:{x:W-76,y:40,width:76,height:240}});
const drag=async(x0,y0,x1,y1,ms)=>{await touch('touchStart',[{x:x0,y:y0,id:1}]);for(let i=1;i<=10;i++){await touch('touchMove',[{x:x0+(x1-x0)*i/10,y:y0+(y1-y0)*i/10,id:1}]);await page.waitForTimeout(ms/10);}await touch('touchEnd',[]);};
await drag(80,750,160,650,2000); await page.waitForTimeout(2500);
await page.touchscreen.tap(Math.min(396,W-16),338*H/915); await page.waitForTimeout(7000);
await page.screenshot({path:`../docs/tester-4dec-day/${W}-n02-hud-tav-2x.png`,clip:{x:W-76,y:40,width:76,height:240}});
await page.screenshot({path:`../docs/tester-4dec-day/${W}-n03-pick-2x.png`,clip:{x:W/2-70,y:H-90,width:140,height:90}});
await page.screenshot({path:`../docs/tester-4dec-day/${W}-n04-topleft-2x.png`,clip:{x:0,y:0,width:140,height:170}});
console.log(await page.evaluate(()=>[...document.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().width>0).map(e=>{const r=e.getBoundingClientRect();return (e.getAttribute('aria-label')||e.innerText).slice(0,22)+' '+Math.round(r.width)+'x'+Math.round(r.height)+'@'+Math.round(r.x)+','+Math.round(r.y)}).join('\n')));
// letter
await page.touchscreen.tap(30,130); await page.waitForTimeout(1200); await shot('n05-letter');
console.log((await page.evaluate(()=>document.body.innerText)).replace(/\n/g,' | ').slice(0,500));
console.log(log); await b.close();
