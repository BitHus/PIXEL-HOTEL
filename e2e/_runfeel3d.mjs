// Coder RUN 3D-3 feel check (temp): crypt walk smoothness + wind-up tell + hit, mine hold-dig stays put + diagonal. node e2e/_runfeel3d.mjs <outdir> <port>
import { chromium } from 'playwright';
const out = process.argv[2];
const port = process.argv[3] ?? '5299';
const url = `http://localhost:${port}/three.html?notitle&e2e`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [name, w, h] of [['p', 360, 780], ['d', 1280, 800]]) {
  for (const place of ['crypt', 'mine']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'p', deviceScaleFactor: name === 'p' ? 2 : 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.routeWebSocket(/.*/, () => {});
    await page.goto(url);
    await page.waitForTimeout(2500);
    const nm = page.locator('input[type="text"], input:not([type])').first();
    if (await nm.count()) await nm.fill('Tess');
    for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
      const l = page.locator(sel).first();
      if (await l.count()) await l.dispatchEvent('click');
      await page.waitForTimeout(700);
    }
    await page.waitForTimeout(3000);
    await page.evaluate(async (place) => {
      const g = window.__ph3d;
      g.api.state.player.level = 5;
      const r = place === 'mine' ? await g.api.mineStart() : await g.api.dungeonStart([]);
      if (r) await g[place].enter(r, false);
    }, place);
    await page.waitForTimeout(2500);
    const S = (n) => page.screenshot({ path: `${out}/${name}-${place}-${n}.png` });
    await S('0');
    // Screen point of a world cell centre (units) through the run camera.
    const proj = (place, c, r, y) =>
      page.evaluate(([place, c, r, y]) => {
        const cam = window.__ph3d[place].camera;
        const v = cam.position.clone().set(c, y, r).project(cam);
        return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
      }, [place, c, r, y]);
    if (place === 'crypt') {
      // Walk: sample the drawn avatar position each frame for 1 s.
      const steps = await page.evaluate(async () => {
        const g = window.__ph3d;
        const run = g.crypt.run;
        const p = run.player;
        // walk toward the nearest open floor 3 blocks away
        const dirs = [[96, 0], [-96, 0], [0, 96], [0, -96]];
        const cols = run.map.cols;
        const ok = dirs.find(([dx, dy]) => run.map.blocks[Math.floor((p.y + dy) / 32) * cols + Math.floor((p.x + dx) / 32)] === 'floor');
        await g.api.dungeonInput({ t: 'click_point', x: p.x + ok[0], y: p.y + ok[1] });
        const xs = [];
        let last = { ...g.me.c.pos };
        await new Promise((done) => {
          const t0 = performance.now();
          const f = () => {
            const q = g.me.c.pos;
            xs.push(+Math.hypot(q.x - last.x, q.y - last.y).toFixed(2));
            last = { ...q };
            if (performance.now() - t0 < 900) requestAnimationFrame(f);
            else done();
          };
          requestAnimationFrame(f);
        });
        return xs;
      });
      console.log(name, 'crypt walk px/frame', steps.join(' '));
      // Wait for a wind-up: walk at the nearest enemy, screenshot while windupMs > 0.
      const shot = await page.evaluate(async () => {
        const g = window.__ph3d;
        const e = g.crypt.run.enemies[0];
        if (!e) return 'no enemy';
        g.api.state.player; // keep
        await g.api.dungeonInput({ t: 'click_point', x: e.x, y: e.y });
        const t0 = performance.now();
        while (performance.now() - t0 < 12000) {
          await new Promise((r) => setTimeout(r, 30));
          const w = g.crypt.run?.enemies.find((x) => x.windupMs > 0);
          if (w) return `windup ${w.kind} ${w.windupMs}`;
        }
        return 'no windup';
      });
      console.log(name, 'crypt', shot);
      await page.waitForTimeout(60);
      await S('windup');
      // A hit: tap the enemy through the real input (mouse/touch at its screen point).
      const target = await page.evaluate(() => window.__ph3d.crypt.run?.enemies[0]);
      if (target) {
        const s = await proj('crypt', target.x / 32, target.y / 32, 0.3);
        if (name === 'p') await page.touchscreen.tap(s.x, s.y);
        else await page.mouse.click(s.x, s.y);
        await page.waitForTimeout(500);
        await S('hit');
      }
    } else {
      // Hold-dig on a solid block next to the avatar for 3 s: list the blocks it dug.
      const pick = await page.evaluate(() => {
        const run = window.__ph3d.mine.run;
        const cols = run.map.cols;
        const ac = Math.floor(run.player.x / 32);
        const ar = Math.floor(run.player.y / 32);
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const k = run.dig.kinds[(ar + dr) * cols + ac + dc];
          if (k && k !== 'bedrock') return { c: ac + dc, r: ar + dr };
        }
        return null;
      });
      if (pick) {
        const s = await proj('mine', pick.c + 0.5, pick.r + 0.5, 0.9);
        const before = await page.evaluate(() => window.__ph3d.mine.run.dig.kinds.slice());
        await page.mouse.move(s.x, s.y);
        await page.mouse.down();
        await page.waitForTimeout(4000);
        await S('hold');
        await page.mouse.up();
        const dug = await page.evaluate((before) => {
          const run = window.__ph3d.mine.run;
          const cols = run.map.cols;
          return before.map((k, i) => (k && !run.dig.kinds[i] ? `${i % cols},${Math.floor(i / cols)}` : null)).filter(Boolean);
        }, before);
        console.log(name, 'mine hold on', pick, 'dug', dug.join(' '));
      }
      // Diagonal: press a solid diagonal block with solid sides.
      const diag = await page.evaluate(() => {
        const run = window.__ph3d.mine.run;
        const cols = run.map.cols;
        const ac = Math.floor(run.player.x / 32);
        const ar = Math.floor(run.player.y / 32);
        const solid = (c, r) => !!run.dig.kinds[r * cols + c] && run.dig.kinds[r * cols + c] !== 'bedrock';
        for (const [dc, dr] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if (solid(ac + dc, ar + dr)) return { c: ac + dc, r: ar + dr, sides: solid(ac + dc, ar) && solid(ac, ar + dr) };
        return null;
      });
      if (diag) {
        const s = await proj('mine', diag.c + 0.5, diag.r + 0.5, 0.9);
        const before = await page.evaluate(() => window.__ph3d.mine.run.dig.kinds.slice());
        await page.mouse.move(s.x, s.y);
        await page.mouse.down();
        await page.waitForTimeout(2500);
        await page.mouse.up();
        const dug = await page.evaluate((before) => {
          const run = window.__ph3d.mine.run;
          const cols = run.map.cols;
          return before.map((k, i) => (k && !run.dig.kinds[i] ? `${i % cols},${Math.floor(i / cols)}` : null)).filter(Boolean);
        }, before);
        const toast = await page.evaluate(() => document.querySelector('.toast:not([hidden])')?.textContent ?? '');
        console.log(name, 'mine diag', JSON.stringify(diag), 'dug', dug.join(' '), 'toast', toast);
        await S('diag');
      }
    }
    // Potion at 0: tap shows a toast.
    const pot = page.locator(`.run3d-${place} .potion-btn:not(.food-btn)`).first();
    if (await pot.count()) {
      await pot.click({ force: true });
      await page.waitForTimeout(300);
      const toast = await page.evaluate(() => document.querySelector('.toast:not([hidden])')?.textContent ?? '');
      const look = await pot.evaluate((b) => `${b.className} ${b.style.filter} ${b.style.opacity}`);
      console.log(name, place, 'potion0', look, '|', toast);
    }
    console.log(name, place, 'errors', errors.length, errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
}
await browser.close();
