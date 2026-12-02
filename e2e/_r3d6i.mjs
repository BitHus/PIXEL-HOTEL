import { boot } from './_r3d6lib.mjs';
const t = await boot('d');
const { page, S, input } = t;
await page.evaluate(() => {
  const R = window.__ph3d.stage.renderer; const o = R.render.bind(R); R.render = (s, cam) => { window.__cam = cam; return o(s, cam); }; window.__s = [];
  const me = window.__ph3d.me;
  const f = () => { const c = window.__cam; if (!c) { requestAnimationFrame(f); return; } c.updateMatrixWorld(); window.__s.push({ t: performance.now(), x: c.position.x, y: c.position.y, z: c.position.z, zoom: c.zoom, qy: c.quaternion.y, qw: c.quaternion.w, ax: me?.c?.position?.x ?? me?.ground?.position?.x, az: me?.c?.position?.z }); requestAnimationFrame(f); }; requestAnimationFrame(f);
});
const mark = () => page.evaluate(() => window.__s.length);
const stats = async (a, b, label) => {
  const r = await page.evaluate(([a, b]) => { const s = window.__s.slice(a, b); let mx = 0, mxz = 0, mxq=0, big=0; const dts=[]; for (let i=1;i<s.length;i++){ const d=Math.hypot(s[i].x-s[i-1].x,s[i].z-s[i-1].z); mx=Math.max(mx,d); mxz=Math.max(mxz,Math.abs(s[i].zoom-s[i-1].zoom)); mxq=Math.max(mxq,Math.abs(s[i].qy-s[i-1].qy)); dts.push(s[i].t-s[i-1].t);} dts.sort((p,q)=>p-q); return { n: s.length, maxStep: mx.toFixed(3), maxZoomStep: mxz.toFixed(4), maxQ: mxq.toFixed(4), p99dt: dts[Math.floor(dts.length*0.99)]?.toFixed(1), first: s[0], last: s[s.length-1] }; }, [a, b]);
  console.log(label, JSON.stringify(r));
};
const drag = async (btn, x0, y0, x1, y1, steps = 20) => { await page.mouse.move(x0, y0); await page.mouse.down({ button: btn }); for (let i = 1; i <= steps; i++) { await page.mouse.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); await page.waitForTimeout(16); } await page.mouse.up({ button: btn }); };
await S('80-start'); await page.waitForTimeout(500);
let a = await mark(); await drag('left', 640, 500, 440, 400); await page.waitForTimeout(1200); await stats(a, await mark(), 'LEFT-PAN'); await S('81-leftpan');
a = await mark(); await drag('middle', 640, 500, 800, 450); await page.waitForTimeout(1200); await stats(a, await mark(), 'MIDDLE'); 
a = await mark(); await drag('right', 640, 400, 840, 400); await page.waitForTimeout(1500); await stats(a, await mark(), 'RIGHT-ORBIT'); await S('82-orbit');
a = await mark(); for (let i=0;i<5;i++){ await page.mouse.move(640,400); await page.mouse.wheel(0,-100); await page.waitForTimeout(60);} await page.waitForTimeout(1200); await stats(a, await mark(), 'WHEEL-IN'); await S('83-zoomin');
a = await mark(); for (let i=0;i<8;i++){ await page.mouse.wheel(0,120); await page.waitForTimeout(60);} await page.waitForTimeout(1200); await stats(a, await mark(), 'WHEEL-OUT'); await S('84-zoomout');
// accidental walk after left drag? read avatar before/after
const av0 = await page.evaluate(() => { const s = window.__s.at(-1); return [s.ax, s.az]; });
await drag('left', 700, 600, 500, 600); await page.waitForTimeout(2500);
const av1 = await page.evaluate(() => { const s = window.__s.at(-1); return [s.ax, s.az]; });
console.log('avatar before/after left drag', av0, av1);
console.log(t.errors);
await t.browser.close();
