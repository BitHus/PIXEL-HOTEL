import { chromium } from 'playwright'; import {open} from './_t4dec_lib.mjs';
const W=+process.argv[2]||360,H=+process.argv[3]||780;
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const {page,log,touch,shot}=await open(b,W,H);
await page.goto('https://pocketbarrel.com/?e2e&square=1'); await page.waitForTimeout(4000);
if(await page.getByLabel('Display name').count()){await page.getByLabel('Display name').fill('Tess'); await page.getByText('Next: your room').click(); await page.getByText('Open my tavern').click();}
await page.waitForTimeout(8000);
for(const t of ['Continue','Thanks']){const l=page.locator(`button:visible:has-text("${t}")`).first(); if(await l.count()){await l.tap().catch(()=>{}); await page.waitForTimeout(1500);}}
await shot('80-square'); 
console.log('hud',await page.evaluate(()=>[...document.querySelectorAll('#ui button')].map(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>0&&r.top<innerHeight?`${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} ${(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,14)}`:null}).filter(Boolean).join(' | ')));
// walk to a stall with stick
const y=H-140; await touch('touchStart',[{x:70,y,id:1}]); for(let i=1;i<=6;i++){await touch('touchMove',[{x:70+i*7,y:y-i*5,id:1}]);await page.waitForTimeout(100);} await page.waitForTimeout(2500); await shot('81-square-walk'); await touch('touchEnd',[]);
await page.waitForTimeout(500); await shot('82-square-2');
console.log('LOG',JSON.stringify(log)); await b.close();
