import {chromium,ARGS,open,maker} from './_t4d_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H,{letters:false}); const {page,shot,log}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(14000); await shot('q01-square14s');
console.log(await page.evaluate(()=>{const e=[...document.querySelectorAll('button')].find(x=>/letter/i.test(x.getAttribute('aria-label')||''));const r=e.getBoundingClientRect();const cs=getComputedStyle(e);const p=getComputedStyle(e.parentElement);return JSON.stringify({r:[r.x,r.y,r.width,r.height],op:cs.opacity,vis:cs.visibility,disp:cs.display,pop:p.opacity,pdisp:p.display,cls:e.className,pcls:e.parentElement.className})}));
await b.close();
