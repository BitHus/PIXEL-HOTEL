import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,tapB}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(4000);
await page.screenshot({path:`../docs/tester-4dec-day3/${W}-b01-crop.png`,clip:{x:0,y:400,width:W,height:220},scale:'device'});
await tapB('Guide: your next');await page.waitForTimeout(800);await shot('b02-card');console.log(await txt(600));
await page.waitForTimeout(2500);await shot('b03-peek');
// stand 6s for peek
await page.waitForTimeout(4000);await shot('b04-peek2');
console.log(log);await b.close();
