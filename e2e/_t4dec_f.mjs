import { chromium } from 'playwright'; import {open,newGame,boosted} from './_t4dec_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const seed=await boosted(b,W,H);
const {page,log,touch,shot}=await open(b,W,H,seed); await newGame(page);
// left-handed in settings
await page.getByRole('button',{name:'Menu (M)'}).tap(); await page.waitForTimeout(500);
await page.locator('.gm3d button:has-text("Settings")').first().tap(); await page.waitForTimeout(700);
await page.locator('button:has-text("Left-handed")').first().scrollIntoViewIfNeeded(); await page.locator('button:has-text("Left-handed")').first().tap(); await page.waitForTimeout(500);
console.log('lefty',await page.evaluate(()=>[document.body.className, [...document.querySelectorAll('button')].find(x=>x.textContent.startsWith('Left-handed'))?.textContent.slice(0,20)]));
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
await page.evaluate(()=>{void window.__ph3d.crypt.askEnter();}); await page.waitForTimeout(1200);
await page.getByRole('button',{name:'Enter'}).click(); await page.waitForTimeout(3500); await shot('50-lefty-crypt');
console.log('lefty cluster',await page.evaluate(()=>[...document.querySelectorAll('.fb3d-btn,.potion-btn,.run3d-leave,.tp3d-stick,.st3d-base')].map(e=>{const r=e.getBoundingClientRect();return `${e.className.slice(0,22)} ${Math.round(r.x)}-${Math.round(r.right)}`}).join(' | ')));
// stick on the right?
const y=H-160;
await touch('touchStart',[{x:W-80,y,id:1}]); for(let i=1;i<=6;i++) await touch('touchMove',[{x:W-80-i*8,y,id:1}]); await page.waitForTimeout(250);
console.log('stick shown at right', await page.evaluate(()=>!document.querySelector('.st3d-base')?.hidden)); await shot('51-lefty-stick'); await touch('touchEnd',[]);
await page.evaluate(()=>window.__ph3d.crypt.leave?.());
console.log('LOG',JSON.stringify(log)); await b.close();
