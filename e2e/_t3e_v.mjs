import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,log}=t;
await page.evaluate(async()=>{const a=window.__ph3d.api; const m=a.state.player.materials; Object.assign(m,{dirt:20,stone:20,plank:10,glass:5,brick:6,clay:6,thatch:6,dirt_seed:4,stone_seed:3,turnip_seed:5,pumpkin_seed:2,glass_seed:2,carrot:4,root_ale:3,copper_bar:2}); await a.tidyBag(); a.debugGiveFurniture(['lamp','stove']);});
await page.waitForTimeout(800);
await page.touchscreen.tap(373,885); await page.waitForTimeout(1200); await shot('60-bag-all');
for(const n of ['Blocks','Seeds','Food & drink','Furniture','Clothes','Other']){ const ok=await page.evaluate(n=>{const b=[...document.querySelectorAll('#ui button')].filter(b=>b.textContent.trim().startsWith(n)&&b.getBoundingClientRect().width>0)[0]; if(b){b.click();return true}return false},n); await page.waitForTimeout(700); await shot('60-bag-'+n.slice(0,4)); }
console.log('LOG',log.join('\n')); await t.b.close();
