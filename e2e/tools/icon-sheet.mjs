// ICON CHARMS R1 sheet: docs/art-sheets/skills-icons-r1.png. Before (old pixel art, art-src/ui-icons/old/charms-r1 or the ui/icons
// pixel picture) next to after (the baked charms), at 32 and 44 px on NIGHT, INK and wood; the tab rows also as a phone tab strip at
// 360 and 412 px wide. The pickaxe first and big. Usage: node e2e/tools/icon-sheet.mjs  (after icon-bake.mjs --live)
import fs from 'fs';
import { execFileSync } from 'child_process';

const A = 'client/src/assets';
const OLD = 'art-src/ui-icons/old/charms-r1';
const OUT = 'docs/art-sheets/skills-icons-r1.png';
const BGS = [['night', '#262b44'], ['ink', '#181425'], ['wood', '#733e39']];
const tmp = fs.mkdtempSync('art-src/ui-icons/sheet-');
let n = 0;
const f = () => `${tmp}/t${n++}.png`;
const mk = (args) => execFileSync('magick', args);
const before = (p) => (fs.existsSync(`${OLD}/${p}`) ? `${OLD}/${p}` : `${A}/${p}`);

/** One icon on a background square: `smooth` = browser smooth scaling, else nearest (old pixel art). */
function tile(src, size, bg, smooth, box = size + 14) {
  const o = f();
  mk(['-size', `${box}x${box}`, `xc:${bg}`, '(', src, '-filter', smooth ? 'Triangle' : 'Point', '-resize', `${size}x${size}`, ')', '-gravity', 'center', '-composite', o]);
  return o;
}
const hcat = (files, gap = 0, bg = '#3e2731') => {
  const o = f();
  mk(['-background', bg, ...files.flatMap((x, i) => (i && gap ? ['(', '-size', `${gap}x1`, `xc:${bg}`, ')', x] : [x])), '+append', o]);
  return o;
};
const vcat = (files, bg = '#3e2731') => {
  const o = f();
  mk(['-background', bg, ...files, '-gravity', 'west', '-append', o]);
  return o;
};
const label = (text, w = 150, h = 40, pt = 15) => {
  const o = f();
  mk(['-size', `${w}x${h}`, 'xc:#3e2731', '-fill', '#ead4aa', '-font', 'Arial', '-pointsize', String(pt), '-gravity', 'west', '-annotate', '+8+0', text, o]);
  return o;
};

/** Rows: before / after at 32 and 44 on the three backgrounds. */
function compare(title, befores, afters, oldSmooth = false) {
  const rows = [label(title, 900, 34, 18)];
  for (const [tag, files, smooth] of [['before', befores, oldSmooth], ['after', afters, true]]) {
    const strips = [label(tag, 70, 58)];
    for (const [, bg] of BGS) for (const s of [32, 44]) strips.push(hcat(files.map((x) => tile(x, s, bg, smooth, 58))), label('', 10, 58));
    rows.push(hcat(strips));
  }
  return vcat(rows);
}

/** A tab row as the phone shows it: N tabs share the width, icon 32 px on a plum-wood tab, open tab candle-ringed. */
function tabStrip(files, width, smooth) {
  const w = Math.floor(width / files.length);
  const cells = files.map((x, i) => {
    const o = f();
    mk(['-size', `${w}x52`, 'xc:#262b44', '-fill', i === 0 ? '#3b2a33' : '#2a1f2b', '-stroke', i === 0 ? '#feae34' : '#181425', '-strokewidth', '2', '-draw', `roundrectangle 2,2 ${w - 3},49 8,8`,
      '(', x, '-filter', smooth ? 'Triangle' : 'Point', '-resize', '32x32', ')', '-gravity', 'center', '-composite', o]);
    return o;
  });
  return hcat(cells);
}
function tabRow(title, names, beforeOf, afterOf) {
  const rows = [label(title, 900, 34, 18)];
  for (const width of [360, 412]) {
    rows.push(hcat([label(`${width} before`, 110, 52), tabStrip(names.map(beforeOf), width, false), label('', 20, 52), label('after', 60, 52), tabStrip(names.map(afterOf), width, true)]));
  }
  return vcat(rows);
}

const sections = [];
// 1. THE PICKAXE, big: old pixel pickaxe (hotbar disc) + the three forged tiers, then the renders, at 128 / 44 / 32 on night
{
  const olds = ['ui/icons/pickaxe.png', 'sprites/icons/copper_pickaxe.png', 'sprites/icons/iron_pickaxe.png', 'sprites/icons/steel_pickaxe.png'];
  const big = (p, smooth) => [128, 44, 32].map((s) => tile(s === 128 && smooth ? `art-src/ui-icons/charms-r1/${p.slice(A.length + 1).split('/').join('__').replace('.png', '')}-128.png` : p, s, '#262b44', smooth, s === 128 ? 140 : 58));
  sections.push(vcat([
    label('THE PICKAXE (owner: "very strange"): before = pixel art, after = render of the chunky 3D model (hotbar disc, bag, workshop, skills)', 1400, 36, 18),
    hcat([label('before', 70, 140), ...olds.flatMap((p) => big(before(p), false))]),
    hcat([label('after', 70, 140), ...olds.map((p) => p.startsWith('ui/') ? `${A}/${p}` : `${A}/${p}`).flatMap((p) => big(p, true))]),
  ]));
}
// 2. tool family
const tools = ['ui/icons/pickaxe.png', 'ui/icons/axe.png', 'ui/icons/shovel.png', 'ui/icons/sword.png', 'ui/icons/hammer.png', 'ui/icons/rod.png', 'sprites/icons/bucket.png', 'sprites/icons/bucket_full.png'];
sections.push(compare('TOOL FAMILY: one pose (handle bottom-left, head top-right), one size class', tools.map((p) => (p.endsWith('shovel.png') ? before('sprites/icons/copper_shovel.png') : before(p))), tools.map((p) => `${A}/${p}`)));
const tiers = ['copper_pickaxe', 'iron_pickaxe', 'steel_pickaxe', 'copper_axe', 'iron_axe', 'steel_axe', 'copper_shovel', 'iron_shovel', 'steel_shovel', 'copper_sword', 'iron_sword', 'mithril_sword', 'copper_reel_rod', 'mithril_rod'].map((i) => `sprites/icons/${i}.png`);
sections.push(compare('FORGED TIERS (bag, workshop, Book): metal = head colour', tiers.map(before), tiers.map((p) => `${A}/${p}`)));
// 3. ores and ingots
const ores = ['copper_ore', 'iron_ore', 'mithril_ore', 'coal', 'gold_nugget', 'copper_bar', 'iron_bar', 'mithril_bar', 'gold_ingot'].map((i) => `sprites/icons/${i}.png`);
sections.push(compare('ORES + INGOTS: one rock, one ingot, one hue per metal, same fill', ores.map(before), ores.map((p) => `${A}/${p}`)));
// 4. tab rows
const branches = ['tavern', 'kitchen', 'farm', 'fishing', 'mining', 'dungeon', 'home'];
sections.push(tabRow('SKILLS branch tabs (one hue per branch)', branches, (b) => before(`ui/skills/branch_${b}.png`), (b) => `${A}/ui/skills/branch_${b}.png`));
const tabRows = [
  ['CATALOG tabs', ['chair', 'food', 'house', 'bricks', 'sprout', 'hat', 'packs', 'glass']],
  ['BOOK tabs', ['wood', 'bricks', 'chair', 'food', 'fish', 'sword', 'hammer', 'heart']],
  ['WORKSHOP tabs', ['hammer', 'chair', 'pot', 'potion', 'workshop']],
  ['QUESTS tabs + BAG tabs + BAR MENU tabs', ['quest', 'worlds', 'journal', 'chair', 'wood', 'food', 'coin']],
];
for (const [t, names] of tabRows) sections.push(tabRow(t, names, (x) => before(`ui/icons/${x}.png`), (x) => `${A}/ui/tabs/${x}.png`));
// 5. skill nodes per branch
const skills = JSON.parse(fs.readFileSync('shared/data/skills.json', 'utf8'));
const groups = [...branches, 'hub', 'bridge'];
for (const g of groups) {
  const ids = skills.nodes.filter((x) => x.branch === g).map((x) => `ui/skills/${x.icon}.png`);
  sections.push(compare(`SKILL NODES: ${g}`, ids.map(before), ids.map((p) => `${A}/${p}`)));
}
const parts = sections;
mk(['-background', '#3e2731', ...parts, '-gravity', 'west', '-append', '-bordercolor', '#3e2731', '-border', '10', OUT]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log('sheet ->', OUT);
