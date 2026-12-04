import {chromium,ARGS,open,maker} from './_t4d_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H,{letters:false}); const {page,shot,log,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(6000);
await page.touchscreen.tap(W-36,83); await page.waitForTimeout(1500);
const bt=async(l)=>page.evaluate((l)=>{const e=[...document.querySelectorAll('button')].find(x=>(x.innerText||'').trim()===l&&x.getBoundingClientRect().width>0);const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]},l);
await shot('g00-open'); await shot('g00-open'); const m=await bt('-'); console.log('minus',m); console.log('minus',m); await page.touchscreen.tap(...m); await page.waitForTimeout(700); await shot('g01-zoomout');
await page.touchscreen.tap(...m); await page.waitForTimeout(700); await shot('g02-zoomout2');
const p=await bt('+'); await page.touchscreen.tap(...p); await page.touchscreen.tap(...p);await page.touchscreen.tap(...p); await page.waitForTimeout(700); await shot('g03-zoomin');
const me=await bt('Me'); await page.touchscreen.tap(...me); await page.waitForTimeout(700);await shot('g04-me');
// pan by drag
await touch('touchStart',[{x:200,y:300,id:1}]);for(let i=1;i<=8;i++){await touch('touchMove',[{x:200-i*15,y:300+i*10,id:1}]);await page.waitForTimeout(40);}await touch('touchEnd',[]);
await page.waitForTimeout(500);await shot('g05-pan');
// pinch
await touch('touchStart',[{x:150,y:350,id:1},{x:250,y:350,id:2}]);for(let i=1;i<=8;i++){await touch('touchMove',[{x:150-i*8,y:350,id:1},{x:250+i*8,y:350,id:2}]);await page.waitForTimeout(40);}await touch('touchEnd',[]);
await page.waitForTimeout(500);await shot('g06-pinch');
// tap Seed Barrow pin
const sb=await page.evaluate(()=>{const e=[...document.querySelectorAll('button')].find(x=>/Seed Barrow/.test((x.getAttribute('aria-label')||'')+x.title)&&x.getBoundingClientRect().width>0);const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.x]});
console.log('seedbarrow',sb);
await page.touchscreen.tap(sb[0],sb[1]); await page.waitForTimeout(400); await shot('g07-tap1');
await page.touchscreen.tap(sb[0],sb[1]); await page.waitForTimeout(3000); await shot('g08-tap2');
console.log((await page.evaluate(()=>document.body.innerText)).replace(/\n/g,' | ').slice(0,200));
await page.waitForTimeout(4000); await shot('g09-later');
console.log(log);
await b.close();
