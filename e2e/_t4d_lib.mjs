import { chromium } from 'playwright';
export const OUT='../docs/tester-4dec-day';
export const URL='https://pocketbarrel.com/';
export const ARGS={args:['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']};
export async function open(b,W,H,{seed=null,letters=true}={}){
  const ctx=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:2,hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const page=await ctx.newPage(); const log=[];
  page.on('console',m=>m.type()==='error'&&log.push(m.text().slice(0,200)));
  page.on('pageerror',e=>log.push('pageerror '+String(e).slice(0,200)));
  page.on('response',r=>r.status()>=400&&log.push('HTTP '+r.status()+' '+r.url()));
  await page.addInitScript(([p,l])=>{if(l)localStorage.setItem('ph3d:updateLettersOff','1');if(p&&!sessionStorage.getItem('seeded')){localStorage.setItem('ph3d:pixel-hotel.save.v53',p);sessionStorage.setItem('seeded','1');}},[seed,letters]);
  const cdp=await ctx.newCDPSession(page);
  const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(p=>({x:p.x,y:p.y,id:p.id,radiusX:8,radiusY:8}))});
  const shot=n=>page.screenshot({path:`${OUT}/${W}-${n}.png`,scale:'css'});
  return {ctx,page,log,touch,shot};
}
export async function maker(page){
  if(await page.getByLabel('Display name').count()){await page.getByLabel('Display name').fill('Tess'); await page.getByText('Next: your room').click(); await page.getByText('Open my tavern').click();}
}
export { chromium };
import fs from 'fs';
export async function seed(b,W,H){
  const f='_t4n_seed.json'; if(fs.existsSync(f)) return fs.readFileSync(f,'utf8');
  const a=await open(b,W,H); await a.page.goto(URL+'?e2e'); await a.page.waitForTimeout(5000); await maker(a.page); await a.page.waitForTimeout(8000);
  const raw=await a.page.evaluate(()=>localStorage.getItem('ph3d:pixel-hotel.save.v53')); const j=JSON.parse(raw); j.state.player.level=12; j.state.player.xp=99999; await a.ctx.close();
  const s=JSON.stringify(j); fs.writeFileSync(f,s); return s;
}
export async function enterRealm(page){
  await page.evaluate(()=>{void window.__ph3d.realm.askEnter();}); await page.waitForTimeout(1500);
  const ent=page.getByRole('button',{name:/Enter|Go|Visit/}).first(); if(await ent.count()) await ent.tap();
}
