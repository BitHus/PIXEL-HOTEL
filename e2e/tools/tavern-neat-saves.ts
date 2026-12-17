// OP-3 look tool (17 Dec): save texts of an OLD tavern for the browser: the open annex (before SAVE 56) and the same tavern after
// 'Keep mine' (walls added, nothing moved). npx tsx e2e/tools/tavern-neat-saves.ts <outDir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { toSaveText } from '../../shared/src/save.ts';
import { openAnnexStart } from '../../shared/src/tavernTest.ts';
import { chooseTavernLayout } from '../../shared/src/tavernLayout.ts';

const out = process.argv[2] ?? 'docs/art-sheets/tavern-neat-17dec/saves';
mkdirSync(out, { recursive: true });
const annex = { ...openAnnexStart(), playerCreated: true };
writeFileSync(`${out}/annex.txt`, toSaveText(annex, 1));
const room = annex.rooms.find((r) => r.id === annex.tavern.roomId)!;
const offered = { ...annex, rooms: annex.rooms.map((r) => (r === room ? { ...r, apartOffer: true as const } : r)) };
const kept = chooseTavernLayout(offered, 'keep', 2);
if (kept) writeFileSync(`${out}/keep.txt`, toSaveText(kept, 2));
console.log('annex', room.shape, room.level, 'keep', !!kept);
