import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const OUT='r3dec-shots'; mkdirSync(OUT,{recursive:true});
const [,, key, W, H, query='?e2e'] = process.argv;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport:{width:+W,height:+H}, deviceScaleFactor:2, hasTouch:key!=='d1280', isMobile:key!=='d1280' });
const page = await ctx.newPage();
const log=[];
page.on('console',m=>(m.type()==='error'||m.type()==='warning')&&log.push(`${m.type()}: ${m.text().slice(0,200)}`));
page.on('pageerror',e=>log.push('pageerror '+String(e).slice(0,300)));
page.on('response',r=>r.status()>=400&&log.push(`HTTP ${r.status()} ${r.url()}`));
const shot=(n)=>page.screenshot({path:`${OUT}/${key}-${n}.png`,scale:'css'});
await page.goto('https://pocketbarrel.com/'+query); await page.waitForTimeout(4000);
await shot('00-first');
const nm=page.locator('input[type="text"], input:not([type])').first();
for(let i=0;i<2&&!(await nm.count());i++){const t=page.locator('button:visible').filter({hasText:/new|start|play/i}).first(); if(await t.count()) await t.click(); await page.waitForTimeout(1200);}
if(await nm.count()) await nm.fill('Tess');
await shot('01-creation');
for(const t of ['Next: your room','Open my tavern']){const l=page.locator(`button:has-text("${t}")`).first(); if(await l.count()) await l.click(); await page.waitForTimeout(1000);}
await page.waitForTimeout(6000);
await shot('02-welcome');
const th=page.locator('button:visible:has-text("Thanks")').first(); if(await th.count()) await th.click();
await page.waitForTimeout(1500);
await shot('03-tavern');
const hud=await page.evaluate(()=>[...document.querySelectorAll('#ui button, #ui [role=button]')].map(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.right>0&&getComputedStyle(e).visibility!=='hidden'?`${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)} .${String(e.className).slice(0,40)} "${(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,25)}"`:null}).filter(Boolean));
console.log(hud.join('\n'));
console.log('LOG',log.join('\n'));
await b.close();
