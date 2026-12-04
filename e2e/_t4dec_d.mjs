import { chromium } from 'playwright';
const OUT='r4dec-shots';
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
for(const [W,H,q] of [[412,915,'&controls=thumbs'],[360,780,'&controls=thumbs'],[412,915,'']]){
const ctx=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:2,hasTouch:true,isMobile:true});
const page=await ctx.newPage();
await page.addInitScript(()=>localStorage.setItem('ph3d:updateLettersOff','1'));
await page.goto('https://pocketbarrel.com/?e2e'+q); await page.waitForTimeout(4000);
await page.getByLabel('Display name').fill('Tess'); await page.getByText('Next: your room').click(); await page.getByText('Open my tavern').click(); await page.waitForTimeout(6000);
const th=page.locator('button:visible:has-text("Thanks")').first(); if(await th.count()) await th.tap().catch(()=>{});
await page.evaluate(()=>{void window.__ph3d.realm.askEnter();}); await page.waitForTimeout(1500);
const ent=page.getByRole('button',{name:/Enter|Go|Visit/}).first(); if(await ent.count()) await ent.tap(); await page.waitForTimeout(6000);
console.log(W,q,await page.evaluate(()=>['Jump','Punch'].map(n=>{const e=[...document.querySelectorAll('button')].find(x=>(x.getAttribute('aria-label')||x.textContent).startsWith(n));if(!e)return n+' none';const r=e.getBoundingClientRect();return `${n} ${Math.round(r.x)}-${Math.round(r.right)} y${Math.round(r.y)}-${Math.round(r.bottom)} vw${innerWidth}`}).join(' | ')));
await page.screenshot({path:`${OUT}/${W}-30-realm${q?'-thumbs':'-base'}.png`,scale:'css'});
await ctx.close();}
await b.close();
