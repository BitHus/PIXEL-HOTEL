import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
const b=await chromium.launch(ARGS);
const a=await open(b,412,915); const {page}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(3000);
console.log(await page.evaluate(()=>{const s=window.__ph3d.api.state;const f=s.rooms.find(r=>r.kind==='farm');return JSON.stringify({w:f.w,h:f.h,fc:f.floorCells,keys:Object.keys(window.__ph3d.api.__proto__).filter(k=>/plant|crop|seed/i.test(k))})}));
await b.close();
