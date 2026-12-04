import { chromium } from 'playwright';
export const OUT='../docs/tester-4dec-day3';
export const ARGS={args:['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']};
export async function open(b,W,H,{seed=null}={}){
  const ctx=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:2,hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const page=await ctx.newPage(); const log=[];
  page.on('console',m=>m.type()==='error'&&log.push(m.text().slice(0,200)));
  page.on('pageerror',e=>log.push('pageerror '+String(e).slice(0,200)));
  page.on('response',r=>r.status()>=400&&log.push('HTTP '+r.status()+' '+r.url()));
  if(seed) await page.addInitScript((p)=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem('ph3d:pixel-hotel.save.v54',p);sessionStorage.setItem('seeded','1');}},seed);
  const cdp=await ctx.newCDPSession(page);
  const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(p=>({x:p.x,y:p.y,id:p.id,radiusX:8,radiusY:8}))});
  const shot=n=>page.screenshot({path:`${OUT}/${W}-${n}.png`,scale:'css'});
  const txt=async(n=500)=>(await page.evaluate(()=>document.body.innerText)).replace(/\n/g,' | ').slice(0,n);
  const btn=async(re)=>page.evaluate((s)=>{const e=[...document.querySelectorAll('button,[role=button]')].find(x=>new RegExp(s,'i').test((x.getAttribute('aria-label')||'')+' '+(x.title||'')+' '+x.innerText)&&x.getBoundingClientRect().width>0);if(!e)return null;const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]},re);
  const tapB=async(re)=>{const p=await btn(re);if(p)await page.touchscreen.tap(...p);return p;};
  return {ctx,page,log,touch,shot,txt,btn,tapB};
}
export async function maker(page){
  if(await page.getByLabel('Display name').count()){await page.getByLabel('Display name').fill('Tess'); await page.getByText('Next: your room').click(); await page.getByText('Open my tavern').click();}
}
export { chromium };
