import { chromium } from 'playwright';
export const OUT='r4dec2-shots';
export const URL='https://pocketbarrel.com/';
export async function open(b,W,H,seed){
  const ctx=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:2,hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const page=await ctx.newPage(); const log=[];
  page.on('console',m=>m.type()==='error'&&log.push(m.text().slice(0,200)));
  page.on('pageerror',e=>log.push('pageerror '+String(e).slice(0,200)));
  page.on('response',r=>r.status()>=400&&log.push('HTTP '+r.status()+' '+r.url()));
  await page.addInitScript(p=>{localStorage.setItem('ph3d:updateLettersOff','1');if(p&&!sessionStorage.getItem('seeded')){localStorage.setItem('ph3d:pixel-hotel.save.v53',p);sessionStorage.setItem('seeded','1');}},seed||null);
  const cdp=await ctx.newCDPSession(page);
  const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(p=>({x:p.x,y:p.y,id:p.id,radiusX:8,radiusY:8}))});
  const shot=n=>page.screenshot({path:`${OUT}/${W}-${n}.png`,scale:'css'});
  return {ctx,page,log,touch,shot};
}
export async function newGame(page,q='?e2e'){
  await page.goto(URL+q); await page.waitForTimeout(4000);
  if(await page.getByLabel('Display name').count()){await page.getByLabel('Display name').fill('Tess'); await page.getByText('Next: your room').click(); await page.getByText('Open my tavern').click();}
  await page.waitForTimeout(6000);
  for(const t of ['Continue','Thanks']){const l=page.locator(`button:visible:has-text("${t}")`).first(); if(await l.count()){await l.tap().catch(()=>{}); await page.waitForTimeout(1500);}}
}
export { chromium };
export const ARGS={args:['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']};
