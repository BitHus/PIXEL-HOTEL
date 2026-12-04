import { chromium } from 'playwright';
const W=+process.argv[2]||412,H=+process.argv[3]||915,OUT='r4dec-shots';
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const ctx=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:2,hasTouch:true,isMobile:true});
const page=await ctx.newPage(); const log=[];
page.on('console',m=>m.type()==='error'&&log.push(m.text().slice(0,200)));
page.on('pageerror',e=>log.push('pageerror '+String(e).slice(0,200)));
await page.addInitScript(()=>localStorage.setItem('ph3d:updateLettersOff','1'));
const shot=n=>page.screenshot({path:`${OUT}/${W}-${n}.png`,scale:'css'});
const cdp=await ctx.newCDPSession(page);
const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(p=>({x:p.x,y:p.y,id:p.id,radiusX:8,radiusY:8}))});
await page.goto('https://pocketbarrel.com/?e2e&controls=thumbs'); await page.waitForTimeout(4000);
await page.getByLabel('Display name').fill('Tess'); await page.getByText('Next: your room').click(); await page.getByText('Open my tavern').click(); await page.waitForTimeout(6000);
const th=page.locator('button:visible:has-text("Thanks")').first(); if(await th.count()) await th.tap().catch(()=>{});
// settings
await page.getByRole('button',{name:'Menu (M)'}).tap(); await page.waitForTimeout(600); await shot('20-menu');
console.log('menu',await page.evaluate(()=>[...document.querySelectorAll('.gm3d-pop button, [class*=menu] button')].map(e=>e.textContent.trim().slice(0,20)).join('|')));
const set=page.getByText('Settings',{exact:false}).first(); if(await set.count()){await set.tap(); await page.waitForTimeout(800); await shot('21-settings'); console.log('settings rows',await page.evaluate(()=>document.body.innerText.match(/Move with[\s\S]{0,120}/)?.[0]));}
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
// realm
await page.evaluate(()=>{void window.__ph3d.realm.askEnter();}); await page.waitForTimeout(1500); await shot('22-realm-ask');
const ent=page.getByRole('button',{name:/Enter|Go|Visit/}).first(); if(await ent.count()){await ent.tap(); } await page.waitForTimeout(5000); await shot('23-realm');
console.log('realm active',await page.evaluate(()=>window.__ph3d.realm.active));
const y=H-160;
await touch('touchStart',[{x:80,y,id:1}]); for(let i=1;i<=6;i++) await touch('touchMove',[{x:80+i*8,y:y-i*4,id:1}]); await page.waitForTimeout(500); await shot('24-realm-stick'); await touch('touchEnd',[]);
// floor tap in realm: should not walk
console.log('btns',await page.evaluate(()=>[...document.querySelectorAll('body.thumbs-on button, .hud3d button')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>0&&r.bottom>0&&r.top<innerHeight}).map(e=>{const r=e.getBoundingClientRect();return `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} ${(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,16)}`}).join(' | ')));
console.log('LOG',JSON.stringify(log)); await b.close();
