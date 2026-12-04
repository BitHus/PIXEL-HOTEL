import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,tap,log}=t;
await page.touchscreen.tap(385,28); await page.waitForTimeout(1200); await shot('06-menu');
const clk=(n)=>page.evaluate((n)=>{const els=[...document.querySelectorAll('#ui *')].filter(e=>e.children.length<4&&e.textContent.trim()===n&&e.getBoundingClientRect().width>0); const e=els[els.length-1]; if(!e) return 'none'; e.click(); return e.tagName;},n);
console.log(await clk('Midwinter')); await page.waitForTimeout(1500); await shot('06-midwinter-card');
console.log(await page.evaluate(()=>[...document.querySelectorAll('.ui-panel')].filter(e=>e.getBoundingClientRect().width>0).map(e=>e.innerText.slice(0,1200)).join('\n===\n')));
console.log('LOG',log.join('\n')); await t.b.close();
