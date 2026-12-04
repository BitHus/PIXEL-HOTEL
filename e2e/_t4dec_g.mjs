import { chromium } from 'playwright'; import {open,newGame,boosted} from './_t4dec_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const seed=await boosted(b,W,H);
const {page,log,touch,shot}=await open(b,W,H,seed); await newGame(page);
await page.getByRole('button',{name:'Menu (M)'}).tap(); await page.waitForTimeout(500); await shot('60-menu');
console.log('menu items',await page.evaluate(()=>[...document.querySelectorAll('.gm3d button')].map(e=>e.textContent.trim().slice(0,18)).join(' | ')));
// Skills
for(const nm of ['Skills','Skill']){const l=page.locator(`.gm3d button:has-text("${nm}")`).first(); if(await l.count()){await l.tap();break;}}
await page.waitForTimeout(1500); await shot('61-skills');

const tabs=['Tavern','Kitchen','Farm','Fishing','Mining','Dungeon','Home'];
for(const t of tabs){const el=page.locator('button.tab-btn:visible[aria-label="'+t+'"]').first(); const n=await el.count(); if(n){await el.tap();} else {const a=page.locator('button:has-text("'+t+'")').first(); if(await a.count()) await a.tap();} await page.waitForTimeout(700); await page.screenshot({path:'r4dec-shots/'+W+'-62-skills-'+t+'.png'}); }
console.log('icons',await page.evaluate(()=>[...document.querySelectorAll('.ui-panel img, .ui-panel canvas')].slice(0,14).map(e=>{const r=e.getBoundingClientRect();return e.tagName+' '+Math.round(r.width)+'x'+Math.round(r.height)+' '+(e.src||'').split('/').pop().slice(0,24)}).join(' | ')));
console.log('LOG',JSON.stringify(log)); await b.close();
