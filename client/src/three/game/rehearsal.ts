import { getFurnitureType, TUNES, type FurnitureItem } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import { instruments } from './songStand.ts';

type Piece = Pick<FurnitureItem, 'typeId' | 'uid' | 'roomId' | 'x' | 'ownerId'>;
interface Hooks {
  /** Null outside the player's own hotel room or when another mode takes over. */
  owner(): number | null;
  items(): readonly Piece[];
  toast: Toast;
  sound(uid: number, notes: readonly (readonly [number, number])[]): void;
  now(): number;
  random(): number;
}

interface Round {
  stand: Piece;
  duo: Piece[];
  phrase: Piece[];
  phase: 'offer' | 'listen' | 'repeat';
  cursor: number;
  due: number;
}

/** One private rehearsal. No timers survive a room change, and no score goes into the save. */
export function setupRehearsal(h: Hooks) {
  let round: Round | null = null;

  function current(): Round | null {
    if (!round) return null;
    const { stand, duo } = round;
    if (h.owner() !== stand.ownerId || ![stand, ...duo].every(p => h.items().some(i =>
      i.uid === p.uid && i.typeId === p.typeId && i.ownerId === stand.ownerId && i.roomId === stand.roomId
    ))) round = null;
    return round;
  }

  function stop(): boolean {
    const active = current();
    round = null;
    if (!active || active.phase === 'offer') return false;
    h.toast('Rehearsal stopped.');
    return true;
  }

  function say(r: Round, text: string): void {
    h.toast(text, { label: 'Stop', run: () => { if (round === r) stop(); } });
  }

  function offer(stand: Piece, end: number): boolean {
    if (stand.roomId === null || h.owner() !== stand.ownerId) return false;
    const placed = h.items().filter(i => i.roomId === stand.roomId && i.ownerId === stand.ownerId && instruments.has(i.typeId))
      .sort((a, b) => a.x - b.x || a.uid - b.uid);
    const first = placed[0];
    const second = placed.find(i => i.typeId !== first?.typeId);
    if (!first || !second) return false;
    const duo = [{ ...first }, { ...second }];
    const r: Round = { stand: { ...stand }, duo, phrase: [], phase: 'offer', cursor: 0, due: end };
    round = r;
    h.toast('Medley · Play it back?', { label: 'Rehearse', run: () => {
      if (current() !== r || r.phase !== 'offer') return;
      r.phase = 'listen';
      r.phrase = h.random() < 0.5 ? [...duo] : [...duo].reverse();
      r.due = Math.max(end, h.now() + 700);
      say(r, 'Watch, then repeat');
    } });
    return true;
  }

  function tick(): void {
    const r = current();
    if (!r) return;
    const now = h.now();
    if (r.phase === 'offer' && now > r.due + 15000) round = null;
    if (r.phase !== 'listen' || now < r.due) return;
    const p = r.phrase[r.cursor];
    if (!p) {
      r.phase = 'repeat';
      r.cursor = 0;
      say(r, `Your turn · 0/${r.phrase.length}`);
      return;
    }
    const tune = getFurnitureType(p.typeId).tune;
    if (tune) h.sound(p.uid, TUNES[tune]!.slice(0, 1));
    say(r, `${++r.cursor}/${r.phrase.length} · ${instruments.get(p.typeId)}`);
    r.due = now + 1000;
  }

  /** Called only after GameAPI confirms a music use. Normal play stays untouched outside practice. */
  function play(item: Piece, notes: readonly (readonly [number, number])[]): boolean {
    const r = current();
    if (!r || r.phase === 'offer' || !instruments.has(item.typeId) ||
      item.roomId !== r.stand.roomId || item.ownerId !== r.stand.ownerId) return false;
    if (r.phase === 'listen') return true;
    h.sound(item.uid, notes.slice(0, 1));
    const hit = r.phrase[r.cursor]!.typeId === item.typeId;
    if (hit && ++r.cursor < r.phrase.length) {
      say(r, `Your turn · ${r.cursor}/${r.phrase.length}`);
      return true;
    }
    if (hit && r.phrase.length === 4) {
      round = null;
      const bell = h.items().some(i => i.roomId === item.roomId && i.ownerId === item.ownerId && i.typeId === 'applause_bell');
      h.toast(bell ? 'Bravo! Ring the bell!' : 'Bravo! 3 rounds complete.');
      return true;
    }
    if (hit) r.phrase.push(r.duo[h.random() < 0.5 ? 0 : 1]!);
    r.phase = 'listen';
    r.cursor = 0;
    r.due = h.now() + 1100;
    say(r, hit ? 'That is it. Watch again' : 'Try again · Watch');
    return true;
  }

  return { offer, stop, tick, play };
}
