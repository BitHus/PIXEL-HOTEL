import { chromium } from 'playwright';
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const ctx=await b.newContext({viewport:{width:412,height:915},deviceScaleFactor:2,hasTouch:true,isMobile:true});
const p=await ctx.newPage(); const errs=[];p.on('pageerror',e=>errs.push(String(e)));
await p.goto('https://pocketbarrel.com/?e2e&season=midwinter');
for(const ms of [1500,2500,3500]){await p.waitForTimeout(ms===1500?1500:1000);await p.screenshot({path:`r3dec-shots/mw-pen-${ms}.png`,scale:'css'});}
console.log(await p.evaluate(()=>[...document.querySelectorAll('[class*=pennant]')].map(e=>e.className+' '+JSON.stringify(e.getBoundingClientRect()))));
console.log(errs); await b.close();
