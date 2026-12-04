import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,tapB}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(3500);
await tapB('Menu'); await page.waitForTimeout(1000); await shot('dd01-menu'); console.log(await txt(300));
await page.evaluate(()=>{const e=[...document.querySelectorAll('button,[role=button]')].find(b=>/^\s*Book/i.test(b.innerText)&&b.getBoundingClientRect().width>0);e&&e.click()}); await page.waitForTimeout(1500); await shot('dd02-book'); console.log(await txt(400));
await page.evaluate(()=>{const e=[...document.querySelectorAll('button,[role=tab]')].find(b=>/Food and crops/i.test(b.innerText)&&b.getBoundingClientRect().width>0);e&&e.click()}); await page.waitForTimeout(1200); await shot('dd03-crops'); console.log(log);await b.close();
