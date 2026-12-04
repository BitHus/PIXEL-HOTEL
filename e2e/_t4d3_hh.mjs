import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,tapB,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(3500);
const travel=async(re)=>{await tapB('Worlds'); await page.waitForTimeout(2000);
await page.evaluate(()=>{const e=[...document.querySelectorAll('button')].filter(b=>/^Travel map$/.test(b.innerText.trim()));e[e.length-1].click()}); await page.waitForTimeout(1500);
await page.evaluate((s)=>{const e=[...document.querySelectorAll('button')].find(b=>new RegExp('^'+s).test(b.innerText.trim())&&b.getBoundingClientRect().x<60);e.click()},re);};
await travel('Lake and woods'); await page.waitForTimeout(7000); await shot('hh01-lake'); console.log(await txt(300));
console.log(await page.evaluate(()=>[...document.querySelectorAll('[class*=bait],[id*=bait]')].map(e=>e.className+' '+getComputedStyle(e).display+' '+getComputedStyle(e).visibility+' '+Math.round(e.getBoundingClientRect().y)).join(' | ')));
// tap water: approximate lower area
await page.touchscreen.tap(W*0.9,H*0.37); await page.waitForTimeout(12000); await shot('hh02-water'); console.log(await txt(300));
console.log(await page.evaluate(()=>[...document.querySelectorAll('[class*=bait],[id*=bait]')].map(e=>e.className+' '+getComputedStyle(e).display+' '+getComputedStyle(e).visibility+' '+Math.round(e.getBoundingClientRect().y)).join(' | ')));
await travel('Castle Square'); await page.waitForTimeout(6000); await shot('hh03-away'); console.log(await txt(300));
console.log(await page.evaluate(()=>[...document.querySelectorAll('[class*=bait],[id*=bait]')].map(e=>e.className+' '+getComputedStyle(e).display+' '+getComputedStyle(e).visibility+' '+Math.round(e.getBoundingClientRect().y)).join(' | ')));
console.log(log);await b.close();
