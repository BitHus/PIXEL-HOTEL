import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,tapB}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(3000);
await page.evaluate(()=>window.__ph3d.places.openKind('farm')); await page.waitForTimeout(6000);
await tapB('Turnip seeds'); await page.waitForTimeout(600); await shot('y00');
// tap soil visible top right (first view): 
await page.touchscreen.tap(300,110); await page.waitForTimeout(5000); await shot('y01');
console.log(await page.evaluate(()=>JSON.stringify(window.__ph3d.api.state.rooms.find(r=>r.kind==='farm').plants)));
console.log(await txt(150));
console.log(log);await b.close();
