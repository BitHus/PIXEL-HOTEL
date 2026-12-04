import {chromium,ARGS,open,maker} from './_t4d2_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(6000);
const drag=async(x0,y0,x1,y1,ms)=>{await touch('touchStart',[{x:x0,y:y0,id:1}]);for(let i=1;i<=10;i++){await touch('touchMove',[{x:x0+(x1-x0)*i/10,y:y0+(y1-y0)*i/10,id:1}]);await page.waitForTimeout(ms/10);}await touch('touchEnd',[]);};
await drag(60,H*0.82,60,H*0.72,1500); await page.waitForTimeout(2500);
const sc=W/412;
await page.touchscreen.tap(105*sc,150*H/915); await page.waitForTimeout(500); await shot('g01');
for(const t of [3,6,9]){await page.waitForTimeout(3000);await shot('g02-'+t); console.log(t,await txt(200));}
console.log(await page.evaluate(()=>JSON.stringify(window.__ph3d.places.square&&typeof window.__ph3d.places.square)));
console.log(log); await b.close();
