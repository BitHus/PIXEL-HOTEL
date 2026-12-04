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
await page.evaluate(()=>{void window.__ph3d.crypt.askEnter();}); await page.waitForTimeout(1200);
await page.getByRole('button',{name:'Enter'}).click(); await page.waitForTimeout(3500);
const st=()=>page.evaluate(()=>window.__ph3d.api.getRun().then(r=>r?{p:r.run.player,hp:r.run.player.hp,en:r.run.enemies.map(e=>({x:Math.round(e.x),y:Math.round(e.y),hp:e.hp,id:e.id}))}:null));
let s=await st(); console.log(JSON.stringify(s).slice(0,400));
const dist=(s,e)=>Math.hypot(s.p.x-e.x,s.p.y-e.y);
// greedy walk toward nearest enemy
const y=H-160, cx=80;
for(let iter=0;iter<40;iter++){
  s=await st(); const e=s.en.reduce((a,c)=>!a||dist(s,c)<dist(s,a)?c:a,null); const d=dist(s,e);
  if(d<50){console.log('near',d);break;}
  // try 8 dirs briefly, keep best
  let best=null;
  for(let k=0;k<8;k++){const a=k*Math.PI/4; const s0=await st(); const d0=dist(s0,e);
    await touch('touchStart',[{x:cx,y,id:7}]); await touch('touchMove',[{x:cx+Math.cos(a)*30,y:y+Math.sin(a)*30,id:7}]); await page.waitForTimeout(350); await touch('touchEnd',[]);
    const s1=await st(); const d1=dist(s1,e); if(d1<d0-8){best=a;break;} }
  if(best===null) break;
  await touch('touchStart',[{x:cx,y,id:7}]); await touch('touchMove',[{x:cx+Math.cos(best)*30,y:y+Math.sin(best)*30,id:7}]);
  for(let j=0;j<14;j++){await page.waitForTimeout(120); const s2=await st(); if(dist(s2,e)<50)break;} await touch('touchEnd',[]);
}
s=await st(); console.log('after walk',JSON.stringify(s).slice(0,300)); await shot('10-near-enemy');
// find enemy screen pos: scan tap grid in act zone
const hp0=s.en.map(e=>e.hp).join();
let hit=null;
for(let ty=250;ty<H-250&&!hit;ty+=70) for(let tx=W/2-60;tx<W-40&&!hit;tx+=60){
  await touch('touchStart',[{x:tx,y:ty,id:9}]); await touch('touchEnd',[]); await page.waitForTimeout(150);
  const s3=await st(); if(s3.en.map(e=>e.hp).join()!==hp0){hit={tx,ty};}
}
console.log('enemy hit by tap at',hit); await shot('11-after-hit');
// Attack, dodge buttons by tap
const aa=page.locator('button').filter({has:page.locator('xpath=.')}); 
console.log('btns',await page.evaluate(()=>[...document.querySelectorAll('button')].filter(e=>{const r=e.getBoundingClientRect();return r.width>40&&r.bottom>500&&r.right>innerWidth*0.45&&r.top<innerHeight-60}).map(e=>{const r=e.getBoundingClientRect();return `${e.className} ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)} "${(e.getAttribute('aria-label')||'')}"`})));
console.log('LOG',JSON.stringify(log)); await b.close();
