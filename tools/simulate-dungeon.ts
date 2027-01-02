// Dungeon simulation (step 8): a bot plays many runs with the real rules (shared/src/dungeon,
// step()). It clicks every N ms: it hits an enemy that is next to it, otherwise walks to the
// nearest unopened chest, then to the exit. At the exit it goes deeper while hp >= 50%, else
// leaves. It drinks a potion (if it has one) below 40% hp. Runs: npm run simulate:dungeon
// Optional arguments: the number of runs (default 1000) and the round (default: both).
// Step 9c: also the survival per gear tier (starting, copper, iron, mithril; sword and armor of the
// tier) at the three bot speeds, without food and with a lunch box (carrot soup + 2 potato stews: the
// bot eats the buff at once and the stews below 40% hp).
// L7 DODGE ENEMIES: every table above runs WITHOUT the flag unless config DODGE_ENEMIES_ENABLED is on (so the output is unchanged while
// it is off). A third argument `dodge` adds one section at the end: death rates per player level with the flag OFF, ON with the plain
// bot (it never dodges) and ON with a bot that rolls out of arrows and beams:  npm run simulate:dungeon -- 300 2 dodge
// (`dodge-only` instead of `dodge` prints just that section).
// 3.2b NEW MONSTERS: every table runs with Wicklings and Tomb Rams when config NEW_MOBS_ENABLED is on (like the dodge flag above).
// D11 CRYPT 2: a third argument `crypt2` adds one section: the LIVE crypt run (dodge enemies + new monsters + D2 crypt life: spread,
// safe spawn, breakables) against the old run (all off), per player level: deaths with the plain bot and with the rolling bot, value
// per run and kills per run:  npm run simulate:dungeon -- 300 2 crypt2   (`crypt2-only` prints just that section).
// D23 SHRINE: the crypt2 section adds a 'shrine' bot (plain and rolling) that walks to each floor's shrine and takes the first boon offered.
// D17 CRYPT 3: a third argument `crypt3` (or `crypt3-only`) adds one section: the live crypt run BEFORE (no boss phases, no traps) and
// AFTER (the config switches), per player level: deaths (plain bot, rolling bot, rolling + shrine bot), how often the king falls when met,
// value per run. The rolling bot also rolls out of the king's slam / rain circles and out of a trap about to fire.
//   npm run simulate:dungeon -- 200 2 crypt3-only
// C5 RUNE GATE: a third argument `runes` (or `runes-only`) adds one section: the live crypt run without and with rune keys, per player
// level: deaths, value per run, floors reached, run minutes. The bot walks over every key before the stairs (sealed stairs = it leaves).
//   npm run simulate:dungeon -- 200 2 runes-only
// C1 + C5 FIGHT 2 (three columns: old | C1 | C1 + C5 packs, plus packs per run and seconds from a pack's wake to its clear):
// C1 FIGHT 2: a third argument `fight2` (or `fight2-only`) adds one section: the live crypt run WITHOUT and WITH the new hit rules (combo,
// finisher, push, stagger, stop 32 px), per player level, for the click bot and a bot that holds the Attack button: survival, deaths, fight
// seconds per kill, kills, run minutes, value per run. Every other table plays without fight2 (the old columns).
//   npm run simulate:dungeon -- 200 2 fight2-only

import {
  DODGE_ENEMIES_ENABLED,
  NEW_MOBS_ENABLED,
  RAM_HIT_PX,
  ramChargeMaxPx,
  wicklingBurstPx,
  DAILY_TWISTS,
  DUNGEON_ROUND,
  ENEMY_TABLES,
  distToSegment,
  RANKS,
  RARE_DROP_CHANCE,
  getLootTable,
  rollLoot,
  PLAYER_ATTACK_REACH,
  distance,
  exitChoices,
  chestLocked,
  getFurnitureType,
  getMaterialType,
  levelForXp,
  newRun,
  bossMoveReaches,
  foeMoveReaches,
  trapFiresIn,
  trapReaches,
  gateChoiceOpen,
  shrineChoiceOpen,
  seededRng,
  addToBag,
  GEMS_GAIN_ID,
  step as stepRule,
  type DungeonInput,
  type DungeonRoundId,
  type FoodId,
  getFoodType,
  type DungeonRun,
  type GearId,
  type Point,
  type RunBag,
} from '../shared/src/index.ts';

const RUNS = Number(process.argv[2] ?? 1000);
const ROUNDS: DungeonRoundId[] = process.argv[3] ? [Number(process.argv[3]) as DungeonRoundId] : [1, 2];
/** L7: `dodge-only` as the third argument prints just the L7 table. */
const ONLY_DODGE = process.argv[4] === 'dodge-only' || process.argv[4] === 'crypt2-only' || process.argv[4] === 'crypt3-only' || process.argv[4] === 'caches-only' || process.argv[4] === 'runes-only' || process.argv[4] === 'depth-only' || process.argv[4] === 'elders-only' || process.argv[4] === 'elder-tier-only' || process.argv[4] === 'watcher-only' || process.argv[4] === 'fight2-only' || process.argv[4] === 'tiers-only';
/** CRYPT TIERS: `tiers` / `tiers-only` adds the ordinary crypt against tier I to V section. */
const TIERS_SIM = process.argv[4] === 'tiers' || process.argv[4] === 'tiers-only';
/** C-C ELDERS: `elders` / `elders-only` adds the without / with elders section. */
const ELDERS_SIM = process.argv[4] === 'elders' || process.argv[4] === 'elders-only';
/** THE ELDER CRYPT (19 Dec C): `elder-tier` / `elder-tier-only` adds the normal (with elders) vs all-elder tier section. */
const ELDER_TIER_SIM = process.argv[4] === 'elder-tier' || process.argv[4] === 'elder-tier-only';
/** BIG-CRYPT-1: `depth` / `depth-only` adds the before / after section (one rune gate floor with its choice + floor mood rules). */
const DEPTH = process.argv[4] === 'depth' || process.argv[4] === 'depth-only';
/** C5 RUNE GATE: `runes` / `runes-only` adds the without / with rune keys section. */
const RUNES = process.argv[4] === 'runes' || process.argv[4] === 'runes-only';
/** Counted caches: `caches` / `caches-only` adds the before / after section (caches.ts). */
const CACHES = process.argv[4] === 'caches' || process.argv[4] === 'caches-only';
/** D11: `crypt2` / `crypt2-only` adds the live-crypt section. */
const CRYPT2 = process.argv[4] === 'crypt2' || process.argv[4] === 'crypt2-only';
/** D17: `crypt3` / `crypt3-only` adds the boss phases + traps section. */
const CRYPT3 = process.argv[4] === 'crypt3' || process.argv[4] === 'crypt3-only';
const CHAIN = 10;
/** C1 FIGHT 2: `fight2` / `fight2-only` adds the section at the end: the live crypt run WITHOUT and WITH the new hit rules (combo, finisher, push, stagger, stop 32). */
const FIGHT2_SIM = process.argv[4] === 'fight2' || process.argv[4] === 'fight2-only';
const MAX_RUN_MS = 20 * 60 * 1000;

interface BotState {
  goal: Point | null;
  /** D23: the bot walks to this floor's shrine and takes the first boon offered. */
  shrine?: boolean;
}

function botInputs(run: DungeonRun, bot: BotState): DungeonInput[] {
  const p = run.player;
  if (run.status === 'exit_choice') {
    const deeper = exitChoices(run).includes('deeper') && p.hp >= p.maxHp * 0.5; // C5: sealed stairs offer no deeper
    return [{ t: 'choose_exit', choice: deeper ? 'deeper' : 'leave' }];
  }
  if (p.potions > 0 && p.hp < p.maxHp * 0.4) return [{ t: 'drink_potion' }];
  // Food: a buff not taken yet is eaten at once; healing food below 40% hp.
  const buffLeft = p.food.some((id) => {
    const e = getFoodType(id).effect;
    return e.kind !== 'heal' && !p.buffs.includes(e.kind);
  });
  if (buffLeft || (p.food.length > 0 && p.hp < p.maxHp * 0.4 && run.timeMs + run.carryMs >= p.potionReadyAt)) {
    const before = p.food.length;
    const ate = step(run, [{ t: 'eat' }], 0, () => 0.5);
    if (ate.player.food.length < before) return [{ t: 'eat' }];
  }
  const near = run.enemies
    .filter((e) => distance(e, p) <= PLAYER_ATTACK_REACH + 4)
    .sort((a, b) => distance(a, p) - distance(b, p))[0];
  if (near) {
    return [{ t: 'click_enemy', id: near.id }];
  }
  // BIG-CRYPT-1: at the open rune gate the bot mends when hurt, else takes the ward.
  if (gateChoiceOpen(run)) return [{ t: 'gate', pick: p.hp < p.maxHp * 0.6 ? 'mend' : 'ward' }];
  // D23: the shrine bot takes the first boon offered at this floor's shrine (walks there first).
  const sh = run.shrine;
  if (bot.shrine && sh && sh.floor === run.floor && !sh.taken) {
    if (shrineChoiceOpen(run)) return [{ t: 'shrine', pick: sh.offer[0]! }];
    if (bot.goal && bot.goal.x === sh.x && bot.goal.y === sh.y && p.path.length > 0) return [];
    bot.goal = { x: sh.x, y: sh.y };
    return [{ t: 'click_point', x: sh.x, y: sh.y }];
  }
  // Keep going to the chest already chosen until it is open (else the bot can swing between two).
  const open = run.chests.filter((c) => !c.opened);
  const chest = open.find((c) => bot.goal && c.x === bot.goal.x && c.y === bot.goal.y) ?? open.sort((a, b) => distance(a, p) - distance(b, p))[0];
  // VARIED RUNS: a locked chest opens after its guards, so the bot goes for the nearest guard first (it stood waiting beside the chest).
  if (chest && chestLocked(run, chest)) {
    const guard = run.enemies.filter((e) => e.hp > 0 && chest.guards!.includes(e.id)).sort((a, b) => distance(a, p) - distance(b, p))[0]!;
    if (p.targetEnemyId === guard.id && p.path.length > 0) return [];
    bot.goal = { x: chest.x, y: chest.y };
    return [{ t: 'click_enemy', id: guard.id }];
  }
  // The same for a breakable and a rune key: the one already chosen first (26 Dec: on winding floors the bot swung between two for ever).
  const chosenFirst = <T extends { x: number; y: number }>(xs: readonly T[]): T | undefined => xs.find((o) => bot.goal && o.x === bot.goal.x && o.y === bot.goal.y) ?? xs.slice().sort((a, b) => distance(a, p) - distance(b, p))[0];
  const exit = { x: (run.map.exit.c + 0.5) * 32, y: (run.map.exit.r + 0.5) * 32 };
  // D11: in a life run the bot also breaks every breakable it has passed by (one of them may hold a carved chest's loot).
  const box = chest ? null : chosenFirst(run.smash?.items ?? []);
  if (box) {
    if (bot.goal && bot.goal.x === box.x && bot.goal.y === box.y && p.path.length > 0) return [];
    bot.goal = { x: box.x, y: box.y };
    return [{ t: 'smash', id: box.id }];
  }
  // C5 RUNE GATE: then every rune key of the floor (walking over one takes it), the nearest first.
  const key = chest ? null : chosenFirst(run.runes?.floor === run.floor ? run.runes.items : []);
  const goal = chest ? { x: chest.x, y: chest.y } : key ? { x: key.x, y: key.y } : exit;
  if (bot.goal && bot.goal.x === goal.x && bot.goal.y === goal.y && p.path.length > 0 && p.targetEnemyId === null) return [];
  bot.goal = goal;
  return [{ t: 'click_point', x: goal.x, y: goal.y }];
}

/** L7: the dodging bot's reaction: a roll sideways out of an arrow about to hit or a beam about to burn (null = nothing to dodge now). */
function dodgeInput(run: DungeonRun, clickMs: number): DungeonInput | null {
  const p = run.player;
  const dg = run.dodge;
  const now = run.timeMs + run.carryMs;
  if (run.status !== 'active' || now < (p.dodgeReadyAt ?? 0)) return null;
  // 3.2b: away from a Wickling about to burst, sideways out of a Tomb Ram's lane while it paws or charges.
  for (const e of run.enemies) {
    if (e.hp <= 0) continue;
    if (e.kind === 'wickling' && e.windupMs > 0 && e.windupMs <= clickMs + 100 && distance(e, p) <= wicklingBurstPx(e) + 6) {
      const d = distance(e, p) || 1;
      return { t: 'dodge', dx: (p.x - e.x) / d, dy: (p.y - e.y) / d };
    }
    if (e.kind === 'tomb_ram' && e.aim && ((e.windupMs > 0 && e.windupMs <= clickMs + 100) || (e.charge && !e.charge.hit))) {
      const left = e.charge ? e.charge.leftPx : ramChargeMaxPx(e);
      if (distToSegment(p, e.x, e.y, e.x + e.aim.dx * left, e.y + e.aim.dy * left) <= RAM_HIT_PX + 8) return { t: 'dodge', dx: -e.aim.dy, dy: e.aim.dx };
    }
  }
  // D17: out of the king's slam ring or rain circle just before it lands (his plain blow is left alone, as before); out of a trap about to fire.
  for (const e of run.enemies) {
    const b = e.boss;
    if (e.kind !== 'bone_king' || !b?.move || b.move === 'melee' || e.windupMs > clickMs + 100 || !bossMoveReaches(b.move, b, e, p)) continue;
    if (b.move === 'sweep' && e.move) {
      // The watcher's arm: to the nearest side of its cone, as his hint says (straight back ends inside its reach).
      const side = (p.x - e.x) * -e.move.dy + (p.y - e.y) * e.move.dx >= 0 ? 1 : -1;
      return { t: 'dodge', dx: -e.move.dy * side, dy: e.move.dx * side };
    }
    const from = b.move === 'slam' ? (b.at ?? e) : ((b.spots ?? []).find((s) => distance(s, p) <= 40) ?? e);
    const d = distance(from, p);
    return d > 1 ? { t: 'dodge', dx: (p.x - from.x) / d, dy: (p.y - from.y) / d } : { t: 'dodge', dx: 1, dy: 0 };
  }
  for (const t of run.traps?.floor === run.floor ? run.traps.items : []) {
    if (trapFiresIn(t, run.timeMs, run.timeMs + clickMs + 100) === null || !trapReaches(t, p)) continue;
    return t.kind === 'darts' ? { t: 'dodge', dx: -(t.dr ?? 0), dy: t.dc ?? 0 } : { t: 'dodge' };
  }
  if (!dg) return null;
  for (const s of dg.shots) {
    if (s.spent) continue;
    const along = (p.x - s.x) * s.dx + (p.y - s.y) * s.dy;
    const side = Math.abs((p.x - s.x) * s.dy - (p.y - s.y) * s.dx);
    // It will reach the player before the bot's next click.
    if (along > 0 && along <= (s.speed * (clickMs + 100)) / 1000 + 10 && side <= 14) return { t: 'dodge', dx: -s.dy, dy: s.dx };
  }
  for (const b of dg.beams) {
    if (b.hit || now + clickMs < b.fireAt || distToSegment(p, b.x1, b.y1, b.x2, b.y2) > 14) continue;
    const len = Math.hypot(b.x2 - b.x1, b.y2 - b.y1) || 1;
    return { t: 'dodge', dx: -(b.y2 - b.y1) / len, dy: (b.x2 - b.x1) / len };
  }
  return null;
}

/** C6: a roll out of a leap's circle, a sweep's cone or a dive's line about to land (null = nothing to answer now). */
function moveDodge(run: DungeonRun, clickMs: number): DungeonInput | null {
  const p = run.player;
  if (run.status !== 'active' || run.timeMs + run.carryMs < (p.dodgeReadyAt ?? 0)) return null;
  for (const e of run.enemies) {
    const m = e.move;
    if (!m || e.hp <= 0 || (m.leftPx === undefined && (e.windupMs <= 0 || e.windupMs > clickMs + 100)) || !foeMoveReaches(e, m, p)) continue;
    if (m.kind === 'dive' || m.kind === 'quake') return { t: 'dodge', dx: -m.dy, dy: m.dx };
    const from = m.kind === 'leap' || m.kind === 'lob' ? m : e;
    const d = distance(from, p);
    const way = m.kind === 'ring' ? -1 : 1; // the bell's second beat: back in
    return d > 1 ? { t: 'dodge', dx: (way * (p.x - from.x)) / d, dy: (way * (p.y - from.y)) / d } : { t: 'dodge', dx: -m.dy, dy: m.dx };
  }
  return null;
}

/** SAVE 95: items out of closed chests since this was last set to 0 (no money). */
let closedItems = 0;

/** The real step. A chest taken closed is at home already (closedFinds.ts), so its contents count as banked, also in a run that falls. */
const step: typeof stepRule = (run, inputs, ms, rng) => {
  let next = stepRule(run, inputs, ms, rng);
  for (const e of next.events) {
    if (e.t !== 'chest_found') continue;
    const gems = e.loot.filter((l) => l.item === GEMS_GAIN_ID).reduce((a, l) => a + l.qty, 0);
    const rest = e.loot.filter((l) => l.item !== GEMS_GAIN_ID);
    closedItems += rest.filter((l) => l.item !== 'gold').reduce((a, l) => a + l.qty, 0);
    const banked = addToBag(next.banked, rest, Infinity).bag;
    next = { ...next, banked: { ...banked, gems: banked.gems + gems } };
  }
  return next;
};

/** C-C: elders felled over all runs played (the events list holds one step only). */
let eldersFelled = 0;

function playRun(seed: number, round: DungeonRoundId, clickMs: number, xp: number, gear: GearId[], food: FoodId[] = [], dodge: boolean = DODGE_ENEMIES_ENABLED, dodgeBot = false, daily?: { day: number; twist: string }, extra: { mobs?: boolean; life?: boolean; shrine?: boolean; bossPhases?: boolean; traps?: boolean; caches?: boolean; runes?: boolean; runeOneFloor?: boolean; moodRules?: boolean; elders?: boolean; elderTier?: boolean } = {}): DungeonRun {
  const rng = seededRng(seed * 7 + clickMs);
  // Today's crypt never gets the new monsters (client dungeonApi): the daily rows keep them off.
  const mobs = extra.mobs ?? (NEW_MOBS_ENABLED && !daily);
  let run = newRun({ seed, round, xp, gear, potions: 0, food, ...(dodge ? { dodge: true } : {}), ...(daily ? { daily } : {}), ...(mobs ? { mobs: true } : {}), ...(extra.life ? { life: true } : {}), ...(extra.bossPhases === false ? { bossPhases: false } : {}), ...(extra.traps === false ? { traps: false } : {}), ...(extra.caches === false ? { caches: false } : {}), ...(extra.runes ? { runes: true } : {}), ...(extra.runeOneFloor ? { runeOneFloor: true } : {}), ...(extra.moodRules ? { moodRules: true } : {}), ...(extra.elders ? { elders: true } : {}), ...(extra.elderTier ? { elderTier: true } : {}) });
  const bot: BotState = { goal: null, ...(extra.shrine ? { shrine: true } : {}) };
  while ((run.status === 'active' || run.status === 'exit_choice') && run.timeMs < MAX_RUN_MS) {
    const roll = dodgeBot ? dodgeInput(run, clickMs) : null;
    if (roll) bot.goal = null; // the roll clears the walk: the bot clicks its goal again on the next turn
    run = step(run, roll ? [roll] : botInputs(run, bot), clickMs, rng);
    for (const e of run.events) if (e.t === 'kill' && e.elder) eldersFelled++; // C-C (events are per step)
  }
  return run;
}

function bagValue(bag: RunBag): number {
  return bag.gold + bag.slots.reduce((a, s) => a + (s.kind === 'material' ? getMaterialType(s.id).baseValue * s.qty : getFurnitureType(s.typeId).baseValue), 0);
}

const pct = (n: number) => `${(n * 100).toFixed(0)}%`.padStart(5);
const num = (n: number) => n.toFixed(0).padStart(5);

for (const round of ONLY_DODGE ? [] : ROUNDS) {
  console.log(`\n=== Round ${round}${round === DUNGEON_ROUND ? ' (current DUNGEON_ROUND)' : ''}: ${RUNS} runs per row, level 1, no potions ===`);
  console.log('bot            survive  value/run  value/banked  gold/banked  floors  minutes  timeouts  avg level after 10 runs');
  const configs: [string, number, GearId[]][] = [
    ['350 ms', 350, []],
    ['500 ms', 500, []],
    ['700 ms', 700, []],
    ['500 ms + iron', 500, ['iron_sword', 'iron_armor']],
  ];
  const drops: [string, Map<string, number>][] = [];
  for (const [name, clickMs, gear] of configs) {
    let survived = 0;
    let value = 0;
    let bankedValue = 0;
    let bankedGold = 0;
    let floors = 0;
    let ms = 0;
    let timeouts = 0;
    const rare = new Map<string, number>();
    for (let i = 0; i < RUNS; i++) {
      const run = playRun(i + 1, round, clickMs, 0, gear);
      const v = bagValue(run.banked);
      value += v;
      floors += run.floor;
      ms += run.timeMs;
      if (run.status === 'left') {
        survived++;
        bankedValue += v;
        bankedGold += run.banked.gold;
      }
      if (run.status !== 'left' && run.status !== 'dead') timeouts++;
      for (const s of [...run.banked.slots, ...run.lost.slots]) {
        const id = s.kind === 'furniture' ? s.typeId : s.id;
        if (s.kind === 'furniture' || id === 'throne_piece') rare.set(id, (rare.get(id) ?? 0) + (s.kind === 'material' ? s.qty : 1));
      }
    }
    // Ten runs in a row, xp carried over (100 chains, or fewer when RUNS is small).
    const chains = Math.max(1, Math.floor(RUNS / CHAIN));
    let levels = 0;
    for (let c = 0; c < chains; c++) {
      let xp = 0;
      for (let k = 0; k < CHAIN; k++) xp += playRun(100000 + c * CHAIN + k, round, clickMs, xp, gear).xpGained;
      levels += levelForXp(xp);
    }
    const s = survived || 1;
    console.log(
      `${name.padEnd(15)}${pct(survived / RUNS)}    ${num(value / RUNS)}      ${num(bankedValue / s)}        ${num(bankedGold / s)}     ${(floors / RUNS).toFixed(2)}    ${(ms / RUNS / 60000).toFixed(1).padStart(4)}     ${String(timeouts).padStart(4)}      ${(levels / chains).toFixed(2)}`,
    );
    drops.push([name, rare]);
  }
  console.log('\nRare drops found (banked or lost) per 100 runs:');
  const ids = ['bone_chair', 'skull_lamp', 'coffin_table', 'wall_torch', 'throne_piece'];
  console.log('bot            ' + ids.map((id) => id.padStart(13)).join(''));
  for (const [name, rare] of drops) console.log(name.padEnd(15) + ids.map((id) => (((rare.get(id) ?? 0) / RUNS) * 100).toFixed(1).padStart(13)).join(''));
}

// ---------- Step 9c: survival per gear tier, with and without food ----------
const TIERS: [string, GearId[]][] = [
  ['starting', []],
  ['copper', ['copper_sword', 'leather_armor']],
  ['iron', ['iron_sword', 'iron_armor']],
  ['mithril', ['mithril_sword', 'mithril_armor']],
];
const SPEEDS = [350, 500, 700];
const LUNCH: FoodId[] = ['carrot_soup', 'potato_stew', 'potato_stew'];
for (const round of ONLY_DODGE ? [] : ROUNDS) {
  console.log(`\n=== Round ${round}: survival per gear tier (sword + armor of the tier), level 1, no potions, ${RUNS} runs per cell ===`);
  console.log('tier       ' + SPEEDS.map((ms) => `${ms} ms`.padStart(9)).join('') + '   |  with food:' + SPEEDS.map((ms) => `${ms} ms`.padStart(9)).join(''));
  for (const [name, gear] of TIERS) {
    const cells = (food: FoodId[]): string =>
      SPEEDS.map((ms) => {
        let ok = 0;
        for (let i = 0; i < RUNS; i++) if (playRun(i + 1, round, ms, 0, gear, food).status === 'left') ok++;
        return pct(ok / RUNS).padStart(9);
      }).join('');
    console.log(`${name.padEnd(11)}${cells([])}   |            ${cells(LUNCH)}`);
  }
}

// ---------- SK-2: round 2 at a high level (cap 30; after 12 only +1 hp per level, no attack). Target: bare gear clears at most 90% at level 30. ----------
if (!ONLY_DODGE) {
  console.log(`\n=== SK-2: round 2 by player level, bare gear, no potions, ${RUNS} runs per cell (survive = left alive) ===`);
  console.log('level      ' + SPEEDS.map((ms) => `${ms} ms`.padStart(9)).join(''));
  for (const [level, xp] of [[8, 450], [12, 1400], [20, 5460], [30, 18750]] as const) {
    const cells = SPEEDS.map((ms) => {
      let ok = 0;
      for (let i = 0; i < RUNS; i++) if (playRun(i + 1, 2, ms, xp, []).status === 'left') ok++;
      return pct(ok / RUNS).padStart(9);
    }).join('');
    console.log(`${String(level).padEnd(11)}${cells}`);
  }
}

// ---------- Step 9e: how many kills each rank needs ----------
/**
 * Rolls the enemy drop rule (RARE_DROP_CHANCE per kill, the Bone King always; the enemy's table
 * decides the rank) for many kills and prints the average kills per drop of each rank, next to
 * the kills per run the 500 ms bot makes in round 2.
 */
function ranksTable(): void {
  const KILLS = 400_000;
  const perRun: Record<string, number> = {};
  const runs = Math.min(RUNS, 300);
  for (let i = 0; i < runs; i++) {
    const run = playRun(i + 1, 2, 500, 0, ['iron_sword', 'iron_armor']);
    for (const [type, n] of Object.entries(run.kills)) perRun[type] = (perRun[type] ?? 0) + (n ?? 0) / runs;
  }
  console.log(`\n=== Step 9e: average kills for one drop of each rank (${KILLS} kills rolled per enemy; drop chance ${RARE_DROP_CHANCE * 100}% per kill, the Bone King always drops) ===`);
  console.log('enemy       ' + RANKS.map((r) => r.padStart(12)).join('') + '   kills/run (500 ms + iron, round 2)');
  for (const type of ENEMY_TABLES) {
    const rng = seededRng(9000 + type.length);
    const table = getLootTable(type);
    const got: Record<string, number> = {};
    for (let k = 0; k < KILLS; k++) {
      if (type !== 'bone_king' && rng() >= RARE_DROP_CHANCE) continue;
      const rank = rollLoot(table, rng)[0]!.rank;
      got[rank] = (got[rank] ?? 0) + 1;
    }
    const cells = RANKS.map((r) => (got[r] ? (KILLS / got[r]!).toFixed(got[r]! > KILLS / 100 ? 1 : 0) : '-').padStart(12)).join('');
    console.log(`${type.padEnd(12)}${cells}   ${(perRun[type] ?? 0).toFixed(2)}`);
  }
}

if (!ONLY_DODGE) ranksTable();

// ---------- RT2 TODAY'S CRYPT: each twist on the SAME seeds as a plain run (DUNGEON_ROUND, level 1, bare gear, 500 ms bot) ----------
// The gate in shared/src/dungeon/dailyRun.test.ts is structural (threat, extra rolls); this table shows how a bot fares. Gold/banked must
// not grow with any twist (gilded chests give items only).
if (!ONLY_DODGE) {
  console.log(`
=== RT2 TODAY'S CRYPT: twists vs plain, round ${DUNGEON_ROUND}, level 1, bare gear, 500 ms bot, ${RUNS} runs each (same seeds) ===`);
  console.log('twist            survive  value/run  gold/banked  items/run');
  const rows: [string, { day: number; twist: string } | undefined][] = [['(plain)', undefined], ...DAILY_TWISTS.map((t) => [t.id, { day: 0, twist: t.id }] as [string, { day: number; twist: string }])];
  for (const [name, daily] of rows) {
    let alive = 0;
    let value = 0;
    let gold = 0;
    let items = 0;
    for (let i = 0; i < RUNS; i++) {
      const run = playRun(i + 1, DUNGEON_ROUND, 500, 0, [], [], false, false, daily);
      if (run.status !== 'dead') alive++;
      value += bagValue(run.banked);
      gold += run.banked.gold;
      items += run.banked.slots.reduce((n, s) => n + (s.kind === 'material' ? s.qty : 1), 0);
    }
    console.log(`${name.padEnd(16)} ${pct(alive / RUNS)}      ${num(value / RUNS)}        ${num(gold / RUNS)}      ${(items / RUNS).toFixed(1).padStart(5)}`);
  }
}

// ---------- L7 DODGE ENEMIES (argument `dodge`): death rates per player level, flag off / on / on with a dodging bot ----------
if (process.argv[4] === 'dodge' || process.argv[4] === 'dodge-only') {
  const xpOfLevel = (level: number): number => {
    let xp = 0;
    while (levelForXp(xp) < level) xp += 5;
    return xp;
  };
  const LEVELS = [1, 3, 5, 8, 12, 20];
  for (const round of ROUNDS) {
    console.log(`\n=== L7 DODGE ENEMIES, round ${round}: DEATH rate by player level, bare gear, no potions, 500 ms bot, ${RUNS} runs per cell ===`);
    console.log('level   flag off   flag on (bot never dodges)   flag on (bot rolls)   last hit by, flag on + plain bot (share of deaths)');
    for (const level of LEVELS) {
      const xp = xpOfLevel(level);
      const cell = (dodge: boolean, dodgeBot: boolean): { dead: number; by: Map<string, number> } => {
        let dead = 0;
        const by = new Map<string, number>();
        for (let i = 0; i < RUNS; i++) {
          const run = playRun(i + 1, round, 500, xp, [], [], dodge, dodgeBot);
          if (run.status !== 'dead') continue;
          dead++;
          by.set(run.lastHitBy ?? '?', (by.get(run.lastHitBy ?? '?') ?? 0) + 1);
        }
        return { dead, by };
      };
      const off = cell(false, false);
      const on = cell(true, false);
      const smart = cell(true, true);
      const causes = [...on.by].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${pct(n / (on.dead || 1)).trim()}`).join(', ');
      console.log(`${String(level).padEnd(8)}${pct(off.dead / RUNS).padStart(8)}   ${pct(on.dead / RUNS).padStart(12)}                 ${pct(smart.dead / RUNS).padStart(8)}             ${causes}`);
    }
  }
}

// ---------- D11 CRYPT 2 (argument `crypt2`): the live crypt run against the old one, per player level ----------
if (CRYPT2) {
  const xpOfLevel = (level: number): number => {
    let xp = 0;
    while (levelForXp(xp) < level) xp += 5;
    return xp;
  };
  const LEVELS = [1, 3, 5, 8, 12, 20];
  const OLD = { dodge: false, extra: { mobs: false, life: false } };
  // D17: this section stays the D11 / D23 picture (no boss phases, no traps); the crypt3 section compares those.
  const LIVE = { dodge: true, extra: { mobs: true, life: true, bossPhases: false, traps: false } };
  const SHRINE = { dodge: true, extra: { mobs: true, life: true, shrine: true, bossPhases: false, traps: false } };
  for (const round of ROUNDS) {
    console.log(`\n=== D11 CRYPT 2, round ${round}: old run (all off) vs LIVE (dodge enemies + new monsters + crypt life), bare gear, no potions, 500 ms bot, ${RUNS} runs per cell ===`);
    console.log('level   dead: old  live plain  live rolls  +shrine plain  +shrine rolls   value/run: old  live rolls  +shrine rolls   kills/run: old  live rolls   last hit by (live, rolling bot)');
    for (const level of LEVELS) {
      const xp = xpOfLevel(level);
      const cell = (cfg: typeof OLD, rolls: boolean): { dead: number; value: number; kills: number; by: Map<string, number> } => {
        let dead = 0;
        let value = 0;
        let kills = 0;
        const by = new Map<string, number>();
        for (let i = 0; i < RUNS; i++) {
          const run = playRun(i + 1, round, 500, xp, [], [], cfg.dodge, rolls, undefined, cfg.extra);
          value += bagValue(run.banked);
          kills += Object.values(run.kills).reduce((x: number, y) => x + (y ?? 0), 0);
          if (run.status !== 'dead') continue;
          dead++;
          by.set(run.lastHitBy ?? '?', (by.get(run.lastHitBy ?? '?') ?? 0) + 1);
        }
        return { dead, value: value / RUNS, kills: kills / RUNS, by };
      };
      const old = cell(OLD, false);
      const plain = cell(LIVE, false);
      const rolls = cell(LIVE, true);
      const shPlain = cell(SHRINE, false);
      const shRolls = cell(SHRINE, true);
      const causes = [...rolls.by].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${pct(n / (rolls.dead || 1)).trim()}`).join(', ');
      console.log(`${String(level).padEnd(8)}${pct(old.dead / RUNS).padStart(9)}  ${pct(plain.dead / RUNS).padStart(10)}  ${pct(rolls.dead / RUNS).padStart(10)}  ${pct(shPlain.dead / RUNS).padStart(13)}  ${pct(shRolls.dead / RUNS).padStart(13)}   ${num(old.value).padStart(14)}  ${num(rolls.value).padStart(10)}  ${num(shRolls.value).padStart(13)}   ${old.kills.toFixed(1).padStart(14)}  ${rolls.kills.toFixed(1).padStart(10)}   ${causes}`);
    }
  }
}

// ---------- D17 CRYPT 3 (argument `crypt3`): the live crypt run before / after the boss phases + traps, per player level ----------
if (CRYPT3) {
  const xpOfLevel = (level: number): number => {
    let xp = 0;
    while (levelForXp(xp) < level) xp += 5;
    return xp;
  };
  const LEVELS = [1, 3, 5, 8, 12, 20];
  const BEFORE = { mobs: true, life: true, bossPhases: false, traps: false };
  const AFTER = { mobs: true, life: true };
  for (const round of ROUNDS) {
    console.log(`\n=== D17 CRYPT 3, round ${round}: live crypt BEFORE (no boss phases, no traps) vs AFTER, bare gear, no potions, 500 ms bot, ${RUNS} runs per cell ===`);
    console.log('level   dead plain: before  after   dead rolls: before  after   +shrine rolls: before  after   king falls when met (rolls): before  after   value/run (rolls): before  after   last hit by (after, rolls)');
    for (const level of LEVELS) {
      const xp = xpOfLevel(level);
      const cell = (extra: typeof AFTER & { shrine?: boolean; bossPhases?: boolean; traps?: boolean }, rolls: boolean) => {
        let dead = 0;
        let value = 0;
        let met = 0;
        let king = 0;
        const by = new Map<string, number>();
        for (let i = 0; i < RUNS; i++) {
          const run = playRun(i + 1, round, 500, xp, [], [], true, rolls, undefined, extra);
          value += bagValue(run.banked);
          if (run.met.includes('bone_king')) met++;
          if (run.bossDefeated) king++;
          if (run.status !== 'dead') continue;
          dead++;
          by.set(run.lastHitBy ?? '?', (by.get(run.lastHitBy ?? '?') ?? 0) + 1);
        }
        return { dead: dead / RUNS, value: value / RUNS, king: met > 0 ? king / met : 0, by };
      };
      const bp = cell(BEFORE, false);
      const ap = cell(AFTER, false);
      const br = cell(BEFORE, true);
      const ar = cell(AFTER, true);
      const bs = cell({ ...BEFORE, shrine: true }, true);
      const as = cell({ ...AFTER, shrine: true }, true);
      const causes = [...ar.by].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${pct(n / RUNS).trim()}`).join(', ');
      console.log(`${String(level).padEnd(8)}${pct(bp.dead).padStart(18)}${pct(ap.dead).padStart(7)}${pct(br.dead).padStart(21)}${pct(ar.dead).padStart(7)}${pct(bs.dead).padStart(24)}${pct(as.dead).padStart(7)}${pct(br.king).padStart(38)}${pct(ar.king).padStart(7)}${num(br.value).padStart(28)}${num(ar.value).padStart(7)}   ${causes}`);
    }
  }
}

// ---------- COUNTED CACHES (argument `caches`): the live crypt run with caches OFF / ON per player level (caches.ts; gate: value <= 1.15x) ----------
if (CACHES) {
  const xpOfLevel = (level: number): number => {
    let xp = 0;
    while (levelForXp(xp) < level) xp += 5;
    return xp;
  };
  const LEVELS = [1, 3, 5, 8, 12, 20];
  for (const round of ROUNDS) {
    console.log(`\n=== COUNTED CACHES, round ${round}: live crypt (life, new monsters, dodge, phases, traps) caches OFF vs ON, bare gear, no potions, 500 ms rolling bot, ${RUNS} runs per cell ===`);
    console.log('level   dead   value/run: off      on   ratio   cache items paid/run   cache items kept on death/run');
    let offAll = 0;
    let onAll = 0;
    for (const level of LEVELS) {
      const xp = xpOfLevel(level);
      const cell = (caches: boolean) => {
        let dead = 0;
        let value = 0;
        let opened = 0;
        let keptItems = 0;
        for (let i = 0; i < RUNS; i++) {
          closedItems = 0;
          const run = playRun(i + 1, round, 500, xp, [], [], true, true, undefined, { mobs: true, life: true, caches });
          value += bagValue(run.banked);
          opened += closedItems;
          if (run.status === 'dead') {
            dead++;
            keptItems += closedItems;
          }
        }
        return { dead: dead / RUNS, value: value / RUNS, opened: opened / RUNS, kept: keptItems / RUNS };
      };
      const off = cell(false);
      const on = cell(true);
      offAll += off.value;
      onAll += on.value;
      console.log(`${String(level).padEnd(8)}${pct(on.dead).padStart(4)}   ${num(off.value).padStart(14)}  ${num(on.value).padStart(6)}   ${(on.value / Math.max(1, off.value)).toFixed(3).padStart(5)}   ${on.opened.toFixed(2).padStart(17)}   ${on.kept.toFixed(2).padStart(29)}`);
    }
    console.log(`all levels: value/run off ${num(offAll / LEVELS.length)}  on ${num(onAll / LEVELS.length)}  ratio ${(onAll / Math.max(1, offAll)).toFixed(3)} (gate <= 1.15)`);
  }
}

// ---------- C5 RUNE GATE (argument `runes`): the live crypt run without / with rune keys, per player level ----------
if (RUNES) {
  const xpOfLevel = (level: number): number => {
    let xp = 0;
    while (levelForXp(xp) < level) xp += 5;
    return xp;
  };
  const LEVELS = [1, 3, 5, 8, 12, 20];
  for (const round of ROUNDS) {
    console.log(`\n=== C5 RUNE GATE, round ${round}: live crypt (life, new monsters, dodge, phases, traps, caches) runes OFF vs ON, bare gear, no potions, 500 ms rolling bot, ${RUNS} runs per cell ===`);
    console.log('level   dead: off    on   value/run: off      on   ratio   floors: off    on   minutes: off    on');
    let offAll = 0;
    let onAll = 0;
    for (const level of LEVELS) {
      const xp = xpOfLevel(level);
      const cell = (runes: boolean) => {
        let dead = 0;
        let value = 0;
        let floors = 0;
        let ms = 0;
        for (let i = 0; i < RUNS; i++) {
          const run = playRun(i + 1, round, 500, xp, [], [], true, true, undefined, { mobs: true, life: true, runes });
          value += bagValue(run.banked);
          floors += run.floor;
          ms += run.timeMs;
          if (run.status === 'dead') dead++;
        }
        return { dead: dead / RUNS, value: value / RUNS, floors: floors / RUNS, min: ms / RUNS / 60000 };
      };
      const off = cell(false);
      const on = cell(true);
      offAll += off.value;
      onAll += on.value;
      console.log(`${String(level).padEnd(8)}${pct(off.dead).padStart(9)} ${pct(on.dead)}   ${num(off.value).padStart(14)}  ${num(on.value).padStart(6)}   ${(on.value / Math.max(1, off.value)).toFixed(3).padStart(5)}   ${off.floors.toFixed(2).padStart(11)} ${on.floors.toFixed(2).padStart(5)}   ${off.min.toFixed(1).padStart(12)} ${on.min.toFixed(1).padStart(5)}`);
    }
    console.log(`all levels: value/run off ${num(offAll / LEVELS.length)}  on ${num(onAll / LEVELS.length)}  ratio ${(onAll / Math.max(1, offAll)).toFixed(3)} (keys pay nothing: the change is only more floor walked)`);
  }
}

// ---------- BIG-CRYPT-1 (argument `depth`): the live crypt BEFORE (no rune gate, moods look only) vs AFTER (one rune gate floor with its
// Ward / Mend choice + the floor mood rules), per player level. Gate: value per run <= 1.15x. ----------
if (DEPTH) {
  const xpOfLevel = (level: number): number => {
    let xp = 0;
    while (levelForXp(xp) < level) xp += 5;
    return xp;
  };
  const LEVELS = [1, 3, 5, 8, 12];
  for (const round of ROUNDS) {
    console.log(`\n=== BIG-CRYPT-1, round ${round}: live crypt (life, new monsters, dodge, phases, traps, caches) BEFORE vs AFTER (one gate floor + choice, mood rules), bare gear, no potions, 500 ms rolling bot, ${RUNS} runs per cell ===`);
    console.log('level   dead: before after   value/run: before  after   ratio   floors: before after   minutes: before after   ward kept/run');
    let offAll = 0;
    let onAll = 0;
    for (const level of LEVELS) {
      const xp = xpOfLevel(level);
      const cell = (after: boolean) => {
        let dead = 0;
        let value = 0;
        let floors = 0;
        let ms = 0;
        let warded = 0;
        for (let i = 0; i < RUNS; i++) {
          const run = playRun(i + 1, round, 500, xp, [], [], true, true, undefined, { mobs: true, life: true, ...(after ? { runes: true, runeOneFloor: true, moodRules: true } : {}) });
          value += bagValue(run.banked);
          floors += run.floor;
          ms += run.timeMs;
          if (run.status === 'dead') dead++;
          for (const e of run.events) if (e.t === 'ward_kept') warded += e.items;
        }
        return { dead: dead / RUNS, value: value / RUNS, floors: floors / RUNS, min: ms / RUNS / 60000, warded: warded / RUNS };
      };
      const off = cell(false);
      const on = cell(true);
      offAll += off.value;
      onAll += on.value;
      console.log(`${String(level).padEnd(8)}${pct(off.dead).padStart(11)} ${pct(on.dead).padStart(5)}   ${num(off.value).padStart(16)} ${num(on.value).padStart(6)}   ${(on.value / Math.max(1, off.value)).toFixed(3).padStart(5)}   ${off.floors.toFixed(2).padStart(14)} ${on.floors.toFixed(2).padStart(5)}   ${off.min.toFixed(1).padStart(15)} ${on.min.toFixed(1).padStart(5)}   ${on.warded.toFixed(2).padStart(13)}`);
    }
    console.log(`all levels: value/run before ${num(offAll / LEVELS.length)}  after ${num(onAll / LEVELS.length)}  ratio ${(onAll / Math.max(1, offAll)).toFixed(3)} (gate <= 1.15)`);
  }
}

// ---------- C-C ELDERS (argument `elders`): the live crypt (life, new monsters, dodge, phases, traps, caches, one rune gate floor, mood rules)
// WITHOUT vs WITH elders, per player level. Gates: value per run <= 1.15x, deaths at most +5 points per level. ----------
if (ELDERS_SIM) {
  const xpOfLevel = (level: number): number => {
    let xp = 0;
    while (levelForXp(xp) < level) xp += 5;
    return xp;
  };
  const LEVELS = [1, 3, 5, 8, 12];
  for (const round of ROUNDS) {
    console.log(`\n=== C-C ELDERS, round ${round}: live crypt WITHOUT vs WITH elders, bare gear, no potions, 500 ms rolling bot, ${RUNS} runs per cell ===`);
    console.log('level   dead: without with   value/run: without  with   ratio   elders felled/run   xp/run: without with');
    let offAll = 0;
    let onAll = 0;
    for (const level of LEVELS) {
      const xp = xpOfLevel(level);
      const cell = (elders: boolean) => {
        let dead = 0;
        let value = 0;
        const felledBefore = eldersFelled;
        let xpRun = 0;
        for (let i = 0; i < RUNS; i++) {
          const run = playRun(i + 1, round, 500, xp, [], [], true, true, undefined, { mobs: true, life: true, runes: true, runeOneFloor: true, moodRules: true, elders });
          value += bagValue(run.banked);
          xpRun += run.xpGained;
          if (run.status === 'dead') dead++;
        }
        return { dead: dead / RUNS, value: value / RUNS, felled: (eldersFelled - felledBefore) / RUNS, xp: xpRun / RUNS };
      };
      const off = cell(false);
      const on = cell(true);
      offAll += off.value;
      onAll += on.value;
      console.log(`${String(level).padEnd(8)}${pct(off.dead).padStart(13)} ${pct(on.dead).padStart(5)}   ${num(off.value).padStart(18)} ${num(on.value).padStart(6)}   ${(on.value / Math.max(1, off.value)).toFixed(3).padStart(5)}   ${on.felled.toFixed(2).padStart(17)}   ${off.xp.toFixed(0).padStart(14)} ${on.xp.toFixed(0).padStart(4)}`);
    }
    console.log(`all levels: value/run without ${num(offAll / LEVELS.length)}  with ${num(onAll / LEVELS.length)}  ratio ${(onAll / Math.max(1, offAll)).toFixed(3)} (gate <= 1.15)`);
  }
}

// ---------- THE ELDER CRYPT (argument `elder-tier`, 19 Dec C): the live crypt WITH elders (normal) vs the all-elder tier, for players
// who can fell the Bone King (levels 5 to 12). No gate: the tier is opt-in and harder on purpose; the numbers are for the owner (OWNER OPEN). ----------
if (ELDER_TIER_SIM) {
  const xpOfLevel = (level: number): number => {
    let xp = 0;
    while (levelForXp(xp) < level) xp += 5;
    return xp;
  };
  for (const round of ROUNDS) {
    console.log(`\n=== THE ELDER CRYPT, round ${round}: normal (elders) vs all-elder tier, bare gear, no potions, 500 ms rolling bot, ${RUNS} runs per cell ===`);
    console.log('level   dead: normal tier   value/run: normal  tier   ratio   elders felled/run   xp/run: normal tier');
    for (const level of [5, 8, 12]) {
      const xp = xpOfLevel(level);
      const cell = (elderTier: boolean) => {
        let dead = 0;
        let value = 0;
        const felledBefore = eldersFelled;
        let xpRun = 0;
        for (let i = 0; i < RUNS; i++) {
          const run = playRun(i + 1, round, 500, xp, [], [], true, true, undefined, { mobs: true, life: true, runes: true, runeOneFloor: true, moodRules: true, elders: true, elderTier });
          value += bagValue(run.banked);
          xpRun += run.xpGained;
          if (run.status === 'dead') dead++;
        }
        return { dead: dead / RUNS, value: value / RUNS, felled: (eldersFelled - felledBefore) / RUNS, xp: xpRun / RUNS };
      };
      const off = cell(false);
      const on = cell(true);
      console.log(`${String(level).padEnd(8)}${pct(off.dead).padStart(12)} ${pct(on.dead).padStart(5)}   ${num(off.value).padStart(17)} ${num(on.value).padStart(6)}   ${(on.value / Math.max(1, off.value)).toFixed(3).padStart(5)}   ${on.felled.toFixed(2).padStart(17)}   ${off.xp.toFixed(0).padStart(13)} ${on.xp.toFixed(0).padStart(4)}`);
    }
  }
}

// ---------- CRYPT TIERS (argument `tiers`): the LIVE crypt run (bank.ts startRun's switches) ordinary vs tier I to V, for players who can
// reach them, 500 ms bot that rolls out of every blow and one that never rolls. A fourth argument picks the levels. Gate: gems per run <= 1.15x the ordinary run (a tier never pays by the gem). ----------
if (TIERS_SIM) {
  const xpOfLevel = (level: number): number => {
    let xp = 0;
    while (levelForXp(xp) < level) xp += 5;
    return xp;
  };
  const GEAR: [string, number, GearId[]][] = [['L5 iron', 5, ['iron_sword', 'iron_armor']], ['L8 iron', 8, ['iron_sword', 'iron_armor']], ['L12 iron', 12, ['iron_sword', 'iron_armor']], ['L20 mithril', 20, ['mithril_sword', 'mithril_armor']]];
  for (const round of ROUNDS) {
    console.log(`\n=== CRYPT TIERS, round ${round}: live crypt, no potions, no food, 500 ms bots, ${RUNS} runs per cell ===`);
    console.log('player       bot   tier   dead   king felled   gems/run  ratio   value/run  ratio   minutes   lowest hp');
    for (const [name, level, gear] of GEAR.filter((g) => !process.argv[5] || process.argv[5].split(',').includes(String(g[1])))) {
     for (const rolls of [true, false]) {
      let base = { gems: 1, value: 1 };
      for (let tier = 0; tier <= 5; tier++) {
        let dead = 0;
        let king = 0;
        let gems = 0;
        let value = 0;
        let ms = 0;
        let low = 0;
        for (let i = 0; i < RUNS; i++) {
          let lowest = 1;
          const rng = seededRng((i + 1) * 7 + 500);
          let run = newRun({ seed: i + 1, round, xp: xpOfLevel(level), gear, potions: 0, dodge: true, mobs: true, life: true, runes: true, runeOneFloor: true, moodRules: true, elders: true, fight2: true, mobs2: true, duos: true, foeMoves: true, varied: true, library: true, ...(tier > 0 ? { elderTier: true, tier } : {}) });
          const bot: BotState = { goal: null };
          while ((run.status === 'active' || run.status === 'exit_choice') && run.timeMs < MAX_RUN_MS) {
            const roll = rolls ? (dodgeInput(run, 500) ?? moveDodge(run, 500)) : null;
            if (roll) bot.goal = null;
            run = step(run, roll ? [roll] : botInputs(run, bot), 500, rng);
            lowest = Math.min(lowest, run.player.hp / run.player.maxHp);
          }
          low += lowest;
          if (run.status === 'dead') dead++;
          if (run.bossDefeated) king++;
          gems += run.banked.gems + run.banked.gold;
          value += bagValue(run.banked);
          ms += run.timeMs;
        }
        if (tier === 0) base = { gems: gems || 1, value: value || 1 };
        console.log(`${name.padEnd(13)}${(rolls ? 'rolls' : 'never').padEnd(6)}${(tier === 0 ? '-' : String(tier)).padStart(3)}  ${pct(dead / RUNS)}   ${pct(king / RUNS).padStart(11)}   ${(gems / RUNS).toFixed(1).padStart(8)}  ${(gems / base.gems).toFixed(2)}   ${num(value / RUNS).padStart(9)}  ${(value / base.value).toFixed(2)}   ${(ms / RUNS / 60000).toFixed(1).padStart(7)}   ${pct(low / RUNS)}`);
      }
     }
    }
  }
}

// ---------- C1 + C5 FIGHT 2 (argument `fight2`): the live crypt run with the OLD hit, with C1 only (combo, finisher, push, stagger; no
// packs) and with C1 + C5 PACKS (the live setting). Two bots: the usual 500 ms click bot (rolling), and a BUTTON bot that holds the
// attack button on the nearest enemy within ATTACK_AUTO_REACH (how a player holds it). Fight s/kill = run time from the first hit on
// an enemy to its kill; room s = from a pack's 'room_wake' to its 'room_clear'. Gate (vault note): survival within 3 points of old. ----------
if (FIGHT2_SIM) {
  const xpOfLevel = (level: number): number => {
    let xp = 0;
    while (levelForXp(xp) < level) xp += 5;
    return xp;
  };
  const LIVE = { mobs: true, life: true, runes: true, runeOneFloor: true, moodRules: true, elders: true };
  const MODES = ['old', 'C1', 'C1+C5', '+C6 blind', '+C6', '+68', '+duos', '+varied', '+library'] as const; // C6 blind = the bot never answers the new blows; C6 = it rolls out of them like out of an arrow; 68 = C6 with the Lid Warden and the Bell Keeper, live since 24 Dec; duos = 68 with the set pairs (duos.ts), the live setting since 26 Dec; library = varied with the Biting Books and Ink Spirits (libraryFoes.ts, 28 Dec), the live setting
  const one = (seed: number, round: DungeonRoundId, xp: number, mode: number, button: boolean) => {
    const clickMs = 500;
    const rng = seededRng(seed * 7 + clickMs);
    let run = newRun({ seed, round, xp, gear: [], potions: 0, dodge: true, ...LIVE, ...(mode > 0 ? { fight2: true, ...(mode === 1 ? { packs: false } : {}), ...(mode > 2 ? { foeMoves: true } : {}), ...(mode >= 5 ? { mobs2: true } : {}), ...(mode >= 6 ? { duos: true } : {}), ...(mode >= 7 ? { varied: true } : {}), ...(mode >= 8 ? { library: true } : {}) } : {}) });
    const bot: BotState = { goal: null };
    const first = new Map<number, number>();
    const woke = new Map<string, number>();
    const o = { fights: 0, fightMs: 0, rooms: 0, roomMs: 0, packs: 0, packSize: 0, wakes: 0 };
    let floorSeen = 0;
    while ((run.status === 'active' || run.status === 'exit_choice') && run.timeMs < MAX_RUN_MS) {
      if (run.floor !== floorSeen) {
        floorSeen = run.floor;
        o.packs += run.packs?.length ?? 0;
        o.packSize += (run.packs ?? []).reduce((a, p) => a + p.ids.length, 0);
      }
      const roll = dodgeInput(run, clickMs) ?? (mode >= 4 ? moveDodge(run, clickMs) : null);
      if (roll) bot.goal = null;
      let inputs: DungeonInput[] = roll ? [roll] : botInputs(run, bot);
      if (button && !roll && run.status === 'active') {
        const p = run.player;
        const near = run.enemies.filter((e) => e.hp > 0 && distance(e, p) <= 56).sort((a, b) => distance(a, p) - distance(b, p))[0];
        if (near && p.hp >= p.maxHp * 0.4) {
          bot.goal = null;
          inputs = p.attackHold && p.targetEnemyId === near.id ? [] : [{ t: 'attack', id: near.id, hold: true }];
        }
      }
      run = step(run, inputs, clickMs, rng);
      for (const e of run.events) {
        if (e.t === 'hit') {
          if (!first.has(e.enemyId)) first.set(e.enemyId, run.timeMs);
        } else if (e.t === 'kill') {
          o.fights++;
          o.fightMs += run.timeMs - (first.get(e.enemyId) ?? run.timeMs);
          first.delete(e.enemyId);
        } else if (e.t === 'room_wake') {
          o.wakes++;
          woke.set(`${run.floor}:${e.room}`, run.timeMs);
        } else if (e.t === 'room_clear') {
          o.rooms++;
          o.roomMs += run.timeMs - (woke.get(`${run.floor}:${e.room}`) ?? run.timeMs);
        }
      }
    }
    return { run, ...o };
  };
  const ONLY = process.argv[6]?.split(',').map(Number); // a fifth argument picks the columns (0 = old .. 5 = +68, 6 = +duos, 7 = +varied, 8 = +library): 200 2 fight2-only 5,8 0,4,5
  const levels = process.argv[5] ? process.argv[5].split(',').map(Number) : [1, 3, 5, 8, 12]; // a fourth argument picks the player levels: 200 2 fight2-only 5,8
  for (const round of ROUNDS) {
    for (const button of [false, true]) {
      console.log(`\n=== FIGHT 2, round ${round}, ${button ? 'BUTTON bot (holds attack, 500 ms reactions, rolls)' : '500 ms click bot (rolls)'}: live crypt, old hit | C1 | C1 + C5 packs, bare gear, no potions, ${RUNS} runs per cell ===`);
      console.log('level   (columns: ' + MODES.join(' | ') + ')   survive: old   C1 C1+C5   fight s/kill: old    C1 C1+C5   kills/run: old    C1 C1+C5   run min: old   C1 C1+C5   value/run: old    C1 C1+C5   packs/run  size  woke  cleared  room s');
      for (const level of levels) {
        const xp = xpOfLevel(level);
        const cell = (mode: number) => {
          const a = { left: 0, fights: 0, fightMs: 0, ms: 0, value: 0, rooms: 0, roomMs: 0, packs: 0, packSize: 0, wakes: 0 };
          for (let i = 0; i < RUNS; i++) {
            const r = one(i + 1, round, xp, mode, button);
            if (r.run.status === 'left') a.left++;
            a.fights += r.fights;
            a.fightMs += r.fightMs;
            a.ms += r.run.timeMs;
            a.value += bagValue(r.run.banked);
            a.rooms += r.rooms;
            a.roomMs += r.roomMs;
            a.packs += r.packs;
            a.packSize += r.packSize;
            a.wakes += r.wakes;
          }
          return a;
        };
        const c = MODES.flatMap((_, m) => (ONLY && !ONLY.includes(m) ? [] : [cell(m)]));
        const row = (f: (x: (typeof c)[number]) => string, w: number) => c.map((x) => f(x).padStart(w)).join(' ');
        const pk = c[Math.min(2, c.length - 1)]!;
        console.log(
          `${String(level).padEnd(8)}${row((x) => pct(x.left / RUNS), 6).padStart(25)}   ${row((x) => (x.fightMs / Math.max(1, x.fights) / 1000).toFixed(2), 5).padStart(31)}   ${row((x) => (x.fights / RUNS).toFixed(1), 5).padStart(28)}   ${row((x) => (x.ms / RUNS / 60000).toFixed(1), 4).padStart(24)}   ${row((x) => num(x.value / RUNS), 5).padStart(28)}   ${(pk.packs / RUNS).toFixed(1).padStart(9)}  ${(pk.packSize / Math.max(1, pk.packs)).toFixed(1).padStart(4)}  ${(pk.wakes / RUNS).toFixed(1).padStart(4)}  ${(pk.rooms / RUNS).toFixed(1).padStart(7)}  ${(pk.roomMs / Math.max(1, pk.rooms) / 1000).toFixed(1).padStart(6)}`,
        );
      }
    }
  }
}

// ---------- THE STONE WATCHER (argument `watcher-only`): the live crypt with ALWAYS the king against ALWAYS the watcher on the same seeds, with
// a bot that never rolls and one that rolls. Gate: he is as hard as the king, whose place he takes on one trip in WATCHER_ONE_IN.
//   npm run simulate:dungeon -- 300 2 watcher-only 5,8,12 ----------
if (process.argv[4] === 'watcher-only') {
  const levels = (process.argv[5] ?? '1,5,8,12').split(',').map(Number);
  console.log(`\n=== STONE WATCHER vs BONE KING, live crypt, bare gear, no potions, 500 ms bot, ${RUNS} runs per cell ===`);
  console.log('level  bot     boss      survive  boss met  won when met  hp lost to him  fight s  value/run');
  for (const level of levels) {
    let xp = 0;
    while (levelForXp(xp) < level) xp += 5;
    for (const rolls of [false, true]) {
      for (const watcher of [false, true]) {
        const a = { left: 0, met: 0, won: 0, hurt: 0, ms: 0, value: 0 };
        for (let i = 1; i <= RUNS; i++) {
          const rng = seededRng(i * 7 + 500);
          let run = newRun({ seed: i, round: 2, xp, gear: [], potions: 0, dodge: true, mobs: true, life: true, runes: true, runeOneFloor: true, moodRules: true, elders: true, fight2: true, mobs2: true, duos: true, foeMoves: true, varied: true, library: true });
          if (watcher) run = { ...run, watcher: true };
          const bot: BotState = { goal: null };
          let from = -1;
          while ((run.status === 'active' || run.status === 'exit_choice') && run.timeMs < MAX_RUN_MS) {
            const roll = rolls ? (dodgeInput(run, 500) ?? moveDodge(run, 500)) : null;
            if (roll) bot.goal = null;
            const boss = run.enemies.find((e) => e.kind === 'bone_king')?.id;
            run = step(run, roll ? [roll] : botInputs(run, bot), 500, rng);
            for (const e of run.events) {
              if (boss === undefined) continue;
              if (from < 0 && (e.t === 'windup' || e.t === 'hit') && e.enemyId === boss) from = run.timeMs;
              if (e.t === 'enemy_hit' && e.enemyId === boss) a.hurt += e.damage;
              if (e.t === 'kill' && e.enemyId === boss) {
                a.won++;
                a.ms += run.timeMs - from;
              }
            }
          }
          if (from >= 0) a.met++;
          if (run.status === 'left') a.left++;
          a.value += bagValue(run.banked);
        }
        console.log(`${String(level).padEnd(7)}${(rolls ? 'rolls' : 'plain').padEnd(8)}${(watcher ? 'watcher' : 'king').padEnd(10)}${pct(a.left / RUNS).padStart(7)}  ${String(a.met).padStart(8)}  ${pct(a.won / Math.max(1, a.met)).padStart(12)}  ${(a.hurt / Math.max(1, a.met)).toFixed(1).padStart(14)}  ${(a.ms / Math.max(1, a.won) / 1000).toFixed(1).padStart(7)}  ${num(a.value / RUNS).padStart(9)}`);
      }
    }
  }
}
