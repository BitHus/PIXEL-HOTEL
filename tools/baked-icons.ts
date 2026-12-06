// ICON AUDIT 4 DEC: prints (JSON) every icon file that is a BAKED 3D charm (smooth, semi-alpha by design), as paths under
// client/src/assets. tools/check-palette.mjs --skip-baked skips these: the palette check is the gate for PIXEL sprites only; baked
// charms have their own gate (client/src/three/fx/iconCharms3d.test.ts: Endesga part colours, size, centring, margin, luminance).
// Usage: npx tsx tools/baked-icons.ts
import skills from '../shared/data/skills.json';
import { BLOCK_TYPES } from '@pixel-hotel/shared';
import { bakeList } from '../client/src/three/fx/iconBakeList.ts';
import { HUD_BAKE } from '../client/src/three/fx/hudCharms3d.ts';
import { PACK_BAKE } from '../client/src/three/fx/packCharms3d.ts';
import { HUB_BAKE } from '../client/src/three/fx/hubCharms3d.ts';

const nodeBranch: Record<string, string> = {};
for (const n of (skills as { nodes: { icon: string; branch: string }[] }).nodes) nodeBranch[n.icon] = n.branch;
const out = new Set<string>([
  ...bakeList(nodeBranch).map((b) => b.out),
  ...HUD_BAKE.map((b) => b.out),
  ...PACK_BAKE.map((b) => b.out),
  ...HUB_BAKE.map((b) => b.out),
  // BLOCK ICONS R13 (e2e/tools/block-icon-bake.mjs) and the gem bake (fx/gemIconBake.ts, e2e/tools/gem-bake.mjs)
  ...BLOCK_TYPES.map((b) => `sprites/icons/${b.id}.png`),
  'sprites/icons/gems.png', 'sprites/icons/gem.png', 'ui/icons/gem.png', 'ui/icons/gems.png', 'ui/icons/gem-small.png',
  ...[5, 25, 100, 500].map((d) => `ui/icons/gem-small-${d}.png`),
]);
console.log(JSON.stringify([...out].sort()));
