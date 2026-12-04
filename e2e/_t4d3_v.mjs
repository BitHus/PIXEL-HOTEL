import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
import {pinch} from './_t4d3_lib3.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,tapB}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(3000);
await page.evaluate(()=>window.__ph3d.places.openKind('farm')); await page.waitForTimeout(6000);
await page.touchscreen.tap(W*0.45,H*0.2); await page.waitForTimeout(4000); await shot('v01-walk');
await tapB('Turnip seeds'); await page.waitForTimeout(600); await shot('v02-sel'); 
const q=(await page.evaluate(()=>window.__ph3d.api.state.hotbar));console.log(q);
for(const [x,y] of [[W*0.55,H*0.22],[W*0.5,H*0.3],[W*0.6,H*0.15]]){await page.touchscreen.tap(x,y);await page.waitForTimeout(2500);}
await shot('v03-planted'); console.log(await txt(300));
console.log(await page.evaluate(()=>{const s=window.__ph3d.api.state;return JSON.stringify(s.rooms.find(r=>r.kind==='farm').plants||s.items.filter(i=>i.roomId===3).length)}));
console.log(log);await b.close();
