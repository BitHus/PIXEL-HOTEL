import { firstSurprise, openSurprise, PALETTE, SURPRISE_TIERS, type SurpriseTier } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { OpenedSurprise } from '../../ui/surpriseCard.ts';
import { createCarrier3d } from './surpriseCarrier3d.ts';
import { FLY_MS, foeNear, TIER_LOOK } from './surpriseOpen.ts';
import { type OpenRequest, setupSurprise3d } from './surpriseOpen3d.ts';

const req = (tier: SurpriseTier): OpenRequest => ({
  mode: 'mine', tier, carrier: 'pouch', theme: 'lodestar', loot: openSurprise({ mode: 'mine', tier }, () => 0.4), odds: [82, 16, 2, 0],
  had: { seen: () => false, owned: () => false }, at: { x: 1, y: 0, z: 1 },
});

describe('surprise opening 3D', () => {
  let scene: THREE.Scene;
  let busy = false;
  let reduced = false;
  let inRun: string | null = null;
  let cards: (readonly OpenedSurprise[])[] = [];
  let shown = false;
  let sounds: SurpriseTier[] = [];
  let s: ReturnType<typeof setupSurprise3d>;
  beforeEach(() => {
    scene = new THREE.Scene();
    busy = reduced = shown = false;
    inRun = null;
    cards = [];
    sounds = [];
    s = setupSurprise3d({
      scene: () => scene, avatar: () => ({ x: 0, y: 0, z: 0 }), busy: () => busy, run: () => inRun, reduced: () => reduced, sound: (t) => sounds.push(t),
      card: { show: (a) => { cards.push(a); shown = true; }, update: () => {}, close: () => { shown = false; }, get shown() { return shown; } },
    });
  });
  const run = (from: number, to: number): void => { for (let t = from; t <= to; t += 16) s.update(t); };

  it('wiggle, lid, flight, then the card; the scene is empty afterwards', () => {
    s.open(req('gold'));
    const all = TIER_LOOK.gold.wiggleMs + TIER_LOOK.gold.openMs + FLY_MS;
    run(1000, 1000 + all - 20);
    expect(cards).toHaveLength(0);
    expect(scene.children.length).toBeGreaterThan(1);
    run(1000 + all, 1100 + all);
    expect(cards).toHaveLength(1);
    expect(sounds).toEqual(['gold']);
    expect(scene.children).toHaveLength(0);
  });

  it('a container whose place is gone opens beside the avatar', () => {
    s.open({ ...req('bronze'), here: () => false });
    s.update(1000);
    expect(scene.children[0]!.position.x).toBeCloseTo(0.7);
  });

  it('a tap skips to the flight, with one sound', () => {
    s.open(req('diamond'));
    run(1000, 1050);
    s.skip();
    run(1060, 1060 + FLY_MS + 40);
    expect(cards).toHaveLength(1);
    expect(sounds).toEqual(['diamond']);
  });

  it('reduced motion: the card at once, no loot in the air', () => {
    reduced = true;
    s.open(req('silver'));
    s.update(1000);
    expect(cards).toHaveLength(1);
    expect(scene.children).toHaveLength(1);
    run(1016, 2400);
    expect(scene.children).toHaveLength(0);
  });

  it('nothing starts and no card comes while busy', () => {
    busy = true;
    s.open(req('bronze'));
    run(1000, 3000);
    expect(scene.children).toHaveLength(0);
    busy = false;
    run(3016, 3100);
    busy = true;
    run(3116, 6000);
    expect(cards).toHaveLength(0);
    busy = false;
    s.update(6016);
    expect(cards).toHaveLength(1);
  });

  it('left in the mine: nothing over the mine or a later crypt run, then ONE card outside, the best first', () => {
    inRun = 'mine:1';
    s.open({ ...req('bronze'), later: true });
    s.open({ ...req('gold'), later: true });
    run(1000, 3000);
    inRun = 'crypt:2';
    run(3016, 6000);
    expect(scene.children).toHaveLength(0);
    expect(cards).toHaveLength(0);
    inRun = null;
    run(6016, 9000);
    expect(cards).toHaveLength(1);
    expect(cards[0]!.map((o) => o.tier)).toEqual(['gold', 'bronze']);
  });

  it('one opened on the lake waits for the end of a run; the run\'s own still opens in it', () => {
    busy = true;
    s.open(req('silver'));
    s.update(1000);
    busy = false;
    inRun = 'mine:1';
    s.open(req('bronze'));
    run(1016, 4000);
    expect(cards.map((c) => c.map((o) => o.tier))).toEqual([['bronze']]);
    shown = false;
    run(4016, 7000);
    expect(cards).toHaveLength(1);
    inRun = null;
    run(7016, 9000);
    expect(cards[1]!.map((o) => o.tier)).toEqual(['silver']);
  });

  it('one at a time; the sixth and seventh come along on the last card', () => {
    s.open(req('bronze'));
    s.update(1000);
    for (let i = 0; i < 5; i++) s.open(req('silver'));
    let t = 1016;
    for (let i = 0; i < 4; i++) {
      run(t, (t += 2000));
      expect(cards).toHaveLength(i + 1);
      shown = false;
    }
    expect(cards.map((c) => c.length)).toEqual([1, 1, 1, 3]);
    expect(s.waiting).toBe(0);
  });

  it('leaving the place mid-flight goes straight to the card', () => {
    s.open(req('bronze'));
    run(1000, 1500);
    scene = new THREE.Scene();
    s.update(1516);
    expect(cards).toHaveLength(1);
  });

  it('every model has its lid, stands on the floor, grows per tier, uses palette colours and keeps the triangle budget of the spec', () => {
    const BUDGET = { pouch: [220, 260, 320, 380], chest: [320, 380, 460, 560], geode: [180, 220, 260, 320] } as const;
    const PAL = new Set(PALETTE.map((c) => new THREE.Color(c).getHexString()));
    for (const kind of ['pouch', 'chest', 'geode'] as const) {
      let size = 0;
      for (const t of SURPRISE_TIERS) {
        const c = createCarrier3d(kind, t);
        expect(c.root.getObjectByName('lid')).toBeTruthy();
        expect(!!c.root.getObjectByName('star')).toBe(t === 'diamond');
        expect(c.root.scale.x).toBeGreaterThan(size);
        size = c.root.scale.x;
        c.root.updateMatrixWorld(true);
        expect(new THREE.Box3().setFromObject(c.root).min.y).toBeCloseTo(0, 2);
        c.root.traverse((o) => {
          const col = (o as THREE.Mesh).geometry?.attributes.color as THREE.BufferAttribute | undefined;
          for (let i = 0; col && i < col.count; i++) expect(PAL.has(new THREE.Color().fromBufferAttribute(col, i).getHexString())).toBe(true);
        });
        let tris = 0;
        c.root.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g) tris += (g.index?.count ?? g.attributes.position!.count) / 3; });
        expect(tris, `${kind} ${t}`).toBeLessThanOrEqual(BUDGET[kind][SURPRISE_TIERS.indexOf(t)]!);
        c.dispose();
      }
    }
  });

  it('a first container opens too', () => {
    s.test('gold', 'fish_chest', true);
    run(1000, 2200);
    expect(cards[0]![0]!.loot).toEqual(firstSurprise('fish').loot);
  });
});

describe('foeNear', () => {
  it('only a living enemy in reach is a fight', () => {
    const run = (x: number, hp: number) => ({ player: { x: 0, y: 0 }, enemies: [{ x, y: 0, hp }] });
    expect(foeNear(null)).toBe(false);
    expect(foeNear(run(100, 5))).toBe(true);
    expect(foeNear(run(100, 0))).toBe(false);
    expect(foeNear(run(300, 5))).toBe(false);
  });
});
