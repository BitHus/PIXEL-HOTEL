import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
export const OUT='r3dec2-shots'; mkdirSync(OUT,{recursive:true});
export async function start(key,W,H,query='?e2e',mobile=true){
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport:{width:W,height:H}, deviceScaleFactor:mobile?2:1, hasTouch:mobile, isMobile:mobile });
  const page = await ctx.newPage();
  const log=[];
  page.on('console',m=>(m.type()==='error')&&log.push(`${m.type()}: ${m.text().slice(0,200)}`));
  page.on('pageerror',e=>log.push('pageerror '+String(e).slice(0,300)));
  page.on('response',r=>r.status()>=400&&log.push(`HTTP ${r.status()} ${r.url()}`));
  const shot=(n)=>page.screenshot({path:`${OUT}/${key}-${n}.png`,scale:'css'});
  const tap=async(loc)=>{ if(mobile) await loc.tap(); else await loc.click(); };
  await page.goto('https://pocketbarrel.com/'+query); await page.waitForTimeout(4000);
  const nm=page.locator('input[type="text"], input:not([type])').first();
  for(let i=0;i<2&&!(await nm.count());i++){const t=page.locator('button:visible').filter({hasText:/new|start|play/i}).first(); if(await t.count()) await tap(t); await page.waitForTimeout(1200);}
  if(await nm.count()) await nm.fill('Tess');
  for(const t of ['Next: your room','Open my tavern']){const l=page.locator(`button:has-text("${t}")`).first(); if(await l.count()) await tap(l); await page.waitForTimeout(1000); if(t==='Open my tavern'&&process.env.PEN){for(let i=0;i<8;i++){await shot('pen-'+i);await page.waitForTimeout(700);}}}
  await page.waitForTimeout(6000);
  const th=page.locator('button:visible:has-text("Thanks")').first(); if(await th.count()) await tap(th);
  await page.waitForTimeout(1500);
  const hud=()=>page.evaluate(()=>[...document.querySelectorAll('#ui button, #ui [role=button]')].map(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.right>0&&b.bottom>0&&getComputedStyle(e).visibility!=='hidden'?`${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)} "${(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,28)}"`:null}).filter(Boolean).join('\n'));
  return {b,ctx,page,log,shot,tap,hud};
}
