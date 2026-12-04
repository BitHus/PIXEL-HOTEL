import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,log}=t;
await page.evaluate(()=>{const a=window.__ph3d.api; a.state.player.gear.push('copper_shovel');});
await page.touchscreen.tap(382,693); await page.waitForTimeout(1500);
await page.evaluate(()=>{const e=[...document.querySelectorAll('#ui button')].filter(b=>/^Your land/.test(b.textContent.trim())&&b.getBoundingClientRect().width>0).pop(); e.click();});
await page.waitForTimeout(9000); await shot('21-realm');
console.log(await page.evaluate(()=>[...document.querySelectorAll('#ui button, #ui [role=button]')].filter(b=>b.getBoundingClientRect().width>0).map(b=>b.textContent.trim().slice(0,14)+'@'+Math.round(b.getBoundingClientRect().x)+','+Math.round(b.getBoundingClientRect().y)).join('|')));
console.log('LOG',log.join('\n')); await t.b.close();
