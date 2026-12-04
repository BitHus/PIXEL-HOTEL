import {chromium,ARGS,open,maker} from './_t4d2_lib.mjs';
const W=+process.argv[2]||360,H=+process.argv[3]||780;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(6000);
await shot('t00-square');
const drag=async(x0,y0,x1,y1,ms)=>{await touch('touchStart',[{x:x0,y:y0,id:1}]);for(let i=1;i<=10;i++){await touch('touchMove',[{x:x0+(x1-x0)*i/10,y:y0+(y1-y0)*i/10,id:1}]);await page.waitForTimeout(ms/10);}await touch('touchEnd',[]);};
await drag(60,H*0.82,60,H*0.72,1500); await page.waitForTimeout(2500);
await page.touchscreen.tap(105*W/412,150*H/915); await page.waitForTimeout(10000);
await shot('t01-tavern');
// close guide card by tapping chip
const cam=()=>page.evaluate(()=>JSON.stringify(window.__ph3d.view.avatarPx));
await shot('t02-before');
const two=async(dx,dy)=>{await touch('touchStart',[{x:150,y:400,id:1},{x:210,y:400,id:2}]);for(let i=1;i<=10;i++){await touch('touchMove',[{x:150+dx*i/10,y:400+dy*i/10,id:1},{x:210+dx*i/10,y:400+dy*i/10,id:2}]);await page.waitForTimeout(40);}await touch('touchEnd',[]);};
await two(-100,-120); await page.waitForTimeout(500); await shot('t03-panned');
await page.waitForTimeout(2000); await shot('t04-2s'); await page.waitForTimeout(3000); await shot('t05-5s');
await two(120,100); await page.waitForTimeout(300); await page.touchscreen.tap(W/2,H*0.7); await page.waitForTimeout(1000); await shot('t06-after-tap');
console.log(log); await b.close();
