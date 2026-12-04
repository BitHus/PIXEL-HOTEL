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
// fast-forward the plants: set readyAt in the past via state mutation
await page.evaluate(()=>{const f=window.__ph3d.api.state.rooms.find(r=>r.kind==='farm');for(const k in f.plants){f.plants[k].readyAt=Date.now()-1000}});
await page.waitForTimeout(3500); await shot('aa00-ripe');
const plant=await page.evaluate(()=>0);
// punch where the ripe plant (right one) shows
await page.touchscreen.tap(W*0.88,H*0.41); await page.waitForTimeout(250); await shot('aa01-hit');
await page.waitForTimeout(300); await shot('aa02');
await page.waitForTimeout(400); await shot('aa03');
await page.waitForTimeout(1200); await shot('aa04');
console.log(await txt(200));
console.log(await page.evaluate(()=>JSON.stringify([window.__ph3d.api.state.rooms.find(r=>r.kind==='farm').plants,window.__ph3d.api.state.bag||null])).then(s=>s.slice(0,400)));
console.log(log);await b.close();
