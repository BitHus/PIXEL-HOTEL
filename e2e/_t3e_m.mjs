import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,log}=t;
console.log(await page.evaluate(async()=>{const a=window.__ph3d.api; const m=a.state.player.materials; m.copper_ore=9; m.copper_bar=6; const p=await a.getPlayer(); return JSON.stringify(p.materials)+' '+p.gear;}));
await page.waitForTimeout(1500);
console.log(await page.evaluate(async()=>JSON.stringify((await window.__ph3d.api.getPlayer()).materials)));
await t.b.close();
