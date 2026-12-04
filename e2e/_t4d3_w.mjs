import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,tapB}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(3000);
await page.evaluate(()=>window.__ph3d.places.openKind('farm')); await page.waitForTimeout(6000);
await page.touchscreen.tap(W*0.45,H*0.2); await page.waitForTimeout(4000);
await tapB('Turnip seeds'); await page.waitForTimeout(600);
for(const [x,y] of [[200,330],[150,300],[100,285],[250,350]]){await page.touchscreen.tap(x,y);await page.waitForTimeout(2500);console.log(await txt(120));}
await shot('w01'); 
console.log(await page.evaluate(()=>{const s=window.__ph3d.api.state;const f=s.rooms.find(r=>r.kind==='farm');return JSON.stringify(Object.keys(f))+JSON.stringify(f.plants)}));
await page.waitForTimeout(3000);await shot('w02');
console.log(log);await b.close();
