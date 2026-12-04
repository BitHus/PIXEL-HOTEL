import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(500); await shot('kk00');
await page.waitForTimeout(3500); await shot('kk01');
console.log(await page.evaluate(()=>{const p=window.__ph3d;return JSON.stringify({av:p.view.avatarPx&&(typeof p.view.avatarPx==='function'?p.view.avatarPx():p.view.avatarPx),hidden:String(p.view.hidden).slice(0,50),fading:p.view.fading&&p.view.fading.size});}));
console.log(log);await b.close();
