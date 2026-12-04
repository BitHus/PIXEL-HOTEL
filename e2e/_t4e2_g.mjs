import {chromium,ARGS,open,newGame} from './_t4e2_lib.mjs';
const b=await chromium.launch(ARGS);
for(const [W,H] of [[360,780],[412,915]]){
 // seed level 12
 let a=await open(b,W,H); await newGame(a.page,'?e2e&controls=thumbs');
 const raw=await a.page.evaluate(()=>localStorage.getItem('ph3d:pixel-hotel.save.v53')); const j=JSON.parse(raw); j.state.player.level=12; j.state.player.xp=99999; await a.ctx.close();
 a=await open(b,W,H,JSON.stringify(j)); const {page,shot,log}=a;
 await page.goto('https://pocketbarrel.com/?e2e&controls=thumbs&life=1'); await page.waitForTimeout(7000);
 for(const t of ['Continue','Thanks']){const l=page.locator(`button:visible:has-text("${t}")`).first(); if(await l.count()){await l.tap().catch(()=>{}); await page.waitForTimeout(1200);}}
 await page.evaluate(()=>{void window.__ph3d.realm.askEnter();}); await page.waitForTimeout(1500);
 const ent=page.getByRole('button',{name:/Enter|Go|Visit/}).first(); if(await ent.count()) await ent.tap(); await page.waitForTimeout(6000);
 console.log(W,'realm btns',await page.evaluate(()=>['Jump','Punch','Action'].map(n=>{const e=[...document.querySelectorAll('button')].find(x=>(x.getAttribute('aria-label')||x.textContent).startsWith(n));if(!e)return n+' none';const r=e.getBoundingClientRect();return `${n} x${Math.round(r.x)}-${Math.round(r.right)} y${Math.round(r.y)}-${Math.round(r.bottom)} vis ${getComputedStyle(e).visibility}`;}).join(' ; ')));
 await shot('g-realm');
 console.log(W,'life',JSON.stringify(await page.evaluate(()=>window.__ph3d.realm.e2e?.life?.() ?? 'nolife')));
 // frame sampler
 const fr=await page.evaluate(()=>new Promise(res=>{const t=[];let l=performance.now();let n=0;function f(now){t.push(now-l);l=now;if(++n<180)requestAnimationFrame(f);else{t.shift();t.sort((a,b)=>a-b);res({avg:t.reduce((a,b)=>a+b)/t.length,p95:t[Math.floor(t.length*.95)],max:t[t.length-1]});}}requestAnimationFrame(f);}));
 console.log(W,'frames',JSON.stringify(fr));
 console.log(W,'life after',JSON.stringify(await page.evaluate(()=>window.__ph3d.realm.e2e?.life?.() ?? 'nolife')), 'probe',JSON.stringify(await page.evaluate(()=>{const r=window.__ph3d.realm; return typeof r.areaProbe==='function'? r.areaProbe():'noprobe'})).slice(0,300));
 console.log(W,'log',log);
 await a.ctx.close();
}
await b.close();
