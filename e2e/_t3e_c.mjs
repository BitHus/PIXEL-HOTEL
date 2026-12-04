import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,tap,log}=t;
await page.touchscreen.tap(190,262); await page.waitForTimeout(2500);
const clk=(n)=>page.evaluate((n)=>{const els=[...document.querySelectorAll('.ui-panel *')].filter(e=>e.children.length<4&&e.textContent.trim().startsWith(n)&&e.getBoundingClientRect().width>0); const e=els[els.length-1]; if(!e) return 'none'; e.click(); return e.tagName+'.'+e.className;},n);
for (const n of ['Cravings this week',"Visitors' Book",'Tavern fun','Regulars']) {
  console.log(n, await clk(n)); await page.waitForTimeout(700);
  await page.evaluate(()=>{const s=document.querySelector('.ui-panel [class*=scroll], .ui-panel .body')||document.querySelector('.ui-panel'); });
  await shot('04-'+n.replace(/\W/g,''));
  await clk(n); await page.waitForTimeout(300);
}
console.log('LOG',log.join('\n')); await t.b.close();
