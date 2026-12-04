import {chromium,ARGS,open,maker} from './_t4d2_lib.mjs';
import fs from 'fs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const j=JSON.parse(fs.readFileSync('_t4d2_seed.json','utf8'));
j.state.player.materials.turnip_seed=6; j.state.player.materials.potato_seed=4; j.state.bag.materials[4]='turnip_seed'; j.state.bag.materials[5]='potato_seed';
const a=await open(b,W,H,{seed:JSON.stringify(j)}); const {page,shot,log,txt,touch,tapB}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(6000);
await page.touchscreen.tap(W-36,83); await page.waitForTimeout(1500);
await page.touchscreen.tap(W/2,H-134); await page.waitForTimeout(1200);
await page.touchscreen.tap(60,150); await page.waitForTimeout(7000);
await page.touchscreen.tap(80,H-30); await page.waitForTimeout(700);
await page.touchscreen.tap(340,110); await page.waitForTimeout(3500);
await page.touchscreen.tap(W-60,H*0.38); await page.waitForTimeout(1500);
await page.touchscreen.tap(W*0.62,H*0.43); await page.waitForTimeout(1500);
await page.touchscreen.tap(W*0.55,H*0.4); await page.waitForTimeout(1500);
const pl=()=>page.evaluate(()=>{const r=window.__ph3d.api.state.rooms.find(r=>r.kind==='farm');return JSON.stringify(Object.entries(r.plants).map(([k,v])=>k+':'+v.seed+':'+Math.round((v.readyAt-Date.now())/1000)))}); 
console.log(await pl()); await shot('r01-planted');
// try the plant tap / tooltip info
await page.waitForTimeout(40000); await shot('r02-40s'); 
await page.waitForTimeout(50000); await shot('r03-90s'); console.log(await pl());
await page.waitForTimeout(40000); await shot('r04-130s'); console.log(await pl()); console.log(await txt(200));
// harvest: select pickaxe, tap each plant
await page.touchscreen.tap(30,H-30); await page.waitForTimeout(500);
await page.touchscreen.tap(340,110); await page.waitForTimeout(2000);
console.log(await pl());
const st=await page.evaluate(()=>{const r=window.__ph3d.api.state.rooms.find(r=>r.kind==='farm');return JSON.stringify(r.plants)+' drops '+JSON.stringify(r.drops)});console.log(st);
await shot('r05-after');
console.log(log); await b.close();
