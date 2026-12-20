// From studio run node e2e/tools/seed-return-play.mjs [short|desktop] [--walk] [--brew] [--direct] [--real-time].
// --direct includes --brew and uses the offer at the entrance. Without it, --brew keeps the stove route on touch.
// --brew includes --walk. One potato is staged. Buy one seed, grow it, harvest and start Root ale.
// Only growth uses a clock advance unless --real-time is set. No square, return or hint code is injected.
// With --walk the empty tap, inventory and quiet room are staged. All travel uses player input.
// Otherwise the start on the square and choice of seller are staged to isolate the return.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';

const direct = process.argv.includes('--direct');
const brew = direct || process.argv.includes('--brew');
const realTime = process.argv.includes('--real-time');
const walk = brew || process.argv.includes('--walk');
const modeName = process.argv.slice(2).find(arg => !arg.startsWith('--'));
const modes = [['short', 320, 568, true], ['desktop', 1280, 800, false]].filter(([m]) => !modeName || m === modeName);
assert.ok(modes.length);
const server = await createServer({ root: resolve('client'), logLevel: 'warn', server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null } });

async function play(browser, mode, width, height, touch) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
  const shot = step => page.screenshot({ path: resolve('tools/out/studio-seed-return', (direct ? 'direct-' : brew ? 'brew-' : walk ? 'walk-' : '') + mode + '-' + step + '.png'), scale: 'css' });
  const press = locator => touch ? locator.tap() : locator.click();
  const tap = ({ x, y }) => touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  const gardenOffer = page.locator('button.supply3d').filter({ hasText: /^Walk to garden$/ });
  const gardenHit = async () => {
    await gardenOffer.waitFor({ state: 'visible', timeout: 10000 });
    assert.equal(await page.locator('.supply3d:visible').count(), 1);
    const target = await gardenOffer.evaluate(b => {
      const r = b.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      return { x, y, height: r.height, hit: b.contains(document.elementFromPoint(x, y)),
        fits: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight &&
          b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 1 };
    });
    console.log(mode, 'Walk to garden', target);
    assert.ok(target.hit && target.fits && target.height >= 44);
    return target;
  };
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const bag = () => page.evaluate(() => {
    const { player } = window.__ph3d.api.state;
    return { gems: player.wallet.gems, seeds: player.materials.turnip_seed ?? 0, crops: player.materials.turnip ?? 0 };
  });
  try {
    if (brew && !realTime) await page.clock.install({ time: Date.UTC(2026, 11, 21, 19) });
    await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
    await page.goto(server.resolvedUrls.local[0] + 'three.html?e2e&square=1', { timeout: 90000 });
    await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
    await press(page.getByText('Open my tavern', { exact: true }));
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
    const price = await page.evaluate(async walk => {
      window.dispatchEvent(new Event('guide-skip-all'));
      const { api, places, view, tavern } = window.__ph3d;
      const s = api.state;
      const uid = view.items.find(i => i.typeId === 'tap_stand').uid;
      const materials = { ...s.player.materials, turnip: 0, turnip_seed: 0, potato: 1, root_ale: 0 };
      api.commit({ ...s, player: { ...s.player, materials },
        tavern: { ...s.tavern, guests: [], serveQueue: [], tray: [], taps: [], brews: [], nextGuestInMs: 600000,
          lastLoaded: { ['tap:' + uid + ':1']: 'root_ale' } } });
      await tavern.store.refresh();
      if (!walk) await places.square().enter('tavern');
      return (await api.getSquare()).stalls.find(r => r.id === 'seed_barrow').rows.find(r => r.id === 'turnip_seed').price;
    }, walk);
    const before = await bag();
    assert.equal(before.seeds, 0);
    const openBarrel = async (enabled = false) => {
      await tap(await page.evaluate(() => {
        const { view, rig } = window.__ph3d;
        const p = view.topOf(view.items.find(i => i.typeId === 'tap_stand').uid).clone();
        p.y -= .23;
        return rig.toScreen(p);
      }));
      const recipe = page.locator('.taps-panel:visible .tap-brew');
      assert.match(await recipe.innerText(), /Recipe.*Root ale/i);
      await press(recipe);
      const root = page.locator('.brewing-panel:visible [data-tap-recipe="root_ale"]');
      await root.waitFor({ timeout: 90000 });
      assert.equal(await root.getByRole('button', { name: 'Brew', exact: true }).isEnabled(), enabled);
      return root;
    };
    const approach = async goal => {
      // Pick the furthest reachable floor point in view, stepping along the same route as the game.
      // Read the grid only. Calling api.walk here would already have started a walk in the save.
      const shared = '/@fs/' + resolve('shared/src').replaceAll('\\', '/');
      const exit = page.locator('.door-offer3d:visible').filter({ hasText: 'Out to the square' });
      for (let n = 0; n < 12; n++) {
        if (goal === 'exit' && await exit.isVisible()) return;
        if (goal === 'garden' && await page.evaluate(() => window.__ph3d.realm.active || window.__ph3d.doorPush.busy)) return;
        const target = await page.evaluate(async ({ shared, goal, n }) => {
          const { api, me, rig, view } = window.__ph3d;
          const { doorZoneRect } = await import(shared + '/room.ts');
          const { findPath } = await import(shared + '/nav.ts');
          const mat = doorZoneRect(view.room);
          let end = { x: mat.x + mat.w / 2, y: mat.y + mat.h / 2 };
          if (goal === 'exit') {
            // A corner of the 2x2 mat may be visible when the centre is off
            // the phone. Try the centre, then the edge beside the runner. Stay
            // inside the mat so the door still requires a separate press.
            const spots = [[.5,.5],[.72,.23],[.5,.24],[.25,.25],[.75,.65],[.84,.85],[.5,.85],[.15,.85],[.84,.5],[.15,.5]];
            const blocked=[];
            for (let j = 0; j < spots.length; j++) {
              const [u,v] = spots[(n+j) % spots.length];
              const x = mat.x+mat.w*u, y = mat.y+mat.h*v;
              const pt = rig.toScreen(me.c.root.position.clone().set(x / 32, 0, y / 32));
              const hit = document.elementFromPoint(pt.x,pt.y);
              if (pt.x < 5 || pt.x > innerWidth-5 || pt.y < 75 || pt.y > innerHeight-55 || hit?.tagName !== 'CANVAS') continue;
              const {forgive}=window.__ph3d;
              const point={x:Math.round(pt.x),y:Math.round(pt.y)};
              const choice=forgive.choose(point);
              if (choice) {
                const ref=choice==='exact'?null:choice.cand.ref;
                blocked.push({point,choice:ref?.item?.typeId??'exact',aim:forgive.aim(point)});
                continue;
              }
              return { ...point, floor:{x,y}, before:{...me.pos}, hit:hit.tagName, mat, blocked };
            }
            if (blocked.length) return {turn:true,blocked};
          }
          if (goal === 'garden') end = window.__ph3d.places.realmDoorSpot();
          if (goal === 'tap') {
            const p = view.topOf(view.items.find(i => i.typeId === 'tap_stand').uid).clone();
            p.y -= .23;
            const pt = rig.toScreen(p);
            if (pt.x > 14 && pt.x < innerWidth - 14 && pt.y > 75 && pt.y < innerHeight - 55 &&
                !document.elementFromPoint(pt.x, pt.y)?.closest('button, .panel, .hotbar')) return { inView: true };
            end = { x: p.x * 32, y: p.z * 32 };
          }
          if (!end) throw new Error('Missing ' + goal);
          const route = findPath(api.grid, me.pos, end);
          if (!route) throw new Error('No walk to ' + goal);
          const blocked = [];
          for (let i = route.length - 1; i > 0; i--) {
            const a = route[i - 1], b = route[i];
            const steps = Math.max(1, Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / 16));
            for (let k = steps; k > 0; k--) {
              const x = a.x + (b.x - a.x) * k / steps, y = a.y + (b.y - a.y) * k / steps;
              const pt = rig.toScreen(me.c.root.position.clone().set(x / 32, 0, y / 32));
              if (pt.x < 14 || pt.x > innerWidth - 14 || pt.y < 75 || pt.y > innerHeight - 55) continue;
              const point = {x:Math.round(pt.x),y:Math.round(pt.y)};
              const hit = document.elementFromPoint(point.x,point.y);
              if (hit?.tagName !== 'CANVAS') continue;
              // Near the counter, a clear-looking floor tap can select the bar.
              // Walk only on free floor and turn if all reachable points are covered.
              const choice = window.__ph3d.forgive.choose(point);
              if (choice) {
                blocked.push({point,choice:choice==='exact'?'exact':choice.cand.ref.item?.typeId});
                continue;
              }
              if (Math.hypot(me.pos.x-x,me.pos.y-y)<20 && i<route.length-1) continue;
              return { ...point, floor:{x,y}, before:{...me.pos}, hit:hit.tagName, mat, blocked };
            }
          }
          return blocked.length ? {turn:true,blocked} : null;
        }, { shared, goal, n });
        assert.ok(target, 'No visible floor on the route to ' + goal);
        if (target.inView) return;
        if (target.turn) {
          console.log('obstructed', goal, JSON.stringify(target.blocked));
          assert.ok(n<8,'No open path to '+goal+' after turning');
          if (touch) {
            const session=await page.context().newCDPSession(page);
            for(let i=0;i<=12;i++){
              const a=i*Math.PI/24;
              const touchPoints=[-1,1].map((s,id)=>({id:id+1,x:width*.62+s*68*Math.cos(a),y:height*.45+s*68*Math.sin(a)}));
              await session.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints});
              await page.waitForTimeout(35);
            }
            await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
            await session.detach();
          } else await page.keyboard.press('c');
          await page.waitForTimeout(900);
          continue;
        }
        if(target.blocked?.length) console.log('avoided object',goal,JSON.stringify(target.blocked));
        await tap(target);
        await page.waitForTimeout(350);
        await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 30000 });
        await page.waitForTimeout(500);
        console.log('approach',goal,n,target,'after',await page.evaluate(() => ({...window.__ph3d.me.pos})));
      }
      throw new Error('Could not reach ' + goal);
    };
    if (walk) {
      await page.waitForTimeout(1700);
      const root = await openBarrel();
      assert.match(await root.innerText(), /Turnip seeds at The Seed Barrow[\s\S]*Tap Worlds outside the front door/i);
      await shot('empty-barrel');
      await press(page.locator('.brewing-panel:visible .panel-close'));
      await page.waitForTimeout(650);
      await approach('exit');
      const exit = page.locator('.door-offer3d:visible').filter({ hasText: 'Out to the square' });
      await exit.waitFor({ timeout: 5000 });
      await shot('out');
      await press(exit);
      await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 60000 });
      await page.waitForTimeout(650);
      await press(page.locator('button[aria-label="Worlds: travel"]:visible'));
      const pin = page.locator('.town-map:visible .tw-pin.pin-seed_barrow');
      await pin.waitFor();
      assert.match(await pin.getAttribute('aria-label'), /Seed Barrow/);
      await pin.scrollIntoViewIfNeeded();
      await shot('map');
      await press(pin);
    } else await page.evaluate(() => window.__ph3d.places.square().talk('seed_barrow'));
    const panel = page.locator('.stall-panel:visible');
    const turnip = panel.locator('.stall-all .shop-card').filter({ hasText: /Turnip seeds/i });
    const back = panel.locator('.panel-strip .seed-return');
    await turnip.waitFor({ timeout: 90000 });
    assert.deepEqual(await bag(), before);
    if (walk) await shot('seller');
    assert.equal(await back.count(), 0);
    await press(turnip);
    await press(page.locator('.seed-sheet .confirm-buttons .quiet'));
    await page.waitForTimeout(500);
    assert.deepEqual(await bag(), before);
    assert.equal(await back.count(), 0);
    await press(turnip);
    await press(page.locator('.seed-sheet .confirm-yes').filter({ hasText: /^Buy 1 for/ }));
    await back.waitFor();
    assert.equal(await back.count(), 1);
    const after = { gems: before.gems - price, seeds: 1, crops: 0 };
    assert.deepEqual(await bag(), after);
    // Measure before any automatic scrolling by a locator tap.
    const hit = await back.evaluate(b => {
      const r = b.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      return { x, y, height: r.height, hit: b.contains(document.elementFromPoint(x, y)),
        fits: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && b.scrollWidth <= b.clientWidth + 1 };
    });
    await shot('bought');
    console.log(mode, hit);
    assert.ok(hit.hit && hit.fits && hit.height >= 44);
    if (touch) await page.touchscreen.tap(hit.x, hit.y);
    else await page.mouse.click(hit.x, hit.y);
    await panel.waitFor({ state: 'hidden' });
    const enter = page.locator('.door-offer3d:visible').filter({ hasText: 'Into your tavern' });
    await enter.waitFor({ timeout: 90000 });
    await page.waitForTimeout(600);
    assert.ok(await page.evaluate(() => window.__ph3d.places.square().inSquare && !window.__ph3d.me.c.walking));
    if (direct) assert.equal(await gardenOffer.isVisible(), false);
    await shot('mat');
    await press(enter);
    await page.waitForFunction(() => !window.__ph3d.places.square().inSquare && window.__ph3d.view.room.kind === 'shop');
    assert.deepEqual(await bag(), after);
    if (direct) await gardenHit();
    await shot('returned');
    if (brew) {
      await page.waitForTimeout(1600);
        const compass = page.locator('.rot3d:not(.rot3d-home) .rot3d-compass:visible');
        if (await compass.isVisible()) { await press(compass); await page.waitForTimeout(1100); }
      const camera = () => page.evaluate(() => {
        const c = window.__ph3d.rig.camera;
        return [...c.position.toArray(), ...c.quaternion.toArray(), c.zoom];
      });
      const beforeBag = await camera();
      const drawer = page.locator('.hotbar-bag:visible');
      await press(drawer);
      await page.waitForFunction(() => window.__ph3d.invDrawer.isOpen);
      if (direct) await gardenOffer.waitFor({ state: 'hidden', timeout: 3000 });
      await shot('bag');
      await press(drawer);
      await page.waitForFunction(() => !window.__ph3d.invDrawer.isOpen);
      await page.waitForTimeout(800);
      assert.deepEqual(await bag(), after);
      const afterBag = await camera();
      console.log(mode, { beforeBag, afterBag });
      assert.ok(beforeBag.every((v, i) => Math.abs(v - afterBag[i]) < .02), 'Camera moved after bag toggle');
      if (direct) {
        const target = await gardenHit();
        await shot('offer-restored');
        await tap(target);
        await gardenOffer.waitFor({ state: 'hidden', timeout: 3000 });
        assert.deepEqual(await bag(), after);
      } else if (touch) {
        // Choose the visible stove. Turn with two fingers if the counter blocks it.
        let stoveHit;
        for(let n=0;n<6;n++){
          stoveHit=await page.evaluate(()=>{
            const {view,rig,forgive}=window.__ph3d;
            const item=view.items.find(i=>i.typeId==='stove');
            for(const d of [.23,.4,.12,.02,.57]) {
              const p=view.topOf(item.uid).clone();
              p.y-=d;
              const pt=rig.toScreen(p), q={x:Math.round(pt.x),y:Math.round(pt.y)};
              if(document.elementFromPoint(q.x,q.y)?.tagName!=='CANVAS')continue;
              const hit=forgive.choose(q);
              if(hit==='exact'||hit?.cand?.ref?.item?.typeId==='stove')return q;
            }
            return null;
          });
          if(stoveHit)break;
          assert.ok(touch,'No stove in view');
          const cdp=await page.context().newCDPSession(page);
          for(let i=0;i<=12;i++){
            const a=i*Math.PI/28, radius=n===0?100-i*5:62;
            const touchPoints=[-1,1].map((s,id)=>({id:id+1,x:width*.50+s*radius*Math.cos(a),y:height*.45+s*radius*Math.sin(a)}));
            await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints});
            await page.waitForTimeout(35);
          }
          await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
          await cdp.detach();
          await page.waitForTimeout(900);
        }
        console.log('stove',stoveHit);
        assert.ok(stoveHit);
        await shot('stove-aim');
        await tap(stoveHit);
        const walkGarden=page.locator('.cooking-panel:visible .cook-garden');
        await walkGarden.waitFor({timeout:25000});
        assert.equal(await walkGarden.innerText(),'Walk to garden for turnips');
        await shot('stove-walk');
        await press(walkGarden);
      } else await approach('garden');
      await page.waitForFunction(() => window.__ph3d.realm.active && !window.__ph3d.doorPush.busy, null, { timeout: 90000 });
      await page.waitForTimeout(1300);
      if (direct) {
        assert.equal(await gardenOffer.isVisible(), false);
        assert.deepEqual(await bag(), after);
      }
      await shot('garden');
      const slot = page.locator('.hotbar-slot[data-tip-item="turnip_seed"]:visible');
      if (await slot.count()) await press(slot);
      else {
        const bag = page.locator('.hotbar-bag:visible');
        await press(bag);
        await press(page.locator('.inv3d-grid .inv3d-cell[data-id="turnip_seed"]:visible'));
        await page.waitForFunction(() => window.__ph3d.inventory.held === 'turnip_seed');
        if (await page.locator('.inv3d-grid:visible').count()) await press(bag);
      }
      await page.waitForFunction(() => window.__ph3d.inventory.held === 'turnip_seed');
      await page.waitForTimeout(500);
      // Read the same ray as a player tap. Do not call plant, harvest, walk or return APIs.
      const host = await page.evaluate(() => {
        const r = window.__ph3d.realm.e2e, f = r.cell;
        for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const x = f.x + dx, y = f.y - 1, z = f.z + dz, key = [x, y, z].join(',');
          if (!['grass', 'dirt'].includes(r.kindAt(x, y, z)) || r.kindAt(x, y + 1, z) !== 'air' || r.realm.plants[key]) continue;
          const p = r.screenOf(x, y, z, [0, 1, 0]);
          const hit = r.pick(p.x, p.y);
          if (hit?.x === x && hit.y === y && hit.z === z && hit.n[1] === 1 && document.elementFromPoint(p.x, p.y))
            return { x, y, z, key, p, gen: r.realm.gen };
        }
      });
      assert.ok(host, 'No visible free soil next to the garden entrance');
      console.log('soil', host);
      assert.equal(host.gen, 2, 'The Tavern button requires an island');
      await tap(host.p);
      await page.waitForFunction(k => window.__ph3d.realm.e2e.realm.plants[k]?.seed === 'turnip_seed', host.key, { timeout: 7000 });
      const delay = await page.evaluate(k => {
        const { api, realm } = window.__ph3d;
        const m = api.state.player.materials;
        if ((m.turnip_seed ?? 0) !== 0 || m.turnip) throw Error('Expected only one seed spent');
        return Math.max(0, realm.e2e.realm.plants[k].readyAt - api.now()) + 750;
      }, host.key);
      await shot('03-planted');
      console.log(realTime ? 'Wait ms' : 'Clock advance ms', delay);
      if (realTime) await page.waitForTimeout(delay);
      else await page.clock.fastForward(delay);
      await page.waitForTimeout(600);
      await shot('04-grown');
      const ripe = await page.evaluate(({ x, y, z }) => {
        const r = window.__ph3d.realm.e2e;
        const p = r.screenOf(x, y, z, [0, 1, 0]);
        const hit = r.pick(p.x, p.y);
        return hit?.x === x && hit.y === y && hit.z === z ? p : null;
      }, host);
      assert.ok(ripe, 'The tap no longer points at the planted tile');
      await tap(ripe);
      await page.waitForFunction(() => window.__ph3d.api.state.player.materials.turnip >= 2, null, { timeout: 12000 });
      const harvest = await bag();
      console.log(mode, { before, after, harvest });
      await shot('harvest');
      // The harvest shortcut opens the stove. Use the actual Tavern button to return for beer.
      await press(page.locator('.rl3d-home:visible'));
      await page.waitForFunction(() => {
        const { realm, doorPush, view } = window.__ph3d;
        return !realm.active && !doorPush.busy && view.room.kind === 'shop';
      }, null, { timeout: 90000 });
      await page.waitForTimeout(1300);
      assert.deepEqual(await bag(), harvest);
      if (direct) assert.equal(await gardenOffer.isVisible(), false);
      await approach('tap');
      const root = await openBarrel(true);
      const start = root.getByRole('button', { name: 'Brew', exact: true });
      await page.waitForTimeout(450);
      await shot('can-brew');
      const stock = () => page.evaluate(() => {
        const { player, tavern } = window.__ph3d.api.state;
        return [player.materials.turnip ?? 0, player.materials.potato ?? 0, player.materials.root_ale ?? 0,
          tavern.brews.map(b => b.drink)];
      });
      assert.deepEqual(await stock(), [harvest.crops, 1, 0, []]);
      await press(start);
      await page.waitForFunction(() => window.__ph3d.api.state.tavern.brews.some(b => b.drink === 'root_ale'));
      const brewing = await stock();
      assert.deepEqual(brewing, [harvest.crops - 2, 0, 0, ['root_ale']]);
      assert.deepEqual(await bag(), { ...harvest, crops: harvest.crops - 2 });
      await page.locator('.brewing-panel:visible .cook-state').waitFor();
      console.log(mode, 'Root ale started', brewing);
      await shot('brewing');
    }
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(mode, errors);
    await shot('failed').catch(() => {});
    throw e;
  } finally { await page.close(); }
}

let browser;
try {
  await server.listen();
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  for (const mode of modes) await play(browser, ...mode);
} finally {
  await browser?.close();
  await server.close();
}
