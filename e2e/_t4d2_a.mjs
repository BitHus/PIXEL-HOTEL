import {chromium,ARGS,open,maker} from './_t4d2_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await shot('a01-title'); console.log('title',await txt());
await maker(page); await page.waitForTimeout(2500); await shot('a02-0s');
for(const s of [4,8,15]){await page.waitForTimeout(s*1000-(s==4?0:0)); await shot('a03-'+s); console.log(s,await txt(700));}
console.log('keys',await page.evaluate(()=>Object.keys(window.__ph3d||{}).join()));
console.log('buttons',await page.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().width>0).map(b=>(b.getAttribute('aria-label')||b.innerText||b.title).trim().slice(0,20)+'@'+Math.round(b.getBoundingClientRect().x)+','+Math.round(b.getBoundingClientRect().y)).join(' ; ')));
console.log(log); await b.close();
