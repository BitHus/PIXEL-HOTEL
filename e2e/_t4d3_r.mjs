import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
const b=await chromium.launch(ARGS);
const a=await open(b,412,915); const {page}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(3500);
console.log(await page.evaluate(()=>Object.keys(localStorage).map(k=>k+' '+localStorage.getItem(k).slice(0,150)).join('\n')));
await b.close();
