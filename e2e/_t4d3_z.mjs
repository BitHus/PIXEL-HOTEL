import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,tapB}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(3000);
await page.evaluate(()=>window.__ph3d.places.openKind('farm')); await page.waitForTimeout(6000);
await tapB('Turnip seeds'); await page.waitForTimeout(600);
await page.touchscreen.tap(W*0.73,H*0.12); await page.waitForTimeout(5000);
await page.touchscreen.tap(W*0.9,H*0.4); await page.waitForTimeout(4000);
console.log(await page.evaluate(()=>JSON.stringify(window.__ph3d.api.state.rooms.find(r=>r.kind==='farm').plants)));
const clip={x:W*0.4,y:H*0.25,width:W*0.6,height:H*0.25};
const st=Date.now();
for(const s of [3,30,60,90,110,125,135]){ const w=s*1000-(Date.now()-st); if(w>0)await page.waitForTimeout(w); await page.screenshot({path:`../docs/tester-4dec-day3/${W}-z-${s}s.png`,scale:'device',clip}); }
await shot('z-full');
console.log(await txt(100));
console.log(log);await b.close();
