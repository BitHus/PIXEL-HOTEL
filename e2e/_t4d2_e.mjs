import {chromium,ARGS,open,maker} from './_t4d2_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,touch,tapB,btn}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(6000);
const drag=async(x0,y0,x1,y1,ms)=>{await touch('touchStart',[{x:x0,y:y0,id:1}]);for(let i=1;i<=10;i++){await touch('touchMove',[{x:x0+(x1-x0)*i/10,y:y0+(y1-y0)*i/10,id:1}]);await page.waitForTimeout(ms/10);}await touch('touchEnd',[]);};
await drag(60,H*0.82,60,H*0.72,1500);
for(const t of [1,3,6,9]){await page.waitForTimeout(t==1?1000:2500); console.log(t,await page.evaluate(()=>[...document.querySelectorAll('[class*=guide]')].map(e=>e.className+':'+Math.round(e.getBoundingClientRect().x)+','+Math.round(e.getBoundingClientRect().y)+','+getComputedStyle(e).opacity).join(' ; '))); await shot('e0'+t);}
await b.close();
