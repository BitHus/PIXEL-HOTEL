import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
const b=await chromium.launch(ARGS);
const a=await open(b,412,915); const {page}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(3000);
console.log(await page.evaluate(()=>{const p=window.__ph3d;const o={};o.places=Object.keys(p.places).join();o.api=Object.keys(p.api).slice(0,200).join();return JSON.stringify(o)}));
await b.close();
