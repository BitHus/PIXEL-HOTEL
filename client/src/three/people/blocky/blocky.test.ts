// Blocky avatars: every clothing id and role builds, stays under the triangle cap even in the heaviest mix, keeps the
// rig's bone names and order (so the poses drive it) and stands with its feet on the floor.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLOTHING, guestLook, PALETTE, isRuggedPiece } from '@pixel-hotel/shared';
import { lookOf, type Look } from '../look3d.ts';
import { guestLook3d } from '../guestDress3d.ts';
import { townLook3d } from '../../square/townDress3d.ts';
import { ROLES, ROLE_ONLY, roleLook } from '../roles3d.ts';
import { BONE_INDEX, BONES } from '../rig3d.ts';
import { faceFor, JOINTS, poseFor } from '../pose3d.ts';
import { BLOCKY, BLOCKY_BROW_Y, BLOCKY_MAX_TRIS, DETAIL_MAX_TRIS, TOWN_DETAIL_TRIS, blockyFigureOf, blockyPartsMissing, blockySkinnedFigure, buildBlocky, faceLines, VARIANTS } from './figure.ts';
import { BLOCKY_DOLL_VARIANT, dollFace, DOLLS, HEAD_BOTTOM, headFrontZ } from './proportions.ts';
import { BlockyBuilder, CLOTH_TONES, restPositions } from './builder.ts';
import { BOTTOMS, OUTER, TOPS } from './clothes.ts';
import { HATS } from './hats.ts';
import { BACK, FACE, HAND, SHOES } from './slots.ts';

// EI-R2: the new slots back / hand / face / shoes (people/blocky/slots.ts).
const TABLE = { top: TOPS, bottoms: BOTTOMS, hat: HATS, outer: OUTER, back: BACK, hand: HAND, face: FACE, shoes: SHOES } as const;
type Slot = keyof typeof TABLE;
const FIELD = { top: 'top', bottoms: 'bottoms', hat: 'hat', outer: 'outer', back: 'back', hand: 'hand', face: 'face', shoes: 'shoesStyle' } as const;
const SLOTS = Object.keys(TABLE) as Slot[];

const count = (g: THREE.BufferGeometry): number => (g.index ?? g.getAttribute('position')).count / 3;
const tris = (L: Look): number => count(blockyFigureOf(L).geo);
const base = (): Look => ({ ...roleLook('waiter'), hat: undefined, outer: undefined, held: undefined });
const idsOf = (slot: Slot): string[] => [...CLOTHING.filter((c) => c.slot === slot).map((c) => c.id), ...((ROLE_ONLY as Record<string, readonly string[]>)[slot] ?? [])];

/** The townsfolk in clothes that every doll can wear (the rugged outfits have shades and sizes of their own). */
const plainRoles = (): string[] => Object.keys(ROLES).filter((id) => { const l = roleLook(id); return ![l.top, l.bottoms, l.outer, l.hat, l.shoesStyle].some((p) => p && isRuggedPiece(p)); });

describe('blocky avatar', () => {
  it('has a part for every clothing id, role-only piece, role and guest', () => {
    for (const slot of SLOTS) expect(idsOf(slot).filter((id) => !(id in TABLE[slot])), slot).toEqual([]);
    for (const id of Object.keys(ROLES)) expect(blockyPartsMissing(roleLook(id)), id).toEqual([]);
    for (let i = 0; i < 40; i++) expect(blockyPartsMissing(lookOf(guestLook(i)))).toEqual([]);
  });

  // NO HAIR, NO BROWS (owner 3 Dec late, ROADMAP L11, FIXLIST O22 option C): old hair ids and hair colours stay valid in a
  // look but draw nothing, with or without a hat; no face has brow geometry (the brow bones stay in the rig).
  it('draws no hair and no brows: every hair id and colour gives the same figure, nothing on the brow bones', () => {
    const hairIds = [...CLOTHING.filter((c) => c.slot === 'hair').map((c) => c.id), ...ROLE_ONLY.hair, 'no_such_hair', ''];
    for (const hat of [undefined, 'straw_hat', 'wool_cap', 'flower_crown', 'circlet', 'gold_crown', 'hood_coif']) {
      const ref = blockyFigureOf({ ...base(), hat });
      for (const hairStyle of hairIds) {
        const L: Look = { ...base(), hat, hairStyle, hair: ['lime', 'lime', 'lime', 'lime'] };
        expect(blockyPartsMissing(L), hairStyle).toEqual([]);
        expect(blockyFigureOf(L), `${hairStyle} + ${hat ?? 'no hat'}`).toBe(ref);
        for (const P of [BLOCKY, VARIANTS.B, DOLLS.A, DOLLS.B, DOLLS.C, DOLLS.D]) {
          const f = new BlockyBuilder(P);
          buildBlocky(f, L);
          expect(f.pieces.filter((p) => p.color === 'lime').length, `${P.id} ${hairStyle} + ${hat ?? 'no hat'}`).toBe(0);
          expect(f.pieces.filter((p) => p.bone === 'browL' || p.bone === 'browR').length, P.id).toBe(0);
        }
      }
    }
  });

  it('hats sit on the bare head: rings hug it, brims and caps reach over its top', () => {
    // Without an apron (and no outer piece) the hat's pieces are the last ones built.
    const hatPieces = (P: (typeof VARIANTS)['B'], hat: string): BlockyBuilder['pieces'] => {
      const plain = { ...base(), apron: false };
      const bare = new BlockyBuilder(P);
      buildBlocky(bare, plain);
      const f = new BlockyBuilder(P);
      buildBlocky(f, { ...plain, hat });
      return f.pieces.slice(bare.pieces.length);
    };
    const v = new THREE.Vector3();
    for (const P of [BLOCKY, DOLLS.A, DOLLS.B, DOLLS.C, DOLLS.D, VARIANTS.B]) {
      const t = HEAD_BOTTOM + P.headH;
      for (const hat of Object.keys(HATS)) {
        let maxY = -Infinity;
        for (const p of hatPieces(P, hat)) {
          if (p.bone !== 'head') continue;
          const pos = p.geo.getAttribute('position');
          for (let i = 0; i < pos.count; i++) maxY = Math.max(maxY, v.fromBufferAttribute(pos, i).applyMatrix4(p.m).y);
        }
        // Every hat adds head pieces that reach up to the top of the bare head (nothing floats low round the face).
        expect(maxY, `${P.id} ${hat}`).toBeGreaterThan(t - 0.09);
      }
      // A ring resting on the head stands at most a little off it (it stood 0.05 out round the old hair cap).
      for (const hat of ['flower_crown', 'circlet']) {
        const band = hatPieces(P, hat)[0]!;
        const box = new THREE.Box3().setFromBufferAttribute(band.geo.getAttribute('position') as THREE.BufferAttribute).applyMatrix4(band.m);
        expect(box.max.x, `${P.id} ${hat}`).toBeLessThan(P.headW / 2 + 0.02);
      }
    }
  });

  it('builds every id on its own under the cap, with finite geometry and skin weights', () => {
    for (const slot of SLOTS) {
      for (const id of idsOf(slot)) {
        const L = { ...base(), [FIELD[slot]]: id } as Look;
        const g = blockyFigureOf(L).geo;
        expect(tris(L), id).toBeLessThan(DETAIL_MAX_TRIS);
        expect(g.getAttribute('skinIndex').count).toBe(g.getAttribute('position').count);
        expect(Array.from(g.getAttribute('position').array).every(Number.isFinite), id).toBe(true);
        expect(Array.from(g.getAttribute('normal').array).every(Number.isFinite), id).toBe(true);
      }
    }
    for (const id of Object.keys(ROLES)) expect(tris(roleLook(id)), id).toBeLessThan(DETAIL_MAX_TRIS);
  });

  it('stays under the cap in the heaviest mix of pieces', () => {
    const worst = (slot: Slot) => [...idsOf(slot)]
      .map(id => ({ id, cost: tris({ ...base(), [FIELD[slot]]: id } as Look) }))
      .sort((a, b) => b.cost - a.cost).slice(0, 3).map(piece => piece.id);
    const extras = { back: worst('back')[0], hand: worst('hand')[0], face: worst('face')[0], shoesStyle: worst('shoes')[0] };
    const heaviestBottoms = worst('bottoms');
    let max = 0;
    let at = '';
    // The three heaviest of every slot in every combination (no hair since 3 Dec late: it draws nothing).
    const hats = [undefined, ...worst('hat')];
    const outers = [undefined, ...worst('outer')];
    for (const top of worst('top')) {
      for (const bottoms of heaviestBottoms) {
        for (const hat of hats) {
          for (const outer of outers) {
            // EI-R2: plus the heaviest back, hand, face and shoe piece.
            const n = tris({ ...base(), top, bottoms, hat, outer, apron: true, ...extras });
            if (n > max) {
              max = n;
              at = [top, bottoms, hat, outer].join('+');
            }
          }
        }
      }
    }
    // EI-A1: the heaviest PLAYER mix has the player cap; every dressed guest stays under the guest cap.
    expect(max, at).toBeLessThan(DETAIL_MAX_TRIS);
    for (let i = 0; i < 120; i++) for (const winter of [false, true]) expect(tris(guestLook3d(guestLook(i), winter)), `guest ${i}`).toBeLessThan(BLOCKY_MAX_TRIS);
    for (let i = 0; i < 120; i++) for (const winter of [false, true]) expect(tris(townLook3d(guestLook(i), i, winter)), `town ${i}`).toBeLessThan(BLOCKY_MAX_TRIS);
  });

  it('keeps the heaviest found outfits, crowd guests and the new shoes within bounds (review 30 Dec)', () => {
    const extras = { hat: 'knight_helm', outer: 'sellsword_surcoat', back: 'keg_pack', hand: 'bouquet', face: 'dust_goggles', shoesStyle: 'rope_sandals', apron: true };
    for (const top of ['motley_doublet', 'roadworn_jerkin', 'tidewatch_coat']) expect(tris({ ...base(), bottoms: 'kilt', ...extras, top }), top).toBeLessThan(DETAIL_MAX_TRIS);
    for (const i of [3103, 3520, 3801]) for (const L of [guestLook3d(guestLook(i)), townLook3d(guestLook(i), i)]) expect(tris(L), `crowd ${i}`).toBeLessThan(TOWN_DETAIL_TRIS);
    for (const shoesStyle of ['gilded_slippers', 'steel_sabatons']) {
      const g = blockyFigureOf({ ...base(), shoesStyle }).geo;
      g.computeBoundingBox();
      expect(g.boundingBox!.min.y, shoesStyle).toBeGreaterThan(-0.002);
    }
  });

  it('uses only Endesga 32 vertex colours (times a baked shade) and shares one geometry per look', () => {
    // CLOTH 24 DEC (in-between shades are allowed on 3D materials, owner 22 Dec): every vertex is a palette colour times ONE shade factor
    const pal = [...PALETTE, ...Object.values(CLOTH_TONES)].map((h) => new THREE.Color(h));
    const seen = new Set<string>();
    const shaded = (r: number, g: number, b: number): boolean => pal.some((c) => {
      const k = Math.max(r, g, b) / Math.max(c.r, c.g, c.b, 1e-6);
      return k > 0.2 && k < 1.01 && Math.abs(c.r * k - r) < 0.004 && Math.abs(c.g * k - g) < 0.004 && Math.abs(c.b * k - b) < 0.004;
    });
    // the detailed doll E lays its own cloth shades (rugged/detail.ts): the palette rule is read on the plain cut of the same pieces
    for (const id of plainRoles()) {
      const c = blockyFigureOf(roleLook(id), DOLLS.D).geo.getAttribute('color');
      for (let i = 0; i < c.count; i++) {
        const key = `${c.getX(i).toFixed(3)},${c.getY(i).toFixed(3)},${c.getZ(i).toFixed(3)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        expect(shaded(c.getX(i), c.getY(i), c.getZ(i)), `${id} ${key}`).toBe(true);
      }
    }
    const a = blockyFigureOf(roleLook('knight'));
    expect(blockyFigureOf({ ...roleLook('knight') })).toBe(a);
    expect(a.mats.length).toBeLessThanOrEqual(3);
  });

  it('keeps the bone names and order of the rig, and the brow height character.ts uses', () => {
    const { geo, mats } = blockyFigureOf(roleLook('barkeep'));
    const { bones } = blockySkinnedFigure(geo, mats);
    expect(bones.map((b) => b.name)).toEqual(BONES.map((b) => b[0]));
    expect(restPositions().browL[1]).toBe(BLOCKY_BROW_Y);
    expect(faceLines(BLOCKY).browY).toBe(BLOCKY_BROW_Y);
    for (const n of JOINTS) expect(bones[BONE_INDEX[n]]!.name).toBe(n);
  });

  it('stands on the floor at about three heads, and a walk pose moves the skin', () => {
    for (const P of Object.values(VARIANTS)) {
      const g = blockyFigureOf(base(), P).geo;
      g.computeBoundingBox();
      expect(Math.abs(g.boundingBox!.min.y)).toBeLessThan(0.012);
      expect(g.boundingBox!.max.y).toBeGreaterThan(1.3);
      expect(g.boundingBox!.max.y).toBeLessThan(1.75);
    }
    const { geo, mats } = blockyFigureOf(base(), VARIANTS.B);
    geo.computeBoundingBox();
    const heads = geo.boundingBox!.max.y / VARIANTS.B.headH;
    expect(heads).toBeGreaterThan(2.7);
    expect(heads).toBeLessThan(3.3);
    const { mesh, bones } = blockySkinnedFigure(geo, mats, VARIANTS.B);
    const pose = poseFor({ state: 'idle', gesture: null, carry: false, phase: Math.PI / 2, t: 0, seed: 1, walkMix: 1 });
    for (const n of JOINTS) bones[BONE_INDEX[n]]!.rotation.set(pose.rot[n].x, pose.rot[n].y, pose.rot[n].z);
    mesh.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    const p = geo.getAttribute('position');
    let moved = 0;
    for (let i = 0; i < p.count; i += 7) {
      v.fromBufferAttribute(p, i);
      const before = v.clone();
      mesh.applyBoneTransform(i, v);
      moved = Math.max(moved, v.distanceTo(before));
    }
    expect(moved).toBeGreaterThan(0.1);
  });

  // DOLL CHARACTERS (owner 2 Dec): three doll variants behind BLOCKY_DOLL_VARIANT; ids, bones and the triangle cap stay.
  describe('doll variants', () => {
    it('picks a doll by default and the choice constant is one of A, B, C, D, off', () => {
      expect(['A', 'B', 'C', 'D', 'E', 'off']).toContain(BLOCKY_DOLL_VARIANT);
      expect(BLOCKY === VARIANTS.B || Object.values(DOLLS).includes(BLOCKY)).toBe(true);
    });

    it.each(['A', 'B', 'C', 'D'] as const)('doll %s: small figure, big head, feet on the floor, every id builds under the cap', (v) => {
      const P = DOLLS[v];
      const g = blockyFigureOf(base(), P).geo;
      g.computeBoundingBox();
      const top = g.boundingBox!.max.y;
      expect(Math.abs(g.boundingBox!.min.y)).toBeLessThan(0.012);
      expect(top).toBeGreaterThan(1.0);
      expect(top).toBeLessThan(v === 'D' ? 1.35 : 1.3); // D: slightly taller (owner 24 Dec)
      expect(P.headH / top).toBeGreaterThan(0.42);
      expect(P.headH / top).toBeLessThan(0.58);
      const bones = blockySkinnedFigure(g, blockyFigureOf(base(), P).mats, P).bones;
      expect(bones.map((b) => b.name)).toEqual(BONES.map((b) => b[0]));
      expect(restPositions(P).browL[1]).toBe(faceLines(P).browY);
      let max = 0;
      for (const slot of SLOTS) {
        for (const id of idsOf(slot)) {
          if (isRuggedPiece(id)) continue; // cut for doll E: its own cap is in rugged.test.ts
          const L = { ...base(), [FIELD[slot]]: id } as Look;
          max = Math.max(max, count(blockyFigureOf(L, P).geo));
        }
      }
      for (const id of plainRoles()) max = Math.max(max, count(blockyFigureOf(roleLook(id), P).geo));
      expect(max).toBeLessThan(BLOCKY_MAX_TRIS);
    });

    // DOLL FACES r3 (owner 2 Dec: 'strange eyebrows'): the brow dash rests just over the eye dot, on the flat face, under
    // every fringe and hat seat even when a mood lifts it; neutral and happy faces show no brows, the moods that need them do.
    it.each(['A', 'B', 'C', 'D'] as const)('doll %s: brows tight over the eyes, on the face, under the fringe and the hat', (v) => {
      const P = DOLLS[v];
      const F = faceLines(P);
      const D = dollFace(P);
      const eyeTop = F.eyeY + D.eyeH / 2;
      const gap = F.browY - D.browT / 2 - eyeTop;
      expect(gap).toBeGreaterThan(0.01);
      expect(gap).toBeLessThan(D.eyeH * 0.4);
      // Highest brow (surprised lifts 0.03) stays under the lowest fringe edge (fringe y(0.78) minus half its 0.11 s height and
      // its tilt) and under the hat seat (head top minus 0.105 k).
      const s = P.headW / 0.66;
      const browTop = F.browY + 0.03 + D.browT / 2;
      const fringeLow = HEAD_BOTTOM + 0.78 * P.headH - 0.055 * s - (P.headW / 2) * 0.75 * Math.sin(0.14);
      expect(browTop).toBeLessThan(fringeLow);
      expect(browTop).toBeLessThan(HEAD_BOTTOM + P.headH - 0.105 * (P.headH / 0.5));
      // On the front of the head: the dash's outer end sinks at most 0.012 round a rounded corner (body.ts lifts it 0.006 off it).
      expect(headFrontZ(P, F.eyeX + D.browW / 2, F.browY)).toBeGreaterThan(P.headD / 2 - (P.headR > 0.2 ? 0.025 : 0.012)); // B: the round head (unused)
      expect(F.eyeX + D.eyeW / 2).toBeLessThan(P.headW / 2 - P.headR * 0.5);
    });

    it('shows doll brows only on the moods that need them, and sad tilts the other way from angry', () => {
      expect(faceFor('neutral', null, false, 0).browShow).toBe(false);
      expect(faceFor('happy', null, false, 0).browShow).toBe(false);
      expect(faceFor('neutral', null, true, 0).browShow).toBe(false);
      for (const m of ['sad', 'angry', 'surprised'] as const) expect(faceFor(m, null, false, 0).browShow).toBe(true);
      expect(faceFor('sad', null, false, 0).brow).toBeGreaterThan(0);
      expect(faceFor('angry', null, false, 0).brow).toBeLessThan(0);
      expect(faceFor('angry', null, false, 0).mouth).toBe('sad');
    });

    it('a doll has no nose and no ears: fewer triangles than the classic face', () => {
      const classic = blockyFigureOf(base(), VARIANTS.B).geo.getAttribute('position').count;
      for (const v of ['A', 'B', 'C'] as const) expect(blockyFigureOf(base(), DOLLS[v]).geo.getAttribute('position').count).toBeLessThanOrEqual(classic);
    });
  });
});
