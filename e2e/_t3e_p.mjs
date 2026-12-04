import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,log}=t;
await page.touchscreen.tap(382,693); await page.waitForTimeout(1500);
await page.evaluate(()=>{const e=[...document.querySelectorAll('#ui button')].filter(b=>/^Your land/.test(b.textContent.trim())&&b.getBoundingClientRect().width>0).pop(); e.click();});
await page.waitForTimeout(9000);
await page.mouse.click(100,250); await page.waitForTimeout(3000);
await page.mouse.click(330,180); await page.waitForTimeout(4500); await shot('24-water');
const fr=[]; 
await page.keyboard.down('KeyC');
for(let i=0;i<6;i++){ await page.waitForTimeout(350); await shot('24-spin'+i); }
await page.keyboard.up('KeyC');
console.log('LOG',log.join('\n')); await t.b.close();
