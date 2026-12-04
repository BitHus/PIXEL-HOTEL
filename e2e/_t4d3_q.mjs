import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,tapB}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(3500);
for(let i=0;i<16;i++){
  await tapB('Guide: your next'); await page.waitForTimeout(500);
  const t=await txt(260); console.log(i,t);
  if(/farm|Plant|Worlds/i.test(t)) await shot('q'+i);
  const p=await tapB('Try next'); if(!p){console.log('no try next');}
  await page.waitForTimeout(900);
}
console.log(log);await b.close();
