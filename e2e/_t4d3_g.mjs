import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,tapB}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(3000);
await tapB('Worlds'); await page.waitForTimeout(1200);
const pos=await page.evaluate(()=>{const e=[...document.querySelectorAll('[aria-label]')].filter(x=>/tavern/i.test(x.getAttribute('aria-label'))&&x.getBoundingClientRect().width>0);console.log;return e.map(x=>{const r=x.getBoundingClientRect();return [x.getAttribute('aria-label'),r.x+r.width/2,r.y+r.height/2]})});console.log(JSON.stringify(pos));const r={x:pos[0][1],y:pos[0][2],width:0,height:0};
await page.touchscreen.tap(r.x+r.width/2,r.y); 
for(let i=0;i<12;i++){await page.waitForTimeout(3000); const t=await txt(150); const pl=await page.evaluate(()=>String(window.__ph3d.places.current));console.log(i,t,pl.slice(0,80)); if(i==2)await shot('g02-walking');}
await shot('g03'); console.log(log);await b.close();
