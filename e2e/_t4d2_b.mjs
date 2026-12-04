import {chromium,ARGS,open,maker} from './_t4d2_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(6000);
const g=async(l)=>console.log(l,'|',await page.evaluate(()=>{const e=document.querySelector('[aria-label^="Guide"]');return e?e.innerText.replace(/\n/g,' ')+' // '+e.getAttribute('aria-label'):'none'}));
await g('start');
// pinch zoom
await touch('touchStart',[{x:150,y:450,id:1},{x:250,y:450,id:2}]);for(let i=1;i<=8;i++){await touch('touchMove',[{x:150-i*10,y:450,id:1},{x:250+i*10,y:450,id:2}]);await page.waitForTimeout(40);}await touch('touchEnd',[]);
await page.waitForTimeout(800); await g('after pinch');await shot('b01-pinch');
await page.touchscreen.tap(W/2,H*0.6); await page.waitForTimeout(2500); await g('after tap walk'); await shot('b02-tap');
const drag=async(x0,y0,x1,y1,ms)=>{await touch('touchStart',[{x:x0,y:y0,id:1}]);for(let i=1;i<=10;i++){await touch('touchMove',[{x:x0+(x1-x0)*i/10,y:y0+(y1-y0)*i/10,id:1}]);await page.waitForTimeout(ms/10);}await touch('touchEnd',[]);};
await drag(80,H*0.82,160,H*0.71,2500); await page.waitForTimeout(500); await g('after stick'); await shot('b03-stick');
// hold walk
await touch('touchStart',[{x:W/2,y:H*0.5,id:1}]); await page.waitForTimeout(1500); await touch('touchEnd',[]); await g('after hold'); await shot('b04-hold');
for(let i=0;i<3;i++){await page.waitForTimeout(3000); await g('t'+i);}
await shot('b05'); console.log(await txt(300)); console.log(log); await b.close();
