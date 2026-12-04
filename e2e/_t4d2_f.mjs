import {chromium,ARGS,open,maker} from './_t4d2_lib.mjs';
const W=412,H=915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(6000);
console.log(await page.evaluate(async()=>{const api=window.__ph3d.api;const s=api.state;return Object.keys(api).join()+' || '+(s?JSON.stringify(Object.keys(s)):'')+JSON.stringify(Object.keys(s))+JSON.stringify(s.currentRoomId)+JSON.stringify((s.rooms||[]).map(r=>[r.id,r.kind]))+JSON.stringify(s.doors)}));
await b.close();
