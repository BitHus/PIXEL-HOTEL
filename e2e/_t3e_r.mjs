import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,log}=t;
const clk=(n)=>page.evaluate((n)=>{const els=[...document.querySelectorAll('#ui *')].filter(e=>e.children.length<4&&e.textContent.trim()===n&&e.getBoundingClientRect().width>0); const e=els[els.length-1]; if(!e) return 'none'; e.click(); return e.tagName;},n);
await page.evaluate(()=>{const p=window.__ph3d.api.state.player; const n=Date.now(); p.seen['enemy:slime']={count:11,firstSeenAt:n}; p.seen['enemy:bat']={count:60,firstSeenAt:n}; p.seen.mudfin={count:7,firstSeenAt:n}; p.seen.reed_minnow={count:2,firstSeenAt:n}; p.fishRecords={mudfin:{cm:45,g:1500,at:n}}; p.seen.roasted_turnip={count:6,firstSeenAt:n}; p.seen['served:roasted_turnip']={count:6,firstSeenAt:n};});
await page.touchscreen.tap(385,28); await page.waitForTimeout(900); await clk('Book'); await page.waitForTimeout(1200);
for(const [n,x,y] of [['enemy',42,180],['fish',270,132],['food',213,132]]){ await page.touchscreen.tap(x,y); await page.waitForTimeout(900); await shot('31-book-'+n); console.log(n,await page.evaluate(()=>document.querySelector('.ui-panel').innerText.replace(/\n/g,' / ').slice(0,700)));}
console.log('LOG',log.join('\n')); await t.b.close();
