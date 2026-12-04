import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,tapB}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(3500);
await tapB('Menu'); await page.waitForTimeout(800);
await page.evaluate(()=>{const e=[...document.querySelectorAll('button,[role=button]')].find(b=>/^\s*Skills/i.test(b.innerText)&&b.getBoundingClientRect().width>0);e&&e.click()}); await page.waitForTimeout(1500); await shot('jj01-skills'); console.log(await txt(300));
// scroll panel body
await page.evaluate(()=>{const els=[...document.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+40&&getComputedStyle(e).overflowY!=='visible'&&e.getBoundingClientRect().width>200&&e.clientHeight>200);els.slice(-1)[0].scrollTop=140}); await page.waitForTimeout(600); await shot('jj02-scroll');
console.log(await page.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().width>0&&/learn|locked|link|unlock|needs/i.test(b.innerText+b.getAttribute('aria-label'))).map(b=>b.innerText.trim().slice(0,40)+'|'+b.disabled+'|'+Math.round(b.getBoundingClientRect().height)).join(' ; ')));
console.log(log);await b.close();
