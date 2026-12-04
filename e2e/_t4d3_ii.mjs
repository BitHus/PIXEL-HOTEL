import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,tapB,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(3500);
const baits=()=>page.evaluate(()=>[...document.querySelectorAll('.lake-bait')].map(e=>getComputedStyle(e).display+' '+getComputedStyle(e).visibility+' y'+Math.round(e.getBoundingClientRect().y)+' '+e.innerText.slice(0,60).replace(/\n/g,'/')).join(' | '));
const travel=async(re)=>{await tapB('Worlds'); await page.waitForTimeout(2000);
await page.evaluate(()=>{const e=[...document.querySelectorAll('button')].filter(b=>/^Travel map$/.test(b.innerText.trim()));e[e.length-1].click()}); await page.waitForTimeout(1500);
await page.evaluate((s)=>{const e=[...document.querySelectorAll('button')].find(b=>new RegExp('^'+s).test(b.innerText.trim())&&b.getBoundingClientRect().x<60);e.click()},re);};
await travel('Lake and woods'); await page.waitForTimeout(7000);
await page.touchscreen.tap(W*0.9,H*0.37); await page.waitForTimeout(10000);
await page.touchscreen.tap(W*0.78,H*0.5); await page.waitForTimeout(4000); await shot('ii00'); console.log(await txt(200)); await shot('ii01'); console.log(await txt(200)); console.log(await baits());
for(let i=0;i<4;i++){await page.waitForTimeout(2500);console.log(i,await baits());}
await shot('ii02');
await travel('Castle Square'); await page.waitForTimeout(500); console.log('leaving',await baits());
await page.waitForTimeout(6000); await shot('ii03'); console.log(await baits());
console.log(log);await b.close();
