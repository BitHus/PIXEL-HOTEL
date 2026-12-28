// Triangles of the trial outfits per part table piece:  npx tsx tools/doll-count.ts
import { DOLLS } from '../client/src/three/people/blocky/proportions.ts';
import { BlockyBuilder } from '../client/src/three/people/blocky/builder.ts';
import { buildBlocky } from '../client/src/three/people/blocky/figure.ts';
import { OUTFITS, register } from '../client/src/three/people/rugged/wardrobe.ts';
register();
for (const [name, look] of Object.entries(OUTFITS)) {
  const f = new BlockyBuilder(DOLLS.E);
  buildBlocky(f, look);
  const by: Record<string, number> = {};
  for (const p of f.pieces) by[p.bone] = (by[p.bone] ?? 0) + p.geo.getAttribute('position').count / 3;
  const { geo } = f.bake();
  let bad = 0;
  for (const v of geo.getAttribute('position').array) if (!Number.isFinite(v)) bad++;
  console.log(name, f.triangles(), 'NaN', bad, JSON.stringify(by));
}
