// THE DOLL BETWEEN ALL THINGS (client/src/three/shots/scaleSheet.ts; owner 27 Dec): one picture with the real doll in rows between every model,
// the name and the height in dolls under each, and a table of sizes. Red = outside its rule (client/src/three/shots/scaleRules.ts).
//   npm run scale-sheet                                   all furniture, cellar pieces, market stalls and beach stalls
//   npm run scale-sheet -- brewing_barrel cellar_cask     only these, in this order
//   ... --group=stall,beach (furniture small cellar stall beach)   --old=<commit>   --view=game (the game's camera tilt)   --light=tavern|day|studio   --out=<png>
// Exit code 1 = something is outside its rule.
import { writeFileSync } from 'node:fs';
import { oldTree, outFile, png, readArgs, run, shotsPage } from './shot-lib.mjs';

const { flags, names } = readArgs(['group', 'old', 'view', 'light', 'out']);
await run(async () => {
  const p = await shotsPage(flags.old ? oldTree(flags.old) : undefined);
  const file = outFile(flags, `scale${names.length ? `-${names[0]}` : ''}${flags.old ? `-${flags.old}` : ''}.png`);
  const { url, doll, rows } = await p.call('scaleSheet', names, flags.group ? flags.group.split(',') : [], flags.light ?? 'day', flags.view === 'game');
  writeFileSync(file, png(url));
  console.log(`pop ${doll.toFixed(2)} cel hoog`);
  for (const r of rows) console.log(`${r.fault ? 'FOUT' : r.rule ? 'goed' : '    '} ${r.id.padEnd(26)} ${r.dolls.toFixed(2)} pop | h ${r.h.toFixed(2)} b ${r.w.toFixed(2)} d ${r.d.toFixed(2)}${r.fault ? ` | ${r.fault}` : ''}`);
  console.log(file);
  if (p.errors.length) console.log('page errors:', p.errors.slice(0, 3).join(' | '));
  return p.errors.length || rows.some((r) => r.fault) ? 1 : 0;
});
