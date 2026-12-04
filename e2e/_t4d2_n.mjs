import {chromium,ARGS,open,maker} from './_t4d2_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,touch,tapB,btn}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(6000);
const pos=()=>page.evaluate(()=>JSON.stringify(window.__ph3d.view.avatarPx));
console.log('p0',await pos());
await page.touchscreen.tap(W-36,83); await page.waitForTimeout(1500);
const sb=await page.evaluate(()=>{const e=[...document.querySelectorAll('button')].find(x=>/Seed Barrow/.test(x.getAttribute('aria-label')||'')&&x.getBoundingClientRect().width>0);const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]});
await page.touchscreen.tap(...sb); await page.waitForTimeout(600); await shot('n00'); console.log(await txt(200)); 
await page.touchscreen.tap(...sb); 
for(const t of [1,3,6,10]){await page.waitForTimeout(t*1000); await shot('n03-'+t); console.log(t,await pos(),await txt(120));}
await shot('n02-end'); console.log(log); await b.close();
