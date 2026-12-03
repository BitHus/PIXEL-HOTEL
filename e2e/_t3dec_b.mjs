import { start } from './_t3dec_lib.mjs';
const [,, key, W, H] = process.argv;
const t = await start(key,+W,+H); const {page,shot,tap,hud,log}=t;
// letter real tap
const env=page.locator('.letter-env').first();
console.log('env', await env.count());
const bb=await env.boundingBox(); console.log(bb);
await page.touchscreen.tap(bb.x+bb.width/2, bb.y+bb.height/2); await page.waitForTimeout(1200);
await shot('10-letter');
console.log('HUD after letter\n'+await hud());
await page.keyboard.press('Escape'); await page.waitForTimeout(500);
// chat bar
const chat=await page.evaluate(()=>[...document.querySelectorAll('[class*=ch3d],[class*=chat]')].map(e=>{const b=e.getBoundingClientRect();return `${e.className} ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)}`}));
console.log('CHAT', chat.join('\n'));
await b_done();
async function b_done(){ console.log('LOG',log.join('\n')); await t.b.close(); }
