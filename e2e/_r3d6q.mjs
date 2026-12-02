import { boot } from './_r3d6lib.mjs';
const t = await boot('d');
const { page, S, input } = t;
await t.ctx.addInitScript(() => { try { const k='ph3d:pixel-hotel.save.v53'; const j=JSON.parse(localStorage.getItem(k)); if(j){ j.state.player.level=8; localStorage.setItem(k, JSON.stringify(j)); } } catch(e){} });
await page.reload(); await page.waitForTimeout(4500);
await input.tap(1245,643); await page.waitForTimeout(900);
await page.getByText('The crypt').first().click(); await page.waitForTimeout(1500);
await page.getByText(/Enter for/).first().click(); await page.waitForTimeout(5000);
await page.evaluate(() => { window.__evs = new Set(); const g = window.__ph3d; const w = g.api.dungeonAdvance.bind(g.api); g.api.dungeonAdvance = async (...a) => { const u = await w(...a); u?.run?.events?.forEach(e => window.__evs.add(e.type||e.kind||JSON.stringify(e).slice(0,40))); return u; }; });
const proj = (x, z, y = 0.5) => page.evaluate(([x, z, y]) => { const cam = window.__ph3d.crypt.camera; cam.updateMatrixWorld(); const v = cam.position.clone().set(x / 32, y, z / 32).project(cam); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; }, [x, z, y]);
const snap = () => page.evaluate(() => { const r = window.__ph3d.crypt.run; return { floor: r.floor, status: r.status, hp: r.player.hp, p: r.player, en: r.enemies.filter(e=>e.hp>0).map(e=>({ k: e.kind, x: e.x, y: e.y, z: e.z, hp: e.hp })), exit: r.map?.exit ?? null, mapkeys: Object.keys(r.map||{}), kills: r.kills }; });
const s0 = await snap(); console.log(JSON.stringify({ pk: Object.keys(s0.p), mk: s0.mapkeys, exit: s0.exit, en: s0.en.slice(0,3) }));
let split = false; const seen = new Set();
for (let i = 0; i < 40; i++) {
  const s = await snap();
  s.en.forEach(e => seen.add(e.k));
  if (s.status !== 'active' && s.status !== undefined && s.status!=='running') { console.log('status', s.status); }
  const px = s.p.x, py = s.p.y ?? s.p.z;
  const tgt = s.en.filter(e=>e.k==='twin_ooze'||e.k==='slime').sort((a,b)=>Math.hypot(a.x-px,(a.y??a.z)-py)-Math.hypot(b.x-px,(b.y??b.z)-py))[0] || s.en[0];
  if (!tgt) { console.log('no enemies'); break; }
  const sc = await proj(tgt.x, tgt.y ?? tgt.z); 
  await input.tap(Math.max(5,Math.min(1275,sc.x)), Math.max(5,Math.min(795,sc.y)));
  await page.keyboard.down('f'); await page.waitForTimeout(700); await page.keyboard.up('f');
  const n = (await snap()).en.filter(e=>e.k==='twin_ooze').length; if (n > s.en.filter(e=>e.k==='twin_ooze').length) split = true;
  if (i === 10) await S('104-fight');
}
const e = await snap();
const ex = e.exit; const pe = await proj(ex.c*32+16, ex.r*32+16, 0.2); console.log('exit screen', JSON.stringify(pe));
await input.tap(Math.max(5,Math.min(1275,pe.x)), Math.max(5,Math.min(795,pe.y)));
for (let k=0;k<12;k++){ await page.waitForTimeout(700); const q = await snap(); console.log('t',k,'floor',q.floor,'status',q.status,'p',q.p.x|0,q.p.y|0,'armed',q.p.exitArmed); if(k==3) await S('106-exit'); }
console.log('btn', await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(e=>/Go deeper/.test(e.innerText)); const r=b.getBoundingClientRect(); const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return JSON.stringify({r:r.toJSON(), top: top?.tagName+'.'+top?.className, same: top===b||b.contains(top), disabled:b.disabled});})); await page.mouse.click(700,435); await page.waitForTimeout(300); console.log('calls', await page.evaluate(()=>JSON.stringify(window.__ph3d.crypt.calls?.slice?.(-3) ?? window.__ph3d.crypt.calls))); for (let k=0;k<6;k++){ await page.waitForTimeout(500); const q = await snap(); console.log('after deeper',k,'floor',q.floor,'status',q.status,'hp',q.hp,'en',q.en.length); if(k==1) await S('107-floor2'); }
await page.waitForTimeout(1500); await S('108-floor2b');
console.log('split seen', split, 'kinds', [...seen], 'hp', e.hp, 'kills', e.kills, 'floor', e.floor, 'events', await page.evaluate(()=>[...window.__evs]));
await S('105-after');
console.log(t.errors); await t.browser.close();
