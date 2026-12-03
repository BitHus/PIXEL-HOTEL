import { start } from './_t3dec_lib.mjs';
const [,, key, W, H] = process.argv;
const t = await start(key,+W,+H); const {page,shot,tap,hud,log}=t;
const clickLbl=async(re)=>{const l=page.locator('#ui button:visible').filter({hasText:re}).first(); if(await l.count()){await tap(l);return true} return false};
const byLabel=(s)=>page.locator(`#ui button.icon-btn[aria-label^="${s}"]:visible, #ui button.gm3d-btn[aria-label^="${s}"]:visible`).first();
// close letter if shown
const cl=page.locator("#ui button:visible",{hasText:/^Close$/}).first(); if(await cl.count()) await tap(cl);
await page.waitForTimeout(500);
await tap(byLabel('Menu')); await page.waitForTimeout(900); await shot('20-menu');
console.log('MENU\n'+await hud());
await page.keyboard.press('Escape'); await page.waitForTimeout(500);
await tap(byLabel('Bag')); await page.waitForTimeout(1200); await shot('21-bag');
await page.keyboard.press('Escape'); await tap(byLabel('Bag')).catch(()=>{}); await page.waitForTimeout(600);
await page.keyboard.press("Escape"); await tap(page.locator("button.icon-btn[aria-label^=Worlds]").first()); await page.waitForTimeout(1200); await shot('22-worlds');
console.log('WORLDS\n'+await hud());
console.log('LOG',log.join('\n')); await t.b.close();
