import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { gain, GEMS_GAIN_ID } from '@pixel-hotel/shared';
import { createHud } from './hud.ts';
import { harvestGems, CATCH_MS } from '../fx/harvestGems.ts';

const f = vi.hoisted(() => {
  const labels: { textContent: string }[] = [];
  const node = (_tag?: string, cls?: string) => {
    const n = { style: {}, textContent: '', classList: { toggle() {}, add() {} }, setAttribute() {}, append() {}, addEventListener() {}, querySelector: () => null };
    if (cls === 'hud3d-pill-n') labels.push(n);
    return n;
  };
  const menu = { isOpen: false, flags: { hidden: false }, addSetting: vi.fn(), addTile() {}, changed() {},
    onChange(cb: () => void) { this.changed = cb; } };
  return { menu, read: vi.fn(), labels, node, pending: 0, landed: () => {}, fallback: vi.fn(), announce: vi.fn() };
});
vi.mock('../../ui/dom.ts', () => ({ el: f.node, iconButton: f.node }));
vi.mock('../../ui/toast.ts', () => ({ createToast: vi.fn() }));
vi.mock('../../ui/pixelIcons.ts', () => ({ pixelIcon: f.node }));
vi.mock('./gameMenu3d.ts', () => ({ createGameMenu: () => f.menu }));
vi.mock('./eventPennant3d.ts', () => ({
  mountEventPennant(_ui: unknown, _flags: unknown, onRead: (read: () => void) => void) { onRead(f.read); },
  announceEvent: f.announce,
}));
vi.mock('./hudBadges.ts', () => ({ setupHudBadges() {} }));
vi.mock('../fx/moneyFly3d.ts', () => ({
  moneyFly: () => ({ pending: () => f.pending, onLand: (cb: () => void) => { f.landed = cb; }, canFly: () => true, fly: f.fallback }),
}));

const begin = () => {
  const hud = createHud(f.node() as never, {} as never, {} as never);
  hud.setGold(100);
  return (g: number) => {
    hud.setGold(g); // inventory
    hud.setGold(g); // store
    return Number(f.labels[0]!.textContent);
  };
};
const start = (t: number) => harvestGems.start({ x: 1, y: 1, z: 1 }, { seed: 'turnip_seed', plantedAt: 0, readyAt: 1 },
  [gain(GEMS_GAIN_ID, 3, 'common')], t);
const draw = (t: number) => harvestGems.draw(t, { x: 1, y: 2, z: 1 }, () => {}, amt => { f.pending += amt; });
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('cancelAnimationFrame', clearTimeout);
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 16));
  f.labels.length = f.pending = 0;
  f.fallback.mockClear();
});
afterEach(() => {
  harvestGems.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('shows the scene lighting at startup and after toggling Day / Night', () => {
  let night = true;
  f.menu.addSetting.mockClear();
  createHud(f.node() as never, {} as never, { isNight: () => night, toggleNight: () => { night = !night; } } as never);
  const [label, toggle] = f.menu.addSetting.mock.calls[0]!;
  expect(label()).toBe('Day / Night: night');
  toggle();
  expect(night).toBe(false);
  expect(label()).toBe('Day / Night: day');
});

it('keeps folded notices until the visible Menu row closes, including after a Settings-only visit', () => {
  createHud(f.node() as never, {} as never, {} as never);
  f.read.mockClear();
  f.menu.flags.hidden = true;
  f.menu.isOpen = true;
  f.menu.changed();
  f.menu.isOpen = false;
  f.menu.changed();
  f.menu.flags.hidden = false;
  f.menu.isOpen = true;
  f.menu.changed();
  expect(f.read).not.toHaveBeenCalled();
  f.menu.isOpen = false;
  f.menu.changed();
  expect(f.read).toHaveBeenCalledTimes(1);
});

it('does not announce extra arrivals over a restored last round or the night card', () => {
  const hud = createHud(f.node() as never, {} as never, {} as never);
  f.announce.mockClear();
  hud.setNight(2000, true);
  hud.setNight(0, true);
  hud.setNight(null, false);
  expect(f.announce).not.toHaveBeenCalled();
  hud.setNight(360000, false);
  hud.setNight(359000, false);
  expect(f.announce).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ kind: 'night' }));
});

it('does not count before a harvest flight lands even when both wallet sources refresh before its confirmation', () => {
  const refresh = begin();
  expect(refresh(103)).toBe(100);
  vi.advanceTimersByTime(80);
  start(80);
  vi.advanceTimersByTime(400);
  expect(refresh(103)).toBe(100);
  draw(80 + CATCH_MS);
  expect(refresh(103)).toBe(100);
  f.pending = 0;
  f.landed();
  vi.advanceTimersByTime(1000);
  expect(refresh(103)).toBe(103);
  expect(f.fallback).not.toHaveBeenCalled();
});

it('counts two quick harvests only on their own landings', () => {
  const refresh = begin();
  start(0);
  expect(refresh(103)).toBe(100);
  start(160);
  expect(refresh(106)).toBe(100);
  draw(CATCH_MS);
  draw(CATCH_MS + 160);
  expect(refresh(106)).toBe(100);
  f.pending -= 3;
  f.landed();
  vi.advanceTimersByTime(800);
  expect(refresh(106)).toBe(103);
  f.pending -= 3;
  f.landed();
  vi.advanceTimersByTime(800);
  expect(refresh(106)).toBe(106);
});

it.each(['spend', 'spend in flight', 'leave'])('displays the current balance immediately on %s', mode => {
  const refresh = begin();
  start(0);
  expect(refresh(103)).toBe(100);
  if (mode === 'spend in flight') draw(CATCH_MS);
  if (mode === 'leave') harvestGems.clear();
  const actual = mode === 'leave' ? 103 : 96;
  expect(refresh(actual)).toBe(actual);
  f.pending = 0;
  f.landed();
  vi.advanceTimersByTime(1000);
  expect(refresh(actual)).toBe(actual);
  expect(f.fallback).not.toHaveBeenCalled();
});

const expectCrop = () => harvestGems.beforeHit({ seed: 'turnip_seed', readyAt: 1, plantedAt: 0 }, f.pending)!;

it('prevents an early generic fly at 260 ms, then hands the amount to the confirmed harvest', () => {
  const refresh = begin();
  const finish = expectCrop();
  expect(refresh(103)).toBe(100);
  vi.advanceTimersByTime(900);
  expect(refresh(103)).toBe(100);
  expect(finish()).toBe(true);
  start(900);
  draw(900 + CATCH_MS);
  expect(refresh(103)).toBe(100);
  f.pending = 0;
  f.landed();
  vi.advanceTimersByTime(800);
  expect(refresh(103)).toBe(103);
  expect(f.fallback).not.toHaveBeenCalled();
});

it('counts a simultaneous table bill on landing while the harvest is still awaiting confirmation', () => {
  const refresh = begin();
  const finish = expectCrop();
  f.pending = 7; // independent guest flight, already announced before the combined snapshot
  expect(refresh(110)).toBe(100);
  vi.advanceTimersByTime(500);
  f.pending = 0;
  f.landed();
  vi.advanceTimersByTime(350);
  expect(refresh(110)).toBe(107);
  expect(finish()).toBe(true);
  start(850);
  draw(850 + CATCH_MS);
  expect(refresh(110)).toBe(107);
  f.pending = 0;
  f.landed();
  vi.advanceTimersByTime(800);
  expect(refresh(110)).toBe(110);
  expect(f.fallback).not.toHaveBeenCalled();
});

it('does not delay a guest-only credit when the plant paid nothing', () => {
  const refresh = begin();
  const finish = expectCrop();
  f.pending = 7;
  expect(refresh(107)).toBe(100);
  f.pending = 0;
  f.landed();
  vi.advanceTimersByTime(400);
  expect(refresh(107)).toBe(107);
  expect(finish()).toBe(true);
  expect(f.fallback).not.toHaveBeenCalled();
});

it.each(['timeout', 'exit', 'spend'])('ends the pending request on %s and ignores a very late gem animation', action => {
  const refresh = begin();
  const finish = expectCrop();
  expect(refresh(103)).toBe(100);
  if (action === 'exit') harvestGems.clear();
  if (action === 'spend') refresh(96);
  if (action === 'timeout') vi.advanceTimersByTime(1250);
  expect(finish()).toBe(false);
  const items = gain('turnip');
  expect(harvestGems.withoutGems([items, gain(GEMS_GAIN_ID, 3, 'common')])).toEqual([items]);
  const total = action === 'spend' ? 96 : 103;
  expect(refresh(total)).toBe(total);
  expect(harvestGems.pending()).toBe(0);
  expect(f.fallback).not.toHaveBeenCalled();
});
