import { chromium } from 'playwright'; import {open,newGame,boosted} from './_t4dec_lib.mjs';
const W=+process.argv[2]||360,H=+process.argv[3]||780;
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const seed=await boosted(b,W,H);
const {page,log,touch,shot}=await open(b,W,H,seed); await newGame(page);
await shot('70-room');
await page.getByRole('button',{name:'Menu (M)'}).tap(); await page.waitForTimeout(500);
await page.locator('.gm3d button:has-text("Workshop")').first().tap(); await page.waitForTimeout(1500); await page.screenshot({path:`r4dec-shots/${W}-71-workshop.png`});
const tabs=await page.evaluate(()=>[...document.querySelectorAll('button.tab-btn')].filter(e=>e.getBoundingClientRect().width>0).map(e=>e.getAttribute('aria-label')));
console.log('workshop tabs',tabs);
for(const t of tabs.slice(0,8)){const el=page.locator(`button.tab-btn:visible[aria-label="${t}"]`).first(); await el.tap().catch(()=>{}); await page.waitForTimeout(500); await page.screenshot({path:`r4dec-shots/${W}-72-ws-${t.replace(/\W/g,'')}.png`});}
await page.keyboard.press('Escape'); await page.waitForTimeout(500);
// skills at 360
await page.getByRole('button',{name:'Menu (M)'}).tap(); await page.waitForTimeout(500);
await page.locator('.gm3d button:has-text("Skills")').first().tap(); await page.waitForTimeout(1200);
for(const t of ['Dungeon','Fishing']){await page.locator(`button.tab-btn:visible[aria-label="${t}"]`).first().tap(); await page.waitForTimeout(600); await page.screenshot({path:`r4dec-shots/${W}-73-sk-${t}.png`});}
// icon sizes
console.log('skill icon sizes',await page.evaluate(()=>[...document.querySelectorAll('.ui-panel img')].filter(i=>i.getBoundingClientRect().width>0&&/sk_|skill/i.test(i.src)).slice(0,5).map(i=>{const r=i.getBoundingClientRect();return Math.round(r.width)+'x'+Math.round(r.height)+' '+i.src.split('/').pop().slice(0,20)}).join(' | ')));
console.log('LOG',JSON.stringify(log)); await b.close();
