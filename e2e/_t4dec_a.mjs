import { chromium } from 'playwright';
const W=+process.argv[2]||412,H=+process.argv[3]||915,OUT='r4dec-shots';
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const ctx=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:2,hasTouch:true,isMobile:true});
const page=await ctx.newPage(); const log=[];
page.on('console',m=>m.type()==='error'&&log.push(m.text().slice(0,200)));
page.on('pageerror',e=>log.push('pageerror '+String(e).slice(0,200)));
page.on('response',r=>r.status()>=400&&log.push('HTTP '+r.status()+' '+r.url()));
await page.addInitScript(()=>localStorage.setItem('ph3d:updateLettersOff','1'));
const shot=n=>page.screenshot({path:`${OUT}/${W}-${n}.png`,scale:'css'});
const cdp=await ctx.newCDPSession(page);
const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(p=>({x:p.x,y:p.y,id:p.id,radiusX:8,radiusY:8}))});
await page.goto('https://pocketbarrel.com/?e2e&controls=thumbs'); await page.waitForTimeout(4000);
await page.getByLabel('Display name').fill('Tess'); await page.getByText('Next: your room').click(); await page.getByText('Open my tavern').click(); await page.waitForTimeout(6000);
const th=page.locator('button:visible:has-text("Thanks")').first(); if(await th.count()) await th.tap().catch(()=>{});
await page.waitForTimeout(1000);
await shot('01-room');
console.log('hud',await page.evaluate(()=>[...document.querySelectorAll('#ui button')].map(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>0?`${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} ${(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,20)}`:null}).filter(Boolean).join(' | ')));
// stick in room
const y=H-160;
await touch('touchStart',[{x:80,y,id:1}]); for(let i=1;i<=6;i++) await touch('touchMove',[{x:80+i*8,y,id:1}]);
await page.waitForTimeout(200); await shot('02-room-stick'); await touch('touchEnd',[]);
// crypt
await page.evaluate(()=>{void window.__ph3d.crypt.askEnter();}); await page.waitForTimeout(1200); await shot('03-crypt-ask');
await page.getByRole('button',{name:'Enter'}).click(); await page.waitForTimeout(3500); await shot('04-crypt');
const pos=()=>page.evaluate(()=>window.__ph3d.api.getRun().then(r=>r?{x:Math.round(r.run.player.x),y:Math.round(r.run.player.y),en:r.run.enemies?.length}:null));
const p0=await pos(); console.log('crypt start',p0);
await touch('touchStart',[{x:W-90,y:Math.round(H*.3),id:3}]); await touch('touchEnd',[]); await page.waitForTimeout(80); await shot('05-ping');
await page.waitForTimeout(1200); console.log('after ping',await pos());
// hint
console.log('hint', await page.evaluate(()=>{const e=document.querySelector('.sth3d, [class*=stick-hint], [class*=sthint]');return e?e.textContent:null}));
// buttons cluster
console.log('cluster',await page.evaluate(()=>[...document.querySelectorAll('body.thumbs-on button')].map(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>0&&r.bottom>0?`${Math.round(W0=innerWidth-r.right)}r,${Math.round(innerHeight-r.bottom)}b ${Math.round(r.width)}x${Math.round(r.height)} ${(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,14)}`:null}).filter(Boolean).join(' | ')));
// walk with stick
await touch('touchStart',[{x:80,y,id:4}]); for(let i=1;i<=8;i++){await touch('touchMove',[{x:80+i*6,y:y-i*3,id:4}]);await page.waitForTimeout(80);} await shot('06-crypt-stick'); await page.waitForTimeout(600); console.log('moved',await pos()); await touch('touchEnd',[]);
// tap-hit enemy: find enemy screen pos unknown; skip, try attack/dodge buttons
for(const n of ['Attack','Dodge','Potion','Food']){const l=page.locator(`button[aria-label*="${n}" i], button:has-text("${n}")`).first(); console.log(n,await l.count()?await l.boundingBox():'none');}
await shot('07-crypt-end');
// left-handed
await page.evaluate(()=>{window.__ph3d.crypt.leave?.()}); 
console.log('LOG',JSON.stringify(log));
await b.close();
