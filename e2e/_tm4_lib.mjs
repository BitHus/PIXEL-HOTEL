import { chromium } from 'playwright';
export const OUT='../docs/art-sheets/travel-map-4dec';
export const ARGS={args:['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']};
export const URL='http://localhost:4791/three.html?e2e';
export async function open(b,W,H){
  const ctx=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:2,hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const page=await ctx.newPage(); const log=[];
  page.on('console',m=>m.type()==='error'&&log.push(m.text().slice(0,200)));
  page.on('pageerror',e=>log.push('pageerror '+String(e).slice(0,200)));
  const shot=(n,o={})=>page.screenshot({path:`${OUT}/${n}-${W}.png`,scale:'css',...o});
  const btn=async(re)=>page.evaluate((s)=>{const e=[...document.querySelectorAll('button,[role=button]')].find(x=>new RegExp(s,'i').test((x.getAttribute('aria-label')||'')+' '+(x.title||'')+' '+x.innerText)&&x.getBoundingClientRect().width>0);if(!e)return null;const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]},re);
  const tapB=async(re)=>{const p=await btn(re);if(p)await page.touchscreen.tap(...p);return p;};
  return {ctx,page,log,shot,btn,tapB};
}
export async function newGame(page){
  await page.goto(URL); await page.waitForTimeout(4000);
  if(await page.getByLabel('Display name').count()){await page.getByLabel('Display name').fill('Bartholomew Long'); await page.getByText('Next: your room').click(); await page.getByText('Open my tavern').click();}
  await page.waitForTimeout(3000);
}
/** overlap report: pairs of visible text boxes inside sel that intersect, plus children clipped by sel bounds */
export async function overlaps(page,sel){
  return page.evaluate((sel)=>{const root=document.querySelector(sel); if(!root) return 'no '+sel;
    const els=[...root.querySelectorAll('.tm-label,.tm-row-name,.tm-row-sub,.here-tag,.lock-tag,.tm-badge,.tw-label,.tw-zbtn,.tm-pin')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&getComputedStyle(e).visibility!=='hidden'});
    const out=[]; const R=els.map(e=>e.getBoundingClientRect());
    for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){const a=R[i],b=R[j]; if(els[i].contains(els[j])||els[j].contains(els[i]))continue; if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1) out.push(els[i].className+':'+els[i].textContent.slice(0,14)+' X '+els[j].className+':'+els[j].textContent.slice(0,14));}
    return out;},sel);
}
export { chromium };
