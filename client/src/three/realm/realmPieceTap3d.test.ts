import { describe, expect, it } from 'vitest';
import { pieceTemplate, templateTris } from './realmPieces3d.ts';
import { pieceCard, tappablePieces, PIECE_NEAR } from './realmPieceTap3d.ts';

describe('G2-2 island pieces: chunky, cheap, tappable', () => {
  it('every template stays cheap (soft boxes + 6-sided logs, no 300-triangle rounded boxes)', () => {
    const cap = { lantern_post: 300, woodpile: 420, reeds: 400, flower: 500 } as const;
    for (const t of ['lantern_post', 'woodpile', 'reeds', 'flower'] as const) {
      const n = templateTris(t);
      expect(n, t).toBeGreaterThan(40);
      expect(n, t).toBeLessThanOrEqual(cap[t]);
    }
    expect(pieceTemplate('flowers_red')).toBe('flower');
  });

  it('lantern posts, the woodpile and reeds have a card; flowers never take a press; only near pieces count', () => {
    for (const k of ['lantern_post', 'woodpile', 'reeds']) {
      const c = pieceCard(k)!;
      expect(c.title.length).toBeGreaterThan(0);
      expect(c.line).toContain('decoration');
      expect(c.line.length).toBeLessThanOrEqual(90);
      expect(c.hint.length).toBeLessThanOrEqual(64);
    }
    expect(pieceCard('flowers_red')).toBeNull();
    const list = [
      { kind: 'lantern_post', x: 10, y: 5, z: 10 },
      { kind: 'flowers_red', x: 11, y: 5, z: 10 },
      { kind: 'woodpile', x: 10 + PIECE_NEAR + 2, y: 5, z: 10 },
    ] as Parameters<typeof tappablePieces>[0];
    expect(tappablePieces(list, { x: 10.5, z: 10.5 }).map((p) => p.kind)).toEqual(['lantern_post']);
  });
});
