import {chromium,ARGS,open,maker} from './_t4d2_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,touch,tapB,btn}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(6000);
const drag=async(x0,y0,x1,y1,ms)=>{await touch('touchStart',[{x:x0,y:y0,id:1}]);for(let i=1;i<=10;i++){await touch('touchMove',[{x:x0+(x1-x0)*i/10,y:y0+(y1-y0)*i/10,id:1}]);await page.waitForTimeout(ms/10);}await touch('touchEnd',[]);};
await drag(60,H*0.82,60,H*0.72,1500); await page.waitForTimeout(2500);
await page.touchscreen.tap(105*W/412,150*H/915); await page.waitForTimeout(10000);
const crop=async(n)=>page.screenshot({path:`../docs/tester-4dec-day2/${W}-${n}.png`,clip:{x:W/2-110,y:H*0.3,width:220,height:300}});
const emo=async(label,n)=>{await page.touchscreen.tap(W-30,28); await page.waitForTimeout(500); await a.tapB('^Emotes'); await page.waitForTimeout(500);
 const ok=await a.tapB('^'+label); console.log(label,ok);
 for(const t of [250,450,450,600]){await page.waitForTimeout(t); await crop(`i-${n}-${Date.now()%100000}`);} 
 console.log(n,await txt(100));
 await page.waitForTimeout(2000);};
await emo('Laugh','laugh'); await emo('Dance 1','dance1'); await emo('Dance','dance2'); await emo('Blow kiss','kiss'); await emo('Jump','jump');
console.log(log); await b.close();
