import {chromium,ARGS,open,toTavern} from './_t4d3_lib2.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,tapB}=a;
await toTavern(a,W);
console.log('after',await txt(100));await shot('h00');await tapB('Compass'); await page.waitForTimeout(1500); await shot('h01-compass');
console.log(await page.evaluate(()=>Object.keys(window.__ph3d.view).join()));
console.log(log);await b.close();
