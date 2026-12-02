// TEMP PC MOUSE check (real mouse events, 1280x800).
import { boot } from './_r3d4lib.mjs';
import fs from 'fs';
fs.mkdirSync('r3d4-shots', { recursive: true });
const b = await boot('d');
const { page, errors } = b;
const st = () => page.evaluate(() => { const r = window.__ph3d.rig; const c = r.camera; return { zoom: c.zoom, x: +c.position.x.toFixed(3), z: +c.position.z.toFixed(3), y: +Math.atan2(c.position.x, c.position.z).toFixed(3) }; });
const out = {};
out.start = await st();
// wheel zoom (eased: read mid and settled)
await page.mouse.move(640, 400);
await page.mouse.wheel(0, -300);
await page.waitForTimeout(40);
out.wheelMid = await st();
await page.waitForTimeout(700);
out.wheelEnd = await st();
// left drag on empty floor = pan
await page.mouse.move(300, 600); await page.mouse.down();
for (let i = 1; i <= 8; i++) { await page.mouse.move(300 + i * 25, 600 - i * 5); await page.waitForTimeout(16); }
out.cursorDuring = await page.evaluate(() => document.querySelector('canvas')?.style.cursor);
await page.mouse.up();
out.leftEnd = await st();
await page.waitForTimeout(600);
out.leftGlide = await st();
out.cursorAfter = await page.evaluate(() => document.querySelector('canvas')?.style.cursor);
// right drag = orbit
await page.mouse.move(640, 400); await page.mouse.down({ button: 'right' });
for (let i = 1; i <= 10; i++) { await page.mouse.move(640 + i * 20, 400); await page.waitForTimeout(16); }
out.rightMid = await st();
await page.mouse.up({ button: 'right' });
await page.waitForTimeout(1200);
out.rightEnd = await st();
// middle drag = pan
await page.mouse.move(640, 400); await page.mouse.down({ button: 'middle' });
for (let i = 1; i <= 8; i++) { await page.mouse.move(640 - i * 20, 400 + i * 10); await page.waitForTimeout(16); }
out.midMid = await st();
await page.mouse.up({ button: 'middle' });
await page.waitForTimeout(600);
out.midEnd = await st();
// contextmenu prevented
out.ctxPrevented = await page.evaluate(() => { const e = new MouseEvent('contextmenu', { cancelable: true, bubbles: true }); document.querySelector('canvas').dispatchEvent(e); return e.defaultPrevented; });
console.log(JSON.stringify(out, null, 1));
console.log('ERRORS', errors.length, errors.slice(0, 5));
await b.browser.close();
