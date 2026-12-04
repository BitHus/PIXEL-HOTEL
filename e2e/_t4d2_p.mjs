import {chromium,ARGS,open,maker} from './_t4d2_lib.mjs';
import fs from 'fs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const raw=fs.readFileSync('_t4d2_seed.json','utf8'); const j=JSON.parse(raw);
j.state.player.materials.turnip_seed=6; j.state.player.materials.potato_seed=4; j.state.bag.materials[4]='turnip_seed'; j.state.bag.materials[5]='potato_seed';
const a=await open(b,W,H,{seed:JSON.stringify(j)}); const {page,shot,log,txt,touch,tapB}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(6000);
console.log(await txt(200));
await page.touchscreen.tap(W-36,83); await page.waitForTimeout(1500);
await page.touchscreen.tap(W/2,781); await page.waitForTimeout(1200);
await page.touchscreen.tap(60,150); await page.waitForTimeout(7000);
await shot('p01-farm'); console.log(await txt(300));
// open bag
await page.touchscreen.tap(208+22,860+22); await page.waitForTimeout(900); await shot('p02-bag');
console.log(await page.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().width>0&&b.getBoundingClientRect().y<900).map(b=>(b.getAttribute('aria-label')||b.innerText||b.title).trim().slice(0,30)+'@'+Math.round(b.getBoundingClientRect().x)+','+Math.round(b.getBoundingClientRect().y)).join(' ; ')));
console.log(log); await b.close();
